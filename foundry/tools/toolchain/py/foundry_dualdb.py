"""db_backend: run the same test on every supported database, or dialect bugs ship.

    def test_roundtrip(db_backend):
        with db_backend.connect() as conn:          # sqlite3 or psycopg, one isolated database or schema per test
            ...
            conn.execute(f"insert into t values ({db_backend.placeholder})", (1,))

The postgres leg needs FOUNDRY_PG_URL and psycopg. FOUNDRY_PG_URL must name a throwaway cluster on this machine: the
fixture creates and drops schemas there with full rights, and libpq opens its own sockets, which the network guard
never sees. So a URL whose host is not loopback or a unix socket directory is refused before any connection, unless
FOUNDRY_PG_ALLOW_REMOTE carries the reason (at least 12 characters) for using another host. When either is missing the
leg is skipped with the reason, shown in the skip summary and in the terminal summary. FOUNDRY_REQUIRE_PG=1 turns that
skip into a failure, so a CI job that must exercise Postgres cannot pass by silently running SQLite only. A URL that is
set but refuses connections is always a failure. The URL is never printed.
"""

from __future__ import annotations

import contextlib
import ipaddress
import os
import re
import sqlite3
import uuid
from collections.abc import Callable, Iterator
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any
from urllib.parse import parse_qsl, unquote, urlsplit

import pytest

BACKENDS = ("sqlite", "postgres")
PG_URL_ENV = "FOUNDRY_PG_URL"
REQUIRE_PG_ENV = "FOUNDRY_REQUIRE_PG"
ALLOW_REMOTE_ENV = "FOUNDRY_PG_ALLOW_REMOTE"
_KEYWORD = re.compile(r"\s*(\w+)\s*=\s*('(?:[^'\\]|\\.)*'|\S*)")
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


def _conninfo_targets(url: str, environ: dict[str, str]) -> tuple[list[str], bool]:
    """The hosts and host addresses libpq would use for this conninfo (URL or key=value form), with PGHOST and
    PGHOSTADDR filling in when it names none; and whether it names a service file entry, which cannot be checked."""
    params: dict[str, str] = {}
    hosts: list[str] = []
    if url.startswith(("postgresql://", "postgres://")):
        parts = urlsplit(url)
        netloc = parts.netloc.rpartition("@")[2]
        for piece in netloc.split(","):
            host = piece[1 : piece.index("]")] if piece.startswith("[") and "]" in piece else piece.partition(":")[0]
            if host:
                hosts.append(unquote(host))
        params.update(parse_qsl(parts.query))
    else:
        for key, raw in _KEYWORD.findall(url):
            value = raw[1:-1] if raw.startswith("'") and raw.endswith("'") else raw
            params[key] = re.sub(r"\\(.)", r"\1", value)
    hosts += [h for h in params.get("host", "").split(",") if h]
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


def _remote_refusal(url: str, environ: dict[str, str]) -> str | None:
    """Why this conninfo may not be used, or None. Never quotes the URL: it can carry a password."""
    if len(environ.get(ALLOW_REMOTE_ENV, "").strip()) >= 12:
        return None
    targets, service = _conninfo_targets(url, environ)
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

    not_local = _remote_refusal(os.environ.get(PG_URL_ENV, ""), dict(os.environ)) if os.environ.get(PG_URL_ENV) else None
    if not_local is not None:  # before psycopg is imported or anything connects: a dev or production server is never used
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
