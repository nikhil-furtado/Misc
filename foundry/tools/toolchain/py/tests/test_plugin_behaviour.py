"""The plugin end to end, on scratch projects run in a subprocess: phases, exemptions, forced environment, cleanup."""

import os
import socket
import tempfile
from pathlib import Path

import pytest

SWALLOW = '''
import socket


def test_swallows_the_refusal():
    try:
        socket.create_connection(("203.0.113.7", 9), timeout=0.2)
    except Exception:
        pass


def test_stays_on_this_machine():
    with socket.socket() as server:
        server.bind(("127.0.0.1", 0))
'''


IMPORT_PYTEST = "import pytest\n\n"


def inv(number, title):
    ident = f"INV-toolchain-root-{number}"
    return pytest.mark.parametrize("_inv", [pytest.param(ident, id=f"[{ident}] {title}")])


@inv(2, "real network use fails the test at the end of its phase even when the code under test swallowed the refusal")
def test_a_swallowed_refusal_still_fails_the_test(_inv, run_pytest):
    run = run_pytest({"test_swallow.py": SWALLOW})
    assert run.code == 1, run.out
    assert run.outcomes["failed"] == 1 and run.outcomes["passed"] == 1, run.out
    assert "tried to reach the real network" in run.out
    assert "[socket] connect 203.0.113.7:9" in run.out
    assert "netguard: real network use" in run.out  # the summary at the end of the run lists it too


def test_a_leak_in_setup_and_in_teardown_is_an_error_of_that_phase(run_pytest):
    files = {
        "test_phases.py": '''
import socket
import pytest


def leak():
    try:
        socket.create_connection(("203.0.113.7", 9), timeout=0.2)
    except OSError:
        pass


@pytest.fixture
def leaks_in_setup():
    leak()


@pytest.fixture
def leaks_in_teardown():
    yield
    leak()


def test_setup(leaks_in_setup):
    pass


def test_teardown(leaks_in_teardown):
    pass
'''
    }
    run = run_pytest(files)
    assert run.outcomes["error"] == 2 and run.outcomes["failed"] == 0, run.out
    assert "(setup)" in run.out and "(teardown)" in run.out


@inv(6, "an allow_network marker or an exempt file without a reason is a usage error")
def test_exemptions_need_a_reason(_inv, run_pytest):
    bare = run_pytest({"test_a.py": IMPORT_PYTEST + "@pytest.mark.allow_network\ndef test_a():\n    pass\n"})
    assert bare.code != 0 and "allow_network needs a reason" in bare.out, bare.out
    blank = run_pytest({"test_a.py": IMPORT_PYTEST + "@pytest.mark.allow_network(reason='  ')\ndef test_a():\n    pass\n"})
    assert blank.code != 0 and "allow_network needs a reason" in blank.out, blank.out
    ini = run_pytest({"test_a.py": "def test_a():\n    pass\n"}, ini="netguard_exempt =\n    test_a.py\n")
    assert ini.code != 0 and "needs a reason" in ini.out, ini.out
    empty = run_pytest({"test_a.py": "def test_a():\n    pass\n"}, ini="netguard_exempt =\n    test_a.py ::   \n")
    assert empty.code != 0 and "needs a reason" in empty.out, empty.out


def test_a_marked_or_listed_test_is_not_guarded_and_the_reason_is_shown(run_pytest):
    files = {
        "test_marked.py": (
            "import pytest\n\n"
            "@pytest.mark.allow_network(reason='talks to a real sandbox host in a scheduled job')\n"
            "def test_marked(netguard):\n    assert netguard.armed_depth == 0\n\n"
            "def test_guarded(netguard):\n    assert netguard.armed_depth > 0\n"
        ),
        "test_wire.py": "def test_listed(netguard):\n    assert netguard.armed_depth == 0\n",
    }
    run = run_pytest(files, ini="netguard_exempt =\n    test_wire.py :: drives a socket pair against a helper process\n")
    assert run.code == 0 and run.outcomes["passed"] == 3, run.out
    assert "netguard exemptions" in run.out and "test_wire.py: drives a socket pair against a helper process" in run.out


@inv(1, "test configuration is forced through the environment and wins over a value already set outside")
def test_forced_environment_beats_the_outer_environment_before_any_test_module_is_imported(_inv, run_pytest, tmp_path):
    record = tmp_path / "record.txt"
    files = {
        "test_forced.py": f'''
import os
from pathlib import Path

AT_IMPORT = (os.environ["DB_PATH"], os.environ["APP_ENV"], os.environ["FORCE_TEST_ENV"], os.environ["IMAGE_QA"], os.environ["MEDIA_DIR"])


def test_values_seen_when_the_module_was_imported():
    db, app_env, marker, image_qa, media = AT_IMPORT
    run_dir = Path(os.environ["TMPDIR"]).parent
    assert Path(db).parent == run_dir or run_dir in Path(db).parents
    assert "never-touch" not in db and "never-touch" not in os.environ["TMPDIR"]
    assert (app_env, marker, image_qa) == ("test", "1", "off")
    assert media == str(run_dir / "media")
    Path({str(record)!r}).write_text(str(run_dir))


def test_the_value_during_a_test_is_a_file_in_this_tests_own_folder(tmp_data_dir):
    assert os.environ["DB_PATH"] == str(tmp_data_dir / "test.db")
'''
    }
    outer = {"DB_PATH": "/never-touch/dev.db", "APP_ENV": "production", "FORCE_TEST_ENV": "0", "TMPDIR": "/never-touch/tmp", "IMAGE_QA": "on"}
    run = run_pytest(files, ini='foundry_force_env =\n    IMAGE_QA=off\n    MEDIA_DIR={run_dir}/media\n', env=outer)
    assert run.code == 0 and run.outcomes["passed"] == 2, run.out
    assert not Path(record.read_text()).exists(), "the run folder must be removed when the run ends"


@inv(26, "DATABASE_URL, every *_DATABASE_URL and the libpq PG* variables from the outer environment are gone before any test module is imported")
def test_database_urls_and_libpq_variables_from_the_outer_shell_never_reach_a_test(_inv, run_pytest):
    files = {
        "test_dburl.py": '''
import os

AT_IMPORT = {k: v for k, v in os.environ.items() if k.upper() == "DATABASE_URL" or k.upper().endswith("_DATABASE_URL")}
LIBPQ = ("PGHOST", "PGHOSTADDR", "PGPORT", "PGDATABASE", "PGUSER", "PGPASSWORD", "PGPASSFILE", "PGSERVICE", "PGSERVICEFILE")
LIBPQ_AT_IMPORT = sorted(k for k in LIBPQ if k in os.environ)


def test_no_database_url_was_inherited():
    assert set(AT_IMPORT) == {"REPORTS_DATABASE_URL"}, sorted(AT_IMPORT)
    assert LIBPQ_AT_IMPORT == [], LIBPQ_AT_IMPORT
    run_dir = os.path.dirname(os.environ["TMPDIR"])
    assert AT_IMPORT["REPORTS_DATABASE_URL"] == "sqlite:///" + run_dir + "/reports.db"
    assert "DATABASE_URL" not in os.environ and "ORDERS_DATABASE_URL" not in os.environ
'''
    }
    never = "postgresql" + "://" + "never-touch" + "/dev"
    outer = {"DATABASE_URL": never, "ORDERS_DATABASE_URL": never, "REPORTS_DATABASE_URL": never, "database_url": never}
    libpq = ("PGHOST", "PGHOSTADDR", "PGPORT", "PGDATABASE", "PGUSER", "PGPASSWORD", "PGPASSFILE", "PGSERVICE", "PGSERVICEFILE")
    outer.update({name: "never-touch" for name in libpq})  # libpq would read these for psycopg.connect("") or dbname=x
    run = run_pytest(files, ini="foundry_force_env =\n    REPORTS_DATABASE_URL=sqlite:///{run_dir}/reports.db\n", env=outer)
    assert run.code == 0 and run.outcomes["passed"] == 1, run.out


@inv(28, "a network call made while a test module is imported fails the run and names the collection phase")
def test_network_use_at_import_time_fails_collection(_inv, run_pytest):
    files = {
        "test_import_leak.py": '''
import socket

try:
    socket.create_connection(("203.0.113.7", 9), timeout=0.2)
except Exception:
    pass


def test_looks_fine():
    pass
'''
    }
    run = run_pytest(files)
    assert run.code != 0, run.out
    assert "collection phase of test_import_leak.py" in run.out and "[socket] connect 203.0.113.7:9" in run.out, run.out
    assert "netguard: real network use" in run.out and "test_import_leak.py (collection)" in run.out
    exempt = run_pytest(files, ini="netguard_exempt =\n    test_import_leak.py :: reaches a helper at import time\n")
    assert "collection phase" not in exempt.out and "[socket]" not in exempt.out, exempt.out


def test_an_exemption_names_one_file_by_its_path_not_every_file_with_that_name(run_pytest):
    files = {
        "alpha/test_client.py": "from pathlib import Path\n\n\ndef test_alpha():\n    pass\n",
        "beta/test_client.py": SWALLOW,
    }
    run = run_pytest(files, "--import-mode=importlib", ini="netguard_exempt =\n    alpha/test_client.py :: a helper of its own\n")
    assert run.code == 1 and run.outcomes["failed"] == 1, run.out
    assert "beta/test_client.py" in run.out


def test_the_run_folder_is_a_new_one_per_run_under_the_system_temp(run_pytest, tmp_path):
    record = tmp_path / "dir.txt"
    files = {"test_a.py": f"import os, pathlib\n\ndef test_a():\n    pathlib.Path({str(record)!r}).write_text(os.environ['TMPDIR'])\n"}
    assert run_pytest(files).code == 0
    first = Path(record.read_text())
    assert run_pytest(files).code == 0
    assert Path(record.read_text()) != first
    assert first.parts[:2] == Path(tempfile.gettempdir()).parts[:2] and "foundry-pytest-" in str(first)
    assert not first.parent.exists()


def test_a_bad_force_env_line_is_a_usage_error(run_pytest):
    run = run_pytest({"test_a.py": "def test_a():\n    pass\n"}, ini="foundry_force_env =\n    NOT_AN_ASSIGNMENT\n")
    assert run.code != 0 and "must be NAME=value" in run.out, run.out


def test_tmp_data_dir_is_fresh_for_every_test_and_removed_after(run_pytest, tmp_path):
    seen = tmp_path / "seen.txt"
    files = {
        "test_dirs.py": f"""
import os
from pathlib import Path


def test_one(tmp_data_dir):
    assert list(tmp_data_dir.iterdir()) == []
    (tmp_data_dir / "leftover").write_text("x")
    Path({str(seen)!r}).open("a").write(str(tmp_data_dir) + "\\n")


def test_two(tmp_data_dir):
    assert list(tmp_data_dir.iterdir()) == []
    Path({str(seen)!r}).open("a").write(str(tmp_data_dir) + "\\n")
"""
    }
    assert run_pytest(files).code == 0
    first, second = (Path(p) for p in seen.read_text().split())
    assert first != second and not first.exists() and not second.exists()


def test_the_guard_does_not_leak_between_tests_or_leave_patches_armed(run_pytest):
    files = {
        "test_depth.py": "def test_armed(netguard):\n    assert netguard.armed_depth == 1\n\n"
        "def test_still_one(netguard):\n    assert netguard.armed_depth == 1\n",
        "test_after.py": "import socket\n\ndef test_a_plain_socket_works(netguard):\n"
        "    with socket.socket() as s:\n        s.bind(('127.0.0.1', 0))\n",
    }
    assert run_pytest(files).code == 0


def test_a_leaked_connection_to_this_machine_is_not_a_network_use(run_pytest):
    files = {"test_local.py": "import socket\n\ndef test_loopback(netguard):\n"
             "    with socket.socket() as s:\n        s.bind(('127.0.0.1', 0))\n        s.listen(1)\n"
             "        socket.create_connection(s.getsockname(), timeout=1).close()\n"}
    run = run_pytest(files)
    assert run.code == 0, run.out


def test_the_marker_is_registered_so_strict_markers_accepts_it(run_pytest):
    files = {"test_m.py": IMPORT_PYTEST + "@pytest.mark.allow_network(reason='r')\ndef test_m():\n    pass\n"}
    assert run_pytest(files, "--strict-markers").code == 0


def test_this_process_has_the_forced_test_environment():
    assert os.environ["FORCE_TEST_ENV"] == "1" and os.environ["APP_ENV"] == "test"
    assert Path(os.environ["DB_PATH"]).name == "test.db"
    with socket.socket() as probe:  # and the plugin's own guard is armed around this very test
        probe.bind(("127.0.0.1", 0))
