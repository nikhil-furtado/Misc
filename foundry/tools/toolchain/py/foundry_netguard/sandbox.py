"""One sandbox per test run: a temp folder removed when the run ends, and test configuration forced through the
environment, so a development database or media folder can never be touched by a test run."""

from __future__ import annotations

import os
import shutil
import tempfile
from collections.abc import Mapping, MutableMapping
from pathlib import Path

MARKER = "FORCE_TEST_ENV"
PREFIX = "foundry-pytest-"


class RunSandbox:
    def __init__(self, base: str | None = None) -> None:
        self.path = Path(tempfile.mkdtemp(prefix=PREFIX, dir=base)).resolve()
        (self.path / "tmp").mkdir()
        self.extra: dict[str, str] = {}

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


def release_run() -> None:
    global _RUN
    if _RUN is not None:
        _RUN.cleanup()
        tempfile.tempdir = None
        _RUN = None
