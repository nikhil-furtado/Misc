"""db_backend: run the same test on every supported database, or dialect bugs ship.

    def test_roundtrip(db_backend):
        with db_backend.connect() as conn:          # sqlite3 or psycopg, one isolated database or schema per test
            ...
            conn.execute(f"insert into t values ({db_backend.placeholder})", (1,))

The postgres leg needs FOUNDRY_PG_URL (set by tools/pg-sandbox/with-pg.mjs) and psycopg. When either is missing the
leg is skipped with the reason, shown in the skip summary and in the terminal summary. FOUNDRY_REQUIRE_PG=1 turns that
skip into a failure, so a CI job that must exercise Postgres cannot pass by silently running SQLite only. A URL that is
set but refuses connections is always a failure. The URL is never printed.
"""

from __future__ import annotations

import contextlib
import os
import sqlite3
import uuid
from collections.abc import Callable, Iterator
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import pytest

BACKENDS = ("sqlite", "postgres")
PG_URL_ENV = "FOUNDRY_PG_URL"
REQUIRE_PG_ENV = "FOUNDRY_REQUIRE_PG"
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


def _postgres_unavailable() -> str | None:
    if not os.environ.get(PG_URL_ENV):
        return f"{PG_URL_ENV} is not set (start a throwaway cluster with tools/pg-sandbox/with-pg.mjs)"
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
