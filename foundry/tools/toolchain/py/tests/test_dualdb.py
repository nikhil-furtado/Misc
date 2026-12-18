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
        elif kind == "spy":
            body = (
                "import pathlib\n\n\nclass Error(Exception):\n    pass\n\n\n"
                f"def connect(*args, **kwargs):\n    pathlib.Path({str(tmp_path / 'connected')!r}).write_text('yes')\n    raise Error('stub')\n"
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


REMOTE = "postgresql" + "://" + "user" + ":" + SECRET_LIKE + "@" + "192.0.2.1:5432/db"


@inv(27, "a FOUNDRY_PG_URL that is not on this machine is refused before any connection is opened")
def test_a_postgres_url_off_this_machine_is_refused_before_connecting(_inv, run_pytest, stub, tmp_path):
    spy = stub("spy")
    hidden = "postgresql" + "://" + "localhost#" + ":" + SECRET_LIKE + "@" + "192.0.2.1:5432/postgres"  # libpq's host: 192.0.2.1
    outer = ({"FOUNDRY_PG_URL": REMOTE}, {"FOUNDRY_PG_URL": hidden}, {"FOUNDRY_PG_URL": "dbname=x", "PGHOST": "192.0.2.1"})
    for env in (*outer, {"FOUNDRY_PG_URL": "service=main"}, {"FOUNDRY_PG_URL": "dbname=x", "PGSERVICE": "main"}):
        run = run_pytest({"test_db.py": BACKEND_TEST}, env=env, extra_path=[spy])
        assert run.code == 1 and run.outcomes["error"] == 1 and run.outcomes["passed"] == 1, run.out
        assert "refused: FOUNDRY_PG_URL" in run.out and "FOUNDRY_PG_ALLOW_REMOTE" in run.out, run.out
        assert not (tmp_path / "connected").exists(), "the driver was called for a server off this machine"
        assert "192.0.2.1" not in run.out and SECRET_LIKE not in run.out
    allowed = run_pytest(
        {"test_db.py": BACKEND_TEST}, env={"FOUNDRY_PG_URL": REMOTE, "FOUNDRY_PG_ALLOW_REMOTE": "a cluster made for this run only"}, extra_path=[spy]
    )
    assert allowed.outcomes["error"] == 1 and "did not accept a connection" in allowed.out, allowed.out
    assert (tmp_path / "connected").exists(), "with a reasoned opt-in the fixture does connect"


BYPASS = "192.0.2.1"  # a host off this machine, hidden behind userinfo that holds '#' or '?' (libpq reads up to the first '@')
TARGET_TABLE = [
    ("postgresql://u@127.0.0.1:5/db", {}, False), ("postgresql://u@[::1]:5/db", {}, False),
    ("postgresql://u@localhost/db", {}, False), ("postgresql:///db?host=/tmp/pg-run", {}, False),
    ("postgresql://%2Ftmp%2Fpg-run/db", {}, False), ("host=/tmp/pg-run port=5 dbname=x", {}, False),
    ("postgresql:///db", {}, False), ("postgresql://u@localhost/db#part", {}, False), ("postgresql://u@192.0.2.1/db", {}, True),
    ("host=db.example.invalid dbname=x", {}, True), ("postgresql://u@127.0.0.1:1,192.0.2.1:2/db", {}, True),
    ("postgresql://u@localhost/db?hostaddr=192.0.2.1", {}, True), ("postgresql:///db", {"PGHOST": "192.0.2.1"}, True),
    ("dbname=x", {"PGHOSTADDR": "192.0.2.1"}, True), ("service=main", {}, True), ("postgresql:///db", {"PGSERVICE": "main"}, True),
    ("postgresql://u@192.0.2.1/db", {"FOUNDRY_PG_ALLOW_REMOTE": "short"}, True),
    (f"postgresql://localhost#@{BYPASS}:5432/postgres", {}, True), (f"postgresql://127.0.0.1?x@{BYPASS}/postgres", {}, True),
    ("postgresql://" + "[::1]#@db.example.invalid/db", {}, True), ("postgresql://" + ":pa#" + "ss@db.example.invalid/app", {}, True),
    (f"postgresql://u@127.0.0.1#,{BYPASS}/db", {}, True), (f"postgresql://u@localhost%2C{BYPASS}/db", {}, True),
    (f"postgresql://u@localhost/db#part?host={BYPASS}", {}, True), (f"host=/tmp/pg-run\\ hostaddr={BYPASS}", {}, False),
    ("postgresql://u@[::1/db", {}, True), ("postgresql://u@localhost/db?host", {}, True), ("host='/tmp/pg-run", {}, True),
]
PARSERS = {"default": None, "port": "parse_conninfo_fallback"}


@pytest.mark.parametrize("parser", sorted(PARSERS))
@pytest.mark.parametrize(("conninfo", "env", "refused"), TARGET_TABLE)
def test_which_postgres_targets_count_as_this_machine(conninfo, env, refused, parser):
    import foundry_dualdb

    parse = getattr(foundry_dualdb, PARSERS[parser]) if PARSERS[parser] else foundry_dualdb.parse_conninfo
    assert (foundry_dualdb._remote_refusal(conninfo, env, parse) is not None) is refused


def test_the_fallback_parser_reads_host_hostaddr_and_service_as_libpq_does():
    """The port is used only when psycopg is missing; where psycopg is installed it must agree with libpq exactly."""
    conninfo_to_dict = pytest.importorskip("psycopg.conninfo", reason="psycopg not installed: libpq not available").conninfo_to_dict
    from foundry_dualdb import _Unparseable, parse_conninfo_fallback

    extra = ["postgres://u@[::1]:5,[::2]/db?sslmode=disable&", "postgresql://u@/db", "postgresql://", "host = x  port=5",
             "postgresql://h/db?host=a+b", "postgresql://,h/db", "postgresql://u@h/db?a=b=c", "postgresql://u@[]/db",
             "postgresql://u@h/db?host=%zz", "dbname='a\\'b' host=y", "host=x\\", "host", "postgresql://u@h/db?&"]
    for conninfo in [row[0] for row in TARGET_TABLE] + extra:
        try:
            libpq = {k: v for k, v in conninfo_to_dict(conninfo).items() if k in ("host", "hostaddr", "service")}
        except Exception:
            libpq = None
        try:
            port = {k: v for k, v in parse_conninfo_fallback(conninfo).items() if k in ("host", "hostaddr", "service")}
        except _Unparseable:
            port = None
        assert port == libpq, conninfo
