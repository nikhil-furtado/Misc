"""Helpers for the plugin self-tests: run a scratch pytest project in a subprocess and read its outcome."""

import os
import re
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

import pytest

PLUGIN_DIR = Path(__file__).resolve().parents[1]
ROOT = PLUGIN_DIR.parents[2]
DEFAULT_CONFTEST = 'pytest_plugins = ["foundry_netguard.plugin", "foundry_dualdb"]\n'
OUTCOME = re.compile(r"(\d+) (passed|failed|skipped|errors?|warnings?)")


@dataclass
class Run:
    code: int
    out: str

    @property
    def outcomes(self) -> dict[str, int]:
        found = {"passed": 0, "failed": 0, "skipped": 0, "error": 0}
        summary = [line for line in self.out.splitlines() if OUTCOME.search(line) and (" in " in line or line.startswith("="))]
        for count, word in OUTCOME.findall(summary[-1] if summary else ""):
            found["error" if word.startswith("error") else word] = int(count)
        return found


@pytest.fixture
def run_pytest(tmp_path):
    """run_pytest({"test_x.py": "..."}, ini="...", env={...}) runs pytest on a scratch project and returns a Run."""

    def run(files, *args, ini="", env=None, extra_path=(), cwd=None, plugins=True):
        project = tmp_path / "project"
        project.mkdir(exist_ok=True)
        if plugins and "conftest.py" not in files:
            files = {**files, "conftest.py": DEFAULT_CONFTEST}
        for name, text in files.items():
            target = project / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(text)
        (project / "pytest.ini").write_text("[pytest]\n" + ini)
        clean = {k: v for k, v in os.environ.items() if not k.startswith(("PYTEST", "FOUNDRY_", "DB_PATH", "APP_ENV", "FORCE_TEST"))}
        clean["PYTHONPATH"] = os.pathsep.join([*map(str, extra_path), str(PLUGIN_DIR)])
        clean["PYTHONDONTWRITEBYTECODE"] = "1"  # the plugin's own folder must not gain a __pycache__ (copy-set hygiene)
        clean.update(env or {})
        proc = subprocess.run(
            [sys.executable, "-m", "pytest", "-c", str(project / "pytest.ini"), "--rootdir", str(project), "-p", "no:cacheprovider", "-q", *args],
            cwd=cwd or project,
            env=clean,
            capture_output=True,
            text=True,
            timeout=180,
            check=False,
        )
        return Run(proc.returncode, proc.stdout + proc.stderr)

    run.project = tmp_path / "project"
    return run
