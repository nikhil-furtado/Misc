"""The root conftest.py and pyproject.toml, copied into a scratch tree with two Python modules: sys.path, the
foundry_kit namespace, working-directory independence, test files with the same name, and the plugin entry point."""

import os
import shutil
import subprocess
import sys
import tomllib
from pathlib import Path

import pytest

PLUGIN_DIR = Path(__file__).resolve().parents[1]
ROOT = PLUGIN_DIR.parents[2]
MODEL_TEST = """
import foundry_kit.alpha
import foundry_kit.beta


def test_models():
    assert (foundry_kit.alpha.NAME, foundry_kit.beta.NAME) == ("alpha", "beta")
"""


def inv(number, title):
    ident = f"INV-toolchain-root-{number}"
    return pytest.mark.parametrize("_inv", [pytest.param(ident, id=f"[{ident}] {title}")])


def clean_env(**extra):
    env = {k: v for k, v in os.environ.items() if not k.startswith(("PYTEST", "FOUNDRY_", "DB_PATH", "APP_ENV", "FORCE_TEST", "PYTHONPATH"))}
    env["PYTHONDONTWRITEBYTECODE"] = "1"  # the plugin folder is symlinked in: it must not gain a __pycache__
    env.update(extra)
    return env


def run_in(cwd, *args, env=None):
    proc = subprocess.run(
        [sys.executable, "-m", "pytest", "-p", "no:cacheprovider", "-q", *args],
        cwd=cwd, env=env or clean_env(), capture_output=True, text=True, timeout=180, check=False,
    )
    return proc.returncode, proc.stdout + proc.stderr


@pytest.fixture
def tree(tmp_path):
    app = tmp_path / "app"
    (app / "tools" / "toolchain").mkdir(parents=True)
    shutil.copy(ROOT / "conftest.py", app / "conftest.py")
    shutil.copy(ROOT / "pyproject.toml", app / "pyproject.toml")
    (app / "tools" / "toolchain" / "py").symlink_to(PLUGIN_DIR)
    for module_id, name in (("py-alpha", "alpha"), ("py-beta", "beta")):
        module = app / "modules" / module_id
        (module / "foundry_kit" / name).mkdir(parents=True)
        (module / "foundry_kit" / name / "__init__.py").write_text(f"NAME = {name!r}\n")
        (module / "test").mkdir()
        (module / "test" / "test_models.py").write_text(MODEL_TEST)  # the same file name in two modules
    return app


def test_modules_merge_into_one_foundry_kit_from_any_working_directory_with_no_pythonpath(tree, tmp_path):
    for cwd, target in ((tree, "modules"), (tree / "modules" / "py-alpha", "test"), (tmp_path, str(tree / "modules" / "py-beta" / "test"))):
        code, out = run_in(cwd, target)
        assert code == 0 and " passed" in out and "failed" not in out and "error" not in out.lower(), f"{cwd}: {out}"
    code, out = run_in(tree, "modules")
    assert "2 passed" in out, out  # test_models.py exists twice: importlib mode collects both


@inv(1, "the root conftest forces DB_PATH before any test module is imported, whatever the outer environment holds")
def test_the_root_conftest_forces_the_database_path_ahead_of_every_import(_inv, tree):
    (tree / "modules" / "py-alpha" / "test" / "test_forced.py").write_text(
        "import os\n\nAT_IMPORT = os.environ['DB_PATH']\n\n\n"
        "def test_forced_at_import():\n    assert 'never-touch' not in AT_IMPORT\n"
        "    assert os.path.basename(os.path.dirname(os.environ['TMPDIR'])).startswith('foundry-pytest-')\n"
        "    assert AT_IMPORT.endswith('tests.db')\n"
    )
    outer = clean_env(DB_PATH="/never-touch/dev.db", TMPDIR="/never-touch/tmp", APP_ENV="production", FORCE_TEST_ENV="0")
    code, out = run_in(tree, "modules/py-alpha/test/test_forced.py", env=outer)
    assert code == 0 and "1 passed" in out, out


def test_a_module_directory_only_counts_when_it_is_named_py_star(tree):
    stray = tree / "modules" / "ts-only" / "foundry_kit" / "stray"
    stray.mkdir(parents=True)
    (stray / "__init__.py").write_text("NAME = 'stray'\n")
    probe = tree / "modules" / "py-alpha" / "test" / "test_stray.py"
    probe.write_text("import importlib.util\n\ndef test_stray_is_not_importable():\n    assert importlib.util.find_spec('foundry_kit.stray') is None\n")
    code, out = run_in(tree, str(probe))
    assert code == 0, out


def entry_point_dist(tmp_path):
    entry = tomllib.loads((PLUGIN_DIR / "pyproject.toml").read_text())["project"]["entry-points"]["pytest11"]
    dist = tmp_path / "site" / "foundry_netguard-0.1.0.dist-info"
    dist.mkdir(parents=True)
    (dist / "METADATA").write_text("Metadata-Version: 2.1\nName: foundry-netguard\nVersion: 0.1.0\n")
    (dist / "entry_points.txt").write_text("[pytest11]\n" + "".join(f"{name} = {target}\n" for name, target in entry.items()))
    return tmp_path / "site"


def test_the_declared_entry_point_loads_the_plugin_with_no_conftest(tmp_path):
    site = entry_point_dist(tmp_path)
    project = tmp_path / "bare"
    project.mkdir()
    (project / "pytest.ini").write_text("[pytest]\n")
    (project / "test_x.py").write_text("def test_x(netguard, tmp_data_dir):\n    assert netguard.armed_depth == 1 and tmp_data_dir.is_dir()\n")
    env = clean_env(PYTHONPATH=os.pathsep.join([str(site), str(PLUGIN_DIR)]))
    code, out = run_in(project, "-c", str(project / "pytest.ini"), "--rootdir", str(project), env=env)
    assert code == 0 and "1 passed" in out, out


def test_an_installed_plugin_and_the_root_conftest_do_not_register_it_twice(tree, tmp_path):
    site = entry_point_dist(tmp_path)
    env = clean_env(PYTHONPATH=os.pathsep.join([str(site), str(PLUGIN_DIR)]))
    code, out = run_in(tree, "modules", env=env)
    assert code == 0 and "2 passed" in out and "already registered" not in out, out
