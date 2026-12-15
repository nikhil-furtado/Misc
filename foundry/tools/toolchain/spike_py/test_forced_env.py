"""Spike: the run sandbox forces the test configuration, and each test gets its own folder."""

import os
import tempfile
from pathlib import Path


def test_db_path_is_inside_the_per_test_folder(tmp_data_dir):
    assert Path(os.environ["DB_PATH"]) == tmp_data_dir / "test.db"
    assert tmp_data_dir.is_dir() and not any(tmp_data_dir.iterdir())


def test_the_run_folder_holds_everything_a_test_makes():
    assert os.environ["FORCE_TEST_ENV"] == "1"
    assert os.environ["APP_ENV"] == "test"
    assert Path(tempfile.gettempdir()) == Path(os.environ["TMPDIR"])
    assert Path(os.environ["TMPDIR"]).name == "tmp"
