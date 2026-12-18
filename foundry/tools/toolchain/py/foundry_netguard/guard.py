"""Four-layer network guard: real network use is a failing test, recorded and reported at the end of the phase.

Layers (a library cannot sneak around one of them):
  1. socket: connect, connect_ex, sendto and sendmsg to an address that is not this machine.
  2. dns:    getaddrinfo, gethostbyname, gethostbyname_ex and gethostbyaddr for a name that is not this machine.
  3. http:   requests (adapter send), urllib3 (pool and pool manager urlopen) and httpx (transports), checked on the
             destination host before anything is sent, so an explicit proxy on loopback cannot hide the real host.
  4. proxy:  proxy variables are removed from the environment while armed, and CONNECT tunnels (http.client) are checked.

A refusal raises RealNetworkBlocked and is also recorded. The test fails at the end of its phase even when the code
under test swallowed the exception. Only the address (never a URL, query or header) is recorded.
Not covered: subprocesses and C extensions that open sockets themselves (libpq). They are loopback-only in tests.
"""

from __future__ import annotations

import contextlib
import functools
import http.client
import importlib.util
import ipaddress
import os
import socket
import sysconfig
import threading
import traceback
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

PROXY_VARS = ("HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "FTP_PROXY", "http_proxy", "https_proxy", "all_proxy", "ftp_proxy")
_LOCAL_NAMES = frozenset({"", "localhost", "ip6-localhost", "ip6-loopback", "0.0.0.0", "::"})  # noqa: S104
_HERE = str(Path(__file__).resolve().parent)
_STDLIB = (sysconfig.get_paths().get("stdlib", "\0"), sysconfig.get_paths().get("platstdlib", "\0"))


class RealNetworkBlocked(ConnectionError):
    """A test tried to reach an address that is not this machine."""


def _flavoured(library: str) -> type[RealNetworkBlocked]:
    """RealNetworkBlocked that is also the library's own connection error, so `except requests.RequestException`
    in the code under test sees an ordinary failure. Falls back to the plain class when the library is absent."""
    base: tuple[str, str] = {
        "requests": ("requests.exceptions", "ConnectionError"),
        "httpx": ("httpx", "ConnectError"),
        "urllib3": ("urllib3.exceptions", "HTTPError"),
    }.get(library, ("builtins", "ConnectionError"))
    try:
        module = __import__(base[0], fromlist=[base[1]])
        return type("RealNetworkBlocked", (RealNetworkBlocked, getattr(module, base[1])), {})
    except (ImportError, AttributeError, TypeError):
        return RealNetworkBlocked


def is_ip_literal(host: Any) -> bool:
    try:
        ipaddress.ip_address(_clean(host))
    except ValueError:
        return False
    return True


def _clean(host: Any) -> str:
    if isinstance(host, bytes | bytearray):
        host = bytes(host).decode("ascii", "replace")
    return str(host if host is not None else "").strip().strip("[]").lower().split("%")[0]


@functools.cache
def _hosts_file_loopback_names(path: str = "/etc/hosts") -> frozenset[str]:
    """Names that the hosts file maps to a loopback address: libc answers those without asking a resolver."""
    names: set[str] = set()
    with contextlib.suppress(OSError):
        for line in Path(path).read_text(encoding="utf-8", errors="replace").splitlines():
            fields = line.split("#", 1)[0].split()
            if len(fields) < 2:
                continue
            with contextlib.suppress(ValueError):
                if ipaddress.ip_address(fields[0].split("%")[0]).is_loopback:
                    names.update(name.lower() for name in fields[1:])
    return frozenset(names)


def is_local_host(host: Any) -> bool:
    """True for this machine only: loopback, the unspecified address, localhost and the names the hosts file maps to
    loopback. Any other name (a.localhost included) goes to a resolver, so it is a network. A LAN address is a network."""
    name = _clean(host)
    if name in _LOCAL_NAMES or name in _hosts_file_loopback_names():
        return True
    try:
        ip = ipaddress.ip_address(name)
    except ValueError:
        return False
    mapped = getattr(ip, "ipv4_mapped", None)
    return ip.is_loopback or ip.is_unspecified or bool(mapped and mapped.is_loopback)


class NetworkGuard:
    def __init__(self) -> None:
        self.violations: list[dict[str, str]] = []
        self.current_test = ""
        self._armed = 0
        self._expected: list[list[dict[str, str]]] = []
        self._lock = threading.RLock()
        self._restore: list[Callable[[], None]] = []
        self._saved_env: dict[str, str] = {}

    is_local_host = staticmethod(is_local_host)
    is_ip_literal = staticmethod(is_ip_literal)

    @property
    def armed_depth(self) -> int:
        return self._armed

    def _where(self) -> str:
        for frame in reversed(traceback.extract_stack()):
            name = frame.filename
            if name.startswith(_HERE) or name.startswith(_STDLIB) or "site-packages" in name or name.startswith("<"):
                continue
            with contextlib.suppress(ValueError):
                name = str(Path(name).resolve().relative_to(Path.cwd()))
            return f"{name}:{frame.lineno} in {frame.name}"
        return "(unknown caller)"

    def refuse(self, layer: str, what: str, target: str) -> None:
        entry = {"layer": layer, "what": what, "target": target, "where": self._where(), "test": self.current_test}
        with self._lock:
            (self._expected[-1] if self._expected else self.violations).append(entry)
        raise _flavoured(layer)(f"Blocked: tests never reach a real network ({what} {target}, layer {layer}).")

    def check(self, layer: str, what: str, host: Any, port: Any = None) -> None:
        if self._armed > 0 and not is_local_host(host):
            self.refuse(layer, what, f"{_clean(host)}:{port}" if port is not None else _clean(host))

    # -- installing the patches ---------------------------------------------------------------------------------
    def _patch(self, owner: Any, name: str, make: Callable[[Any], Any]) -> None:
        original = getattr(owner, name)
        setattr(owner, name, make(original))
        self._restore.append(lambda: setattr(owner, name, original))

    def install(self) -> None:
        """Replace the functions once; they pass straight through while the guard is not armed. uninstall() undoes it."""
        if self._restore:
            return
        guard = self

        def address(sock: socket.socket, addr: Any) -> tuple[Any, ...] | None:
            if sock.family not in (socket.AF_INET, socket.AF_INET6):
                return None  # a unix socket is this machine
            return addr if isinstance(addr, tuple) and addr else None

        def socket_method(what: str, pick: Callable[[tuple[Any, ...], dict[str, Any]], Any]) -> Callable[[Any], Any]:
            def make(original: Any) -> Any:
                def patched(sock: socket.socket, *args: Any, **kwargs: Any) -> Any:
                    addr = address(sock, pick(args, kwargs))
                    if addr:
                        guard.check("socket", what, addr[0], addr[1] if len(addr) > 1 else None)
                    return original(sock, *args, **kwargs)
                return patched
            return make

        def first(args: tuple[Any, ...], kwargs: dict[str, Any]) -> Any:
            return args[0] if args else kwargs.get("address")

        def last(args: tuple[Any, ...], kwargs: dict[str, Any]) -> Any:
            return args[-1] if args else kwargs.get("address")

        self._patch(socket.socket, "connect", socket_method("connect", first))
        self._patch(socket.socket, "connect_ex", socket_method("connect", first))
        self._patch(socket.socket, "sendto", socket_method("send datagram to", last))
        if hasattr(socket.socket, "sendmsg"):
            def make_sendmsg(original: Any) -> Any:
                def sendmsg(sock: socket.socket, buffers: Any, ancdata: Any = (), flags: int = 0, addr: Any = None) -> Any:
                    a = address(sock, addr) if addr else None
                    if a:
                        guard.check("socket", "send datagram to", a[0], a[1] if len(a) > 1 else None)
                    return original(sock, buffers, ancdata, flags, addr) if addr else original(sock, buffers, ancdata, flags)
                return sendmsg
            self._patch(socket.socket, "sendmsg", make_sendmsg)

        def lookup(name: str, position: int = 0) -> Callable[[Any], Any]:
            def make(original: Any) -> Any:
                def patched(*args: Any, **kwargs: Any) -> Any:
                    host = args[position] if len(args) > position else kwargs.get("host")
                    # a name lookup is traffic; an address that is already numbers needs none, and the connect refuses it
                    if host is not None and (name == "gethostbyaddr" or not is_ip_literal(host)):
                        guard.check("dns", "look up", host)
                    return original(*args, **kwargs)
                return patched
            return make

        for name in ("getaddrinfo", "gethostbyname", "gethostbyname_ex", "gethostbyaddr"):
            self._patch(socket, name, lookup(name))

        def tunnel(original: Any) -> Any:
            def set_tunnel(conn: Any, host: Any, port: Any = None, headers: Any = None) -> Any:
                guard.check("proxy", "tunnel to", host, port)
                return original(conn, host, port, headers)
            return set_tunnel

        self._patch(http.client.HTTPConnection, "set_tunnel", tunnel)
        self._install_http_libraries()

    def _install_http_libraries(self) -> None:
        guard = self

        def by_url(layer: str, url_of: Callable[..., Any]) -> Callable[[Any], Any]:
            def make(original: Any) -> Any:
                def patched(*args: Any, **kwargs: Any) -> Any:
                    if guard._armed > 0:
                        try:
                            host = urlsplit(str(url_of(*args, **kwargs))).hostname
                        except ValueError:
                            host = "?"
                        guard.check(layer, "request to", host)
                    return original(*args, **kwargs)
                return patched
            return make

        if importlib.util.find_spec("requests"):
            import requests.adapters
            self._patch(requests.adapters.HTTPAdapter, "send", by_url("requests", lambda _self, request, *a, **k: request.url))
        if importlib.util.find_spec("urllib3"):
            import urllib3.connectionpool
            import urllib3.poolmanager

            def pool_url(pool: Any, method: Any, url: Any, *a: Any, **k: Any) -> str:
                return url if "://" in str(url) else f"{pool.scheme}://{pool.host}{url}"

            self._patch(urllib3.connectionpool.HTTPConnectionPool, "urlopen", by_url("urllib3", pool_url))
            self._patch(urllib3.poolmanager.PoolManager, "urlopen", by_url("urllib3", lambda _m, method, url, *a, **k: url))
        if importlib.util.find_spec("httpx"):
            import httpx
            self._patch(httpx.HTTPTransport, "handle_request", by_url("httpx", lambda _self, request: request.url))
            self._patch(httpx.AsyncHTTPTransport, "handle_async_request", by_url("httpx", lambda _self, request: request.url))

    def uninstall(self) -> None:
        while self._restore:
            self._restore.pop()()

    # -- arming ----------------------------------------------------------------------------------------------------
    def arm(self) -> None:
        self.install()
        with self._lock:
            self._armed += 1
            if self._armed == 1:
                self._saved_env = {k: os.environ.pop(k) for k in PROXY_VARS if k in os.environ}

    def disarm(self) -> None:
        with self._lock:
            self._armed = max(0, self._armed - 1)
            if self._armed == 0:
                for key in PROXY_VARS:  # a proxy the code under test set while armed does not outlive the phase
                    os.environ.pop(key, None)
                os.environ.update(self._saved_env)
                self._saved_env = {}

    @contextlib.contextmanager
    def armed(self) -> Iterator[NetworkGuard]:
        self.arm()
        try:
            yield self
        finally:
            self.disarm()

    @contextlib.contextmanager
    def expect_blocked(self) -> Iterator[list[dict[str, str]]]:
        """Armed; refusals inside are collected, not failed. Leaving without any refusal is an error (nothing was tested)."""
        attempts: list[dict[str, str]] = []
        self.arm()
        with self._lock:
            self._expected.append(attempts)
        try:
            yield attempts
        except BaseException:
            raise
        else:
            if not attempts:
                raise AssertionError("expect_blocked: the code under test never tried the real network, so nothing was proved")
        finally:
            with self._lock:
                self._expected.remove(attempts)
            self.disarm()

    def report(self, since: int) -> str:
        lines = [f"  [{v['layer']}] {v['what']} {v['target']}   (from {v['where']})" for v in self.violations[since:]]
        return (
            "This test tried to reach the real network, which no test may do. The code under test was refused, but a\n"
            "refusal swallowed by a try/except does not make the leak acceptable:\n" + "\n".join(lines) + "\n"
            "Point the code at a local fake (fake_provider) or patch the call. A test that checks the guard itself\n"
            "uses `netguard.expect_blocked()`; a test that must use the network says so with @pytest.mark.allow_network(reason=...)."
        )
