"""pytest plugin: the network guard around collection and every phase of every test, the per-run sandbox, and fakes.

Load it with `pytest_plugins = ["foundry_netguard.plugin"]` in the root conftest.py, or install the package: the
`pytest11` entry point in this directory's pyproject.toml loads it by itself.

    @pytest.mark.allow_network(reason="why this one test may use the network")   # the reason is required
    netguard.expect_blocked()      # a test that proves the guard: passes only if the code under test tried
    fake_provider("http")          # a started local fake, stopped at the end of the test
    tmp_data_dir                   # autouse: a fresh folder per test, DB_PATH points into it

ini options (pyproject [tool.pytest.ini_options]):
    netguard_exempt   = ["pkg/tests/test_wire.py :: speaks a real socket to a local helper"]  # path from rootdir :: reason
    foundry_force_env = ["IMAGE_QA=off", "MEDIA_DIR={run_dir}/media"]                        # forced every run
"""

from __future__ import annotations

import shutil
import tempfile
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any

import pytest

from .fakes import make_fake
from .guard import NetworkGuard
from .sandbox import force_test_env, release_run

GUARD = NetworkGuard()
_EXEMPT_KEY = pytest.StashKey[dict[str, str]]()


def _split(lines: list[str], separator: str, what: str) -> dict[str, str]:
    parsed: dict[str, str] = {}
    for line in (entry.strip() for entry in lines):
        if not line:
            continue
        key, found, value = line.partition(separator)
        if what == "netguard_exempt" and (not found or not value.strip()):
            raise pytest.UsageError(f"netguard_exempt entry {line!r} needs a reason: '<path from rootdir> :: <reason>'")
        if what == "foundry_force_env" and (not found or not key.strip()):
            raise pytest.UsageError(f"foundry_force_env entry {line!r} must be NAME=value")
        parsed[key.strip()] = value.strip()
    return parsed


def pytest_addoption(parser: pytest.Parser) -> None:
    parser.addini("netguard_exempt", "test files exempt from the network guard, each as '<path from rootdir> :: <reason>'", type="linelist")
    parser.addini("foundry_force_env", "environment forced for every run, NAME=value ({run_dir} is the run folder)", type="linelist")


def pytest_configure(config: pytest.Config) -> None:
    config.addinivalue_line("markers", "allow_network(reason): this test may use the real network; the reason is required")
    config.stash[_EXEMPT_KEY] = _split(config.getini("netguard_exempt"), "::", "netguard_exempt")
    force_test_env(_split(config.getini("foundry_force_env"), "=", "foundry_force_env"))
    GUARD.install()


def pytest_collection_modifyitems(items: list[pytest.Item]) -> None:
    for item in items:
        marker = item.get_closest_marker("allow_network")
        if marker is not None and not str(marker.kwargs.get("reason", "")).strip():
            raise pytest.UsageError(f"allow_network needs a reason (reason='...'): {item.nodeid}")


def _exempt_path(config: pytest.Config, path: Any) -> bool:
    """An exemption names a file by its path from the rootdir, so two test files that share a name (several modules
    each with tests/test_client.py) are never exempted together."""
    if path is None:
        return False
    try:
        relative = Path(str(path)).resolve().relative_to(Path(str(config.rootpath)).resolve()).as_posix()
    except ValueError:
        return False
    return relative in config.stash[_EXEMPT_KEY]


def _exempt(item: pytest.Item) -> bool:
    if item.get_closest_marker("allow_network") is not None:
        return True
    return _exempt_path(item.config, item.path)


@pytest.hookimpl(wrapper=True)
def pytest_make_collect_report(collector: pytest.Collector) -> Iterator[Any]:
    """Collection is a phase too: a test module or conftest that reaches the network when it is imported (a client
    built at module level, a discovery call) is refused, and the collect report fails naming the collection phase."""
    if _exempt_path(collector.config, getattr(collector, "path", None)) and isinstance(collector, pytest.File):
        return (yield)
    mark = len(GUARD.violations)
    GUARD.current_test = f"{collector.nodeid or '.'} (collection)"
    GUARD.arm()
    try:
        report = yield
    finally:
        GUARD.disarm()
    if len(GUARD.violations) > mark:
        earlier = f"\n\n{report.longrepr}" if report.longrepr else ""
        report.outcome = "failed"
        report.longrepr = f"netguard: real network use in the collection phase of {collector.nodeid or '.'}\n{GUARD.report(mark)}{earlier}"
    return report


def _guarded_phase(item: pytest.Item, phase: str) -> Iterator[Any]:
    if _exempt(item):
        return (yield)
    mark = len(GUARD.violations)
    GUARD.current_test = f"{item.nodeid} ({phase})"
    GUARD.arm()
    try:
        result = yield
    finally:
        GUARD.disarm()
    if len(GUARD.violations) > mark:
        pytest.fail(GUARD.report(mark), pytrace=False)
    return result


@pytest.hookimpl(wrapper=True)
def pytest_runtest_setup(item: pytest.Item) -> Iterator[Any]:
    return (yield from _guarded_phase(item, "setup"))


@pytest.hookimpl(wrapper=True)
def pytest_runtest_call(item: pytest.Item) -> Iterator[Any]:
    return (yield from _guarded_phase(item, "call"))


@pytest.hookimpl(wrapper=True)
def pytest_runtest_teardown(item: pytest.Item, nextitem: pytest.Item | None) -> Iterator[Any]:
    return (yield from _guarded_phase(item, "teardown"))


def pytest_terminal_summary(terminalreporter: Any, config: pytest.Config) -> None:
    exempt = config.stash[_EXEMPT_KEY]
    if exempt:
        terminalreporter.section("netguard exemptions")
        for name, reason in sorted(exempt.items()):
            terminalreporter.line(f"  {name}: {reason}")
    if GUARD.violations:
        terminalreporter.section("netguard: real network use", red=True)
        for v in GUARD.violations:
            terminalreporter.line(f"  [{v['layer']}] {v['what']} {v['target']}  from {v['where']}  in {v['test']}")


def pytest_sessionfinish(session: pytest.Session) -> None:
    release_run()


@pytest.fixture(scope="session")
def netguard() -> NetworkGuard:
    """The guard, for tests that prove it. (conftest modules can be imported under more than one name, so a test
    gets the one instance through this fixture and not by importing.)"""
    return GUARD


@pytest.fixture(autouse=True)
def tmp_data_dir(monkeypatch: pytest.MonkeyPatch) -> Iterator[Path]:
    """A fresh folder for this test inside the run sandbox; DB_PATH points at a file in it until the test ends."""
    run = force_test_env()
    path = Path(tempfile.mkdtemp(prefix="t-", dir=run.path))
    monkeypatch.setenv("DB_PATH", str(path / "test.db"))
    try:
        yield path
    finally:
        shutil.rmtree(path, ignore_errors=True)


@pytest.fixture
def fake_provider() -> Iterator[Callable[..., Any]]:
    """fake_provider("name", **options) starts the registered fake of that name and returns it; all stop at test end."""
    started: list[Any] = []

    def start(name: str, **options: Any) -> Any:
        fake = make_fake(name, **options)
        fake.start()
        started.append(fake)
        return fake

    try:
        yield start
    finally:
        for fake in reversed(started):
            fake.stop()
