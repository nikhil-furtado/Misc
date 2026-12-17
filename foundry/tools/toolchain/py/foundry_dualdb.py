"""db_backend: run the same test on every supported database, or dialect bugs ship.

    def test_roundtrip(db_backend):
        with db_backend.connect() as conn:          # sqlite3 or psycopg, one isolated database or schema per test
            ...
            conn.execute(f"insert into t values ({db_backend.placeholder})", (1,))

The postgres leg needs FOUNDRY_PG_URL and psycopg. FOUNDRY_PG_URL must name a throwaway cluster on this machine: the
fixture creates and drops schemas there with full rights, and libpq opens its own sockets, which the network guard
never sees. The hosts are read with libpq's own parser (psycopg.conninfo.conninfo_to_dict, which does not connect),
or a port of it when psycopg is missing, so a URL that hides a host behind '#' or '?' in its user name is read as
libpq reads it; one libpq would reject is refused. The run sandbox removes PGHOST, PGPORT, PGUSER, PGPASSWORD and the
other libpq variables, so the URL must carry the socket directory, port, user and database itself.
So a URL whose host is not loopback or a unix socket directory is refused before any connection, unless
FOUNDRY_PG_ALLOW_REMOTE carries the reason (at least 12 characters) for using another host. When either is missing the
leg is skipped with the reason, shown in the skip summary and in the terminal summary. FOUNDRY_REQUIRE_PG=1 turns that
skip into a failure, so a CI job that must exercise Postgres cannot pass by silently running SQLite only. A URL that is
set but refuses connections is always a failure. The URL is never printed.
"""

from __future__ import annotations

import contextlib
import ipaddress
import os
import sqlite3
import uuid
from collections.abc import Callable, Iterator
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import pytest
from foundry_netguard.sandbox import removed_libpq_env

BACKENDS = ("sqlite", "postgres")
PG_URL_ENV = "FOUNDRY_PG_URL"
REQUIRE_PG_ENV = "FOUNDRY_REQUIRE_PG"
ALLOW_REMOTE_ENV = "FOUNDRY_PG_ALLOW_REMOTE"
NO_PG_SANDBOX = (
    "tools/pg-sandbox is not installed yet: as root run `runuser -u postgres -- initdb -E UTF8 --locale=C.UTF-8 -D <dir>`"
    " under /tmp, start it with pg_ctl on a free port and a socket dir under /tmp, and point FOUNDRY_PG_URL at it"
)
_SKIPPED: dict[str, int] = {}


@dataclass
class DbBackend:
    name: str
    placeholder: str
    opener: Callable[[], Any]
    connections: list[Any] = field(default_factory=list)

    def connect(self) -> Any:
        conn = self.opener()
        self.connections.append(conn)
        return conn

    def close_all(self) -> None:
        for conn in self.connections:
            with contextlib.suppress(Exception):  # a connection the test already closed or broke
                conn.close()
        self.connections.clear()


class _Unparseable(ValueError):
    """libpq would reject this conninfo too; the fixture refuses it before anything connects."""


_SPACE = " \t\n\v\f\r"  # C isspace(), which libpq uses


def _scan(text: str, start: int, stops: str) -> int:
    end = start
    while end < len(text) and text[end] not in stops:
        end += 1
    return end


def _uri_decode(text: str) -> str:
    """libpq's %XX decoding: a bad escape or %00 is an error, '+' stays '+'."""
    raw, out, i = text.encode(), bytearray(), 0
    while i < len(raw):
        if raw[i] == 0x25:
            pair = raw[i + 1 : i + 3]
            if len(pair) != 2 or not all(c in b"0123456789abcdefABCDEF" for c in pair) or pair == b"00":
                raise _Unparseable("bad percent escape")
            out.append(int(pair, 16))
            i += 3
        else:
            out.append(raw[i])
            i += 1
    return out.decode("utf-8", "replace")


def _parse_uri(rest: str) -> dict[str, str]:
    """libpq's conninfo_uri_parse_options, after the scheme: the userinfo runs to the FIRST '@' before any '/' (so it
    may hold '#' or '?'), '#' is not a fragment, hosts are comma separated and the query may override host."""
    params: dict[str, str] = {}
    at = _scan(rest, 0, "@/")
    i = at + 1 if rest[at : at + 1] == "@" else 0
    hosts: list[str] = []
    while True:
        if rest[i : i + 1] == "[":
            close = rest.find("]", i + 1)
            if close <= i + 1:
                raise _Unparseable("unterminated or empty IPv6 host")
            hosts.append(rest[i + 1 : close])
            i = close + 1
        else:
            end = _scan(rest, i, ":/?,")
            hosts.append(rest[i:end])
            i = end
        stop = rest[i : i + 1]
        if stop == ":":
            i = _scan(rest, i + 1, "/?,")
            stop = rest[i : i + 1]
        if stop != ",":
            break
        i += 1
    if ",".join(hosts):
        params["host"] = _uri_decode(",".join(hosts))
    if stop and stop != "?":
        end = _scan(rest, i + 1, "?")
        if end > i + 1:
            params["dbname"] = _uri_decode(rest[i + 1 : end])
        i, stop = end, rest[end : end + 1]
    if stop:
        pieces = rest[i + 1 :].split("&")
        for n, piece in enumerate(pieces):
            if piece == "" and n == len(pieces) - 1 and n > 0:
                break  # a trailing '&'
            if piece.count("=") != 1:
                raise _Unparseable("query parameter without exactly one '='")
            key, _, value = piece.partition("=")
            params[_uri_decode(key)] = _uri_decode(value)
    return params


def _parse_keywords(text: str) -> dict[str, str]:
    """libpq's conninfo_parse for the key=value form: quoted values with backslash escapes, unquoted values with
    backslash escapes up to the next space."""
    params: dict[str, str] = {}
    i, n = 0, len(text)
    while True:
        while i < n and text[i] in _SPACE:
            i += 1
        if i >= n:
            return params
        end = _scan(text, i, "=" + _SPACE)
        key, i = text[i:end], end
        while i < n and text[i] in _SPACE:
            i += 1
        if i >= n or text[i] != "=":
            raise _Unparseable("a keyword without '='")
        i += 1
        while i < n and text[i] in _SPACE:
            i += 1
        quoted = text[i : i + 1] == "'"
        i += quoted
        value: list[str] = []
        while True:
            if i >= n:
                if quoted:
                    raise _Unparseable("unterminated quoted value")
                break
            ch = text[i]
            i += 1
            if ch == "\\":
                if i < n:
                    value.append(text[i])
                    i += 1
            elif (quoted and ch == "'") or (not quoted and ch in _SPACE):
                break
            else:
                value.append(ch)
        params[key] = "".join(value)


def parse_conninfo_fallback(conninfo: str) -> dict[str, str]:
    """A port of libpq's own parser, used only when psycopg cannot be imported (and then nothing can connect)."""
    for prefix in ("postgresql://", "postgres://"):
        if conninfo.startswith(prefix):
            return _parse_uri(conninfo[len(prefix) :])
    return _parse_keywords(conninfo)


def parse_conninfo(conninfo: str) -> dict[str, str]:
    """The options libpq reads from this conninfo, by libpq's own parser when psycopg imports (it parses, it does not
    connect and applies no environment defaults), else by the port above. Raises _Unparseable when it is invalid."""
    try:
        from psycopg import Error as PsycopgError
        from psycopg.conninfo import conninfo_to_dict
    except ImportError:
        return parse_conninfo_fallback(conninfo)
    try:
        return {key: str(value) for key, value in conninfo_to_dict(conninfo).items() if value is not None}
    except PsycopgError as error:
        raise _Unparseable(type(error).__name__) from None


def _conninfo_targets(
    url: str, environ: dict[str, str], parse: Callable[[str], dict[str, str]] = parse_conninfo
) -> tuple[list[str], bool]:
    """The hosts and host addresses libpq would use for this conninfo (URL or key=value form), with PGHOST and
    PGHOSTADDR filling in when it names none; and whether it names a service file entry, which cannot be checked."""
    params = parse(url)
    hosts = [h for h in params.get("host", "").split(",") if h]
    addresses = [a for a in params.get("hostaddr", "").split(",") if a]
    if not hosts:
        hosts = [h for h in environ.get("PGHOST", "").split(",") if h]
    if not addresses:
        addresses = [a for a in environ.get("PGHOSTADDR", "").split(",") if a]
    return hosts + addresses, bool(params.get("service") or environ.get("PGSERVICE"))


def _is_local_target(target: str) -> bool:
    if target.startswith("/") or target.lower() == "localhost":  # a unix socket directory, or the loopback name
        return True
    try:
        return ipaddress.ip_address(target.strip("[]")).is_loopback
    except ValueError:
        return False


def _remote_refusal(
    url: str, environ: dict[str, str], parse: Callable[[str], dict[str, str]] = parse_conninfo
) -> str | None:
    """Why this conninfo may not be used, or None. Never quotes the URL: it can carry a password."""
    if len(environ.get(ALLOW_REMOTE_ENV, "").strip()) >= 12:
        return None
    try:
        targets, service = _conninfo_targets(url, environ, parse)
    except _Unparseable:
        return f"{PG_URL_ENV} cannot be parsed as a libpq connection string, so its host cannot be checked"
    if service:
        return f"{PG_URL_ENV} names a pg_service entry, whose host cannot be checked"
    if any(not _is_local_target(t) for t in targets):
        return f"{PG_URL_ENV} names a host that is not this machine (only loopback or a unix socket directory)"
    return None


def _postgres_unavailable() -> str | None:
    if not os.environ.get(PG_URL_ENV):
        return f"{PG_URL_ENV} is not set ({NO_PG_SANDBOX})"
    try:
        import psycopg  # noqa: F401
    except ImportError:
        return "psycopg is not installed (install the pinned psycopg-binary from pins.json into a venv)"
    return None


@pytest.fixture(params=BACKENDS)
def db_backend(request: pytest.FixtureRequest, tmp_data_dir: Path) -> Iterator[DbBackend]:
    if request.param == "sqlite":
        path = tmp_data_dir / "backend.db"
        backend = DbBackend("sqlite", "?", lambda: sqlite3.connect(path))
        try:
            yield backend
        finally:
            backend.close_all()
        return

    # The sandbox removed PGHOST & co. so libpq never sees them, but a host-less URL beside an outer PGHOST that names
    # another machine shows the shell is pointed at a real server: that is refused too, with the outer values read here.
    environ = {**removed_libpq_env(), **os.environ}
    not_local = _remote_refusal(os.environ.get(PG_URL_ENV, ""), environ) if os.environ.get(PG_URL_ENV) else None
    if not_local is not None:  # before anything connects: a dev or production server is never used
        pytest.fail(f"refused: {not_local}. Set {ALLOW_REMOTE_ENV}=<reason> only for a server made for this run.", pytrace=False)
    reason = _postgres_unavailable()
    if reason is not None:
        if os.environ.get(REQUIRE_PG_ENV) == "1":
            pytest.fail(f"the postgres leg is required ({REQUIRE_PG_ENV}=1) but unavailable: {reason}", pytrace=False)
        _SKIPPED[reason] = _SKIPPED.get(reason, 0) + 1
        pytest.skip(f"postgres leg not run: {reason}")

    import psycopg

    url = os.environ[PG_URL_ENV]
    schema = "t_" + uuid.uuid4().hex[:12]
    refusal = None
    try:
        admin = psycopg.connect(url, autocommit=True)
    except psycopg.Error as error:
        refusal = type(error).__name__  # the driver's message can quote the host, user or password: never print it
    if refusal is not None:  # raised outside the handler so the original error is not chained into the report
        pytest.fail(f"{PG_URL_ENV} is set but the server did not accept a connection: {refusal}", pytrace=False)
    shown = admin.execute("show server_encoding").fetchone()[0]
    encoding = shown.decode() if isinstance(shown, bytes) else str(shown)
    if encoding.upper() != "UTF8":  # an SQL_ASCII cluster hands text back as bytes and hides real dialect behaviour
        admin.close()
        pytest.fail(f"the postgres cluster has server_encoding {encoding}; create it with initdb -E UTF8", pytrace=False)
    admin.execute(f'CREATE SCHEMA "{schema}"')
    backend = DbBackend("postgres", "%s", lambda: psycopg.connect(url, options=f"-c search_path={schema}"))
    try:
        yield backend
    finally:
        backend.close_all()
        admin.execute(f'DROP SCHEMA "{schema}" CASCADE')
        admin.close()


def pytest_terminal_summary(terminalreporter: Any) -> None:
    if _SKIPPED:
        terminalreporter.section("dual-db: postgres leg not run")
        for reason, count in sorted(_SKIPPED.items()):
            terminalreporter.line(f"  {count} test(s) ran on sqlite only: {reason}. Set {REQUIRE_PG_ENV}=1 to fail instead.")
