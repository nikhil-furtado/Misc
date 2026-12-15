"""db_backend: sqlite always, postgres when it can run, and a skipped postgres leg is never silent."""

import pytest

BACKEND_TEST = "def test_runs_on(db_backend):\n    assert db_backend.name in ('sqlite', 'postgres')\n"
SECRET_LIKE = "hunt" + "er2-password"
URL = "postgresql" + "://" + "user" + ":" + SECRET_LIKE + "@" + "127.0.0.1:1/db"  # built from pieces: no secret-shaped literal


def inv(number, title):
    ident = f"INV-toolchain-root-{number}"
    return pytest.mark.parametrize("_inv", [pytest.param(ident, id=f"[{ident}] {title}")])


@pytest.fixture
def stub(tmp_path):
    """A stand-in psycopg that is on the path ahead of any installed one: 'absent', or 'refuses connections'."""

    def make(kind):
        package = tmp_path / "stubs" / "psycopg"
        package.mkdir(parents=True, exist_ok=True)
        if kind == "absent":
            body = "raise ImportError('stub: psycopg is not available')\n"
        elif kind == "ascii":
            body = (
                "class Error(Exception):\n    pass\n\n\n"
                "class Result:\n    def fetchone(self):\n        return ('SQL_ASCII',)\n\n\n"
                "class Conn:\n    def execute(self, *a):\n        return Result()\n\n    def close(self):\n        pass\n\n\n"
                "def connect(*args, **kwargs):\n    return Conn()\n"
            )
        else:
            body = (
                "class Error(Exception):\n    pass\n\n\n"
                f"def connect(*args, **kwargs):\n    raise Error('password authentication failed for {SECRET_LIKE}')\n"
            )
        (package / "__init__.py").write_text(body)
        return tmp_path / "stubs"

    return make


@inv(7, "the postgres leg is skipped with a visible reason, and FOUNDRY_REQUIRE_PG=1 turns the skip into a failure")
def test_a_missing_postgres_leg_is_visible_and_can_be_made_fatal(_inv, run_pytest):
    skipped = run_pytest({"test_db.py": BACKEND_TEST})
    assert skipped.code == 0 and skipped.outcomes["passed"] == 1 and skipped.outcomes["skipped"] == 1, skipped.out
    assert "FOUNDRY_PG_URL is not set" in skipped.out and "dual-db: postgres leg not run" in skipped.out
    required = run_pytest({"test_db.py": BACKEND_TEST}, env={"FOUNDRY_REQUIRE_PG": "1"})
    assert required.code == 1 and required.outcomes["error"] == 1 and required.outcomes["passed"] == 1, required.out
    assert "the postgres leg is required" in required.out


def test_a_cluster_that_is_not_utf8_is_refused_because_it_hides_dialect_behaviour(run_pytest, stub):
    run = run_pytest({"test_db.py": BACKEND_TEST}, env={"FOUNDRY_PG_URL": URL}, extra_path=[stub("ascii")])
    assert run.outcomes["error"] == 1 and "server_encoding SQL_ASCII" in run.out and "initdb -E UTF8" in run.out, run.out


@inv(9, "a refused postgres connection fails loudly and never prints the URL, the user or the driver's message")
def test_psycopg_missing_is_a_reason_and_a_dead_server_is_a_failure_that_names_no_secret(_inv, run_pytest, stub):
    env = {"FOUNDRY_PG_URL": URL}
    absent = run_pytest({"test_db.py": BACKEND_TEST}, env=env, extra_path=[stub("absent")])
    assert absent.outcomes["skipped"] == 1 and "psycopg is not installed" in absent.out, absent.out
    dead = run_pytest({"test_db.py": BACKEND_TEST}, env=env, extra_path=[stub("dead")])
    assert dead.outcomes["error"] == 1 and "did not accept a connection" in dead.out, dead.out
    assert SECRET_LIKE not in dead.out and "127.0.0.1:1" not in dead.out and "password authentication" not in dead.out


def test_each_sqlite_test_gets_its_own_database_file(run_pytest):
    files = {
        "test_db.py": """
def test_a(db_backend):
    if db_backend.name != "sqlite":
        return
    conn = db_backend.connect()
    conn.execute("create table t (v integer)")
    conn.execute("insert into t values (1)")
    conn.commit()


def test_b(db_backend):
    if db_backend.name != "sqlite":
        return
    conn = db_backend.connect()
    assert conn.execute("select count(*) from sqlite_master").fetchone()[0] == 0
"""
    }
    run = run_pytest(files)
    assert run.code == 0 and run.outcomes["failed"] == 0, run.out
