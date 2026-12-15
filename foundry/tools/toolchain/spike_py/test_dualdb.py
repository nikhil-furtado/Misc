"""Spike: the same tests run on every supported database through the db_backend fixture."""

import sqlite3


def test_rows_roundtrip_on_each_backend(db_backend):
    conn = db_backend.connect()
    conn.execute("create table item (id integer primary key, label text not null)")
    for n in (1, 2, 3):
        conn.execute(f"insert into item (id, label) values ({db_backend.placeholder}, {db_backend.placeholder})", (n, f"row {n}"))
    conn.commit()
    rows = conn.execute("select id, label from item order by id").fetchall()
    assert [tuple(r) for r in rows] == [(1, "row 1"), (2, "row 2"), (3, "row 3")]


def test_a_dialect_difference_is_visible_to_the_suite(db_backend):
    conn = db_backend.connect()
    value = conn.execute("select 1 = 1").fetchone()[0]
    # sqlite answers the integer 1, postgres answers True: code that compares with `is True` ships a dialect bug
    assert value == 1
    assert isinstance(value, bool) is (db_backend.name == "postgres")


def test_every_backend_name_is_known(db_backend):
    assert db_backend.name in ("sqlite", "postgres")
    if db_backend.name == "sqlite":
        assert isinstance(db_backend.connect(), sqlite3.Connection)
