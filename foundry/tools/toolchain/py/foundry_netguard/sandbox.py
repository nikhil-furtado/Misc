"""One sandbox per test run: a temp folder removed when the run ends, and test configuration forced through the
environment (DATABASE_URL, *_DATABASE_URL and libpq's PG* connection variables removed), so a development database
or media folder can never be touched by a test run."""

from __future__ import annotations

import os
import shutil
import tempfile
from collections.abc import Mapping, MutableMapping
from pathlib import Path

MARKER = "FORCE_TEST_ENV"
PREFIX = "foundry-pytest-"


def is_database_url_name(name: str) -> bool:
    """DATABASE_URL (the variable of the py-* modules) and any *_DATABASE_URL. foundry_force_env may set one again,
    pointing into the run folder; FOUNDRY_PG_URL is the throwaway cluster's and is checked by db_backend instead."""
    upper = name.upper()
    return upper == "DATABASE_URL" or upper.endswith("_DATABASE_URL")


# What libpq reads from the environment to choose a server, log in or find a service entry. libpq opens its own
# sockets, which the network guard never sees, so code under test that connects with an empty or partial conninfo
# would otherwise reach the server the outer shell names. FOUNDRY_PG_URL has to say everything instead.
LIBPQ_CONNECTION_VARS = (
    "PGHOST", "PGHOSTADDR", "PGPORT", "PGDATABASE", "PGUSER", "PGPASSWORD", "PGPASSFILE", "PGSERVICE", "PGSERVICEFILE",
    "PGSYSCONFDIR", "PGOPTIONS",
)


def is_removed_name(name: str) -> bool:
    return is_database_url_name(name) or name in LIBPQ_CONNECTION_VARS


class RunSandbox:
    def __init__(self, base: str | None = None) -> None:
        self.path = Path(tempfile.mkdtemp(prefix=PREFIX, dir=base)).resolve()
        (self.path / "tmp").mkdir()
        self.extra: dict[str, str] = {}
        self.removed_libpq: dict[str, str] = {}  # the outer values, read by db_backend's refusal and never used to connect

    @property
    def db_path(self) -> Path:
        return self.path / "tests.db"

    def forced(self) -> dict[str, str]:
        """What is forced, always by assignment (never setdefault): a value already in the environment loses."""
        values = {"DB_PATH": str(self.db_path), "APP_ENV": "test", "TMPDIR": str(self.path / "tmp"), MARKER: "1"}
        values.update({k: v.replace("{run_dir}", str(self.path)) for k, v in self.extra.items()})
        return values

    def apply(self, environ: MutableMapping[str, str], extra: Mapping[str, str] | None = None) -> None:
        self.extra.update(extra or {})
        for key in [k for k in environ if is_removed_name(k)]:
            if key in LIBPQ_CONNECTION_VARS:
                self.removed_libpq[key] = environ[key]
            del environ[key]  # DATABASE_URL, every *_DATABASE_URL and PGHOST & co. from the outer shell: never inherited
        environ.update(self.forced())

    def cleanup(self) -> None:
        shutil.rmtree(self.path, ignore_errors=True)


_RUN: RunSandbox | None = None


def force_test_env(extra: Mapping[str, str] | None = None) -> RunSandbox:
    """Create the run sandbox once and force the test environment into os.environ. Safe to call again: the forced
    values are assigned again (code that changed them in between does not win) and `extra` is merged.
    `extra` values may contain {run_dir}, for example {"MEDIA_DIR": "{run_dir}/media"}."""
    global _RUN
    if _RUN is None:
        _RUN = RunSandbox()
    _RUN.apply(os.environ, extra)
    tempfile.tempdir = os.environ["TMPDIR"]
    return _RUN


def removed_libpq_env() -> dict[str, str]:
    """The libpq connection variables the sandbox removed from the outer environment (empty before the first run)."""
    return dict(_RUN.removed_libpq) if _RUN is not None else {}


def release_run() -> None:
    global _RUN
    if _RUN is not None:
        _RUN.cleanup()
        tempfile.tempdir = None
        _RUN = None
