"""Root pytest configuration for Foundry and for every Python module (toolchain-root).

* Puts tools/toolchain/py (the test plugins) and every modules/py-*/ directory on sys.path. Each module keeps its code
  under foundry_kit/<name>/, and foundry_kit has no __init__.py anywhere (PEP 420 namespace package), so the modules
  merge into one import root exactly as they do once copied into an app. Done here, not per test file, so the suite
  runs the same from any working directory.
* Loads the plugins: foundry_netguard (real network use fails the test, per-run sandbox, provider fakes) and
  foundry_dualdb (the db_backend fixture, sqlite and postgres).
* Forces the test environment (DB_PATH and friends) now, before any test module is imported, and writes no bytecode.
"""

import importlib.metadata
import sys
from pathlib import Path

sys.dont_write_bytecode = True  # no __pycache__ inside a module folder: a test run leaves the copy set clean
ROOT = Path(__file__).resolve().parent

for entry in (*sorted(str(p) for p in (ROOT / "modules").glob("py-*") if p.is_dir()), str(ROOT / "tools" / "toolchain" / "py")):
    if entry not in sys.path:
        sys.path.insert(0, entry)

from foundry_netguard.sandbox import force_test_env  # noqa: E402

force_test_env()

# An installed foundry-netguard registers itself through its pytest11 entry point; loading it twice is an error.
_installed = any(ep.name == "foundry_netguard" for ep in importlib.metadata.entry_points(group="pytest11"))
pytest_plugins = ["foundry_dualdb"] if _installed else ["foundry_netguard.plugin", "foundry_dualdb"]
