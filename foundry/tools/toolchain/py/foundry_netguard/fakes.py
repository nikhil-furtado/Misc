"""Fakes registered by name, and a generic HTTP fake server. A provider fake is a local server on this machine, so
the code under test is pointed at its base URL (an environment variable or a constructor argument) and the guard
never has to be switched off."""

from __future__ import annotations

import hmac
import ipaddress
import json
import re
import threading
import time
from collections.abc import Callable
from dataclasses import dataclass, field
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any
from urllib.parse import parse_qs, urlsplit

Response = tuple[int, Any]
NAME = re.compile(r"^[a-z][a-z0-9_-]*$")


def _is_loopback(host: str) -> bool:
    """Loopback only: 0.0.0.0 is "this machine" for a client, but a server bound to it answers the whole network."""
    if host == "localhost":
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


@dataclass
class RecordedRequest:
    method: str
    path: str
    query: dict[str, list[str]]
    headers: dict[str, str]  # lower-case names; the authorization value is never kept
    body: bytes = b""
    authorized: bool = True
    extra: dict[str, Any] = field(default_factory=dict)

    def json(self) -> Any:
        return json.loads(self.body or b"null")


class FakeHttpServer:
    """Routes, a request log, and scripted failures. Binds a loopback address and a free port (never a fixed one)."""

    def __init__(self, host: str = "127.0.0.1", api_key: str | None = None) -> None:
        if not _is_loopback(host):
            raise ValueError("a fake server binds a loopback address only")
        self.api_key = api_key
        self.requests: list[RecordedRequest] = []
        self._routes: dict[tuple[str, str], Callable[[RecordedRequest], Response]] = {}
        self._script: list[tuple[str, Any]] = []
        self._lock = threading.RLock()
        outer = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *_args: Any) -> None:
                return None

            def _serve(self) -> None:
                parts = urlsplit(self.path)
                raw = self.rfile.read(int(self.headers.get("Content-Length") or 0))
                headers = {k.lower(): v for k, v in self.headers.items() if k.lower() != "authorization"}
                given = self.headers.get("Authorization", "")
                ok = outer.api_key is None or hmac.compare_digest(given.encode(), outer.api_key.encode())
                record = RecordedRequest(self.command, parts.path, parse_qs(parts.query), headers, raw, ok)
                with outer._lock:
                    outer.requests.append(record)
                    scripted = outer._script.pop(0) if outer._script else None
                if scripted and scripted[0] == "drop":
                    self.close_connection = True
                    self.connection.close()
                    return
                if scripted and scripted[0] == "delay":
                    time.sleep(scripted[1])
                    scripted = None
                if scripted and scripted[0] == "status":
                    status, body = scripted[1]
                elif not ok:
                    status, body = 401, {"error": "unauthorized"}
                else:
                    route = outer._routes.get((self.command, parts.path))
                    status, body = route(record) if route else (404, {"error": "no route"})
                payload = body if isinstance(body, bytes) else json.dumps(body).encode()
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)

            do_GET = do_POST = do_PUT = do_PATCH = do_DELETE = _serve  # noqa: N815

        self._httpd = ThreadingHTTPServer((host, 0), Handler)
        self._httpd.daemon_threads = True
        self.host, self.port = host, self._httpd.server_address[1]
        self._thread = threading.Thread(target=self._httpd.serve_forever, daemon=True)

    @property
    def url(self) -> str:
        return f"http://{self.host}:{self.port}"

    def route(self, method: str, path: str, status: int = 200, body: Any = None) -> None:
        self._routes[(method.upper(), path)] = lambda _request: (status, {} if body is None else body)

    def handler(self, method: str, path: str) -> Callable[[Callable[[RecordedRequest], Response]], Any]:
        def register(fn: Callable[[RecordedRequest], Response]) -> Callable[[RecordedRequest], Response]:
            self._routes[(method.upper(), path)] = fn
            return fn
        return register

    def fail_next(self, status: int = 500, body: Any = None, times: int = 1) -> None:
        with self._lock:
            self._script += [("status", (status, body if body is not None else {"error": "scripted"}))] * times

    def drop_next(self, times: int = 1) -> None:
        with self._lock:
            self._script += [("drop", None)] * times

    def delay_next(self, seconds: float) -> None:
        with self._lock:
            self._script.append(("delay", seconds))

    def requests_to(self, method: str, path: str) -> list[RecordedRequest]:
        return [r for r in self.requests if r.method == method.upper() and r.path == path]

    def start(self) -> FakeHttpServer:
        self._thread.start()
        return self

    def stop(self) -> None:
        self._httpd.shutdown()
        self._httpd.server_close()

    def __enter__(self) -> FakeHttpServer:
        return self.start()

    def __exit__(self, *_exc: object) -> None:
        self.stop()


_REGISTRY: dict[str, Callable[..., Any]] = {"http": FakeHttpServer}


def register_fake(name: str, factory: Callable[..., Any]) -> None:
    """Register a provider fake. The factory returns an object with start() and stop() and a `url`."""
    if not NAME.match(name):
        raise ValueError(f"fake name {name!r} must match {NAME.pattern}")
    if name in _REGISTRY:
        raise ValueError(f"a fake named {name!r} is already registered")
    _REGISTRY[name] = factory


def registered_fakes() -> list[str]:
    return sorted(_REGISTRY)


def make_fake(name: str, **options: Any) -> Any:
    if name not in _REGISTRY:
        raise LookupError(f"no fake named {name!r}; registered: {', '.join(registered_fakes())}")
    return _REGISTRY[name](**options)
