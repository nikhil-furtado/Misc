"""Fakes registered by name and the generic HTTP fake server."""

import json
import socket
import time
import urllib.error
import urllib.request

import pytest
from foundry_netguard import FakeHttpServer, register_fake, registered_fakes
from foundry_netguard import fakes as fakes_module

KEY = "fixture-" + "key-value"


def inv(number, title):
    ident = f"INV-toolchain-root-{number}"
    return pytest.mark.parametrize("_inv", [pytest.param(ident, id=f"[{ident}] {title}")])


def call(url, method="GET", data=None, key=None, timeout=3):
    request = urllib.request.Request(url, method=method, data=data)  # noqa: S310
    if key:
        request.add_header("Authorization", key)
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:  # noqa: S310
            return response.status, json.load(response)
    except urllib.error.HTTPError as error:
        return error.code, json.loads(error.read() or b"null")


@inv(8, "a fake server binds a loopback address only, never an address the network can reach")
def test_a_fake_refuses_any_address_that_is_not_loopback(_inv):
    for host in ("0.0.0.0", "192.0.2.1", "10.1.2.3", "example.test", "", "::"):  # noqa: S104
        with pytest.raises(ValueError, match="loopback"):
            FakeHttpServer(host=host)
    with FakeHttpServer(host="localhost") as fake:
        assert fake.url.startswith("http://localhost:") and fake.port > 0


def test_routes_dynamic_handlers_and_the_request_log(fake_provider):
    fake = fake_provider("http")
    fake.route("GET", "/items", body=[{"id": 1}])

    @fake.handler("POST", "/items")
    def create(request):
        return 201, {"echo": request.json(), "query": request.query}

    assert call(fake.url + "/items") == (200, [{"id": 1}])
    status, body = call(fake.url + "/items?page=2", "POST", json.dumps({"n": 1}).encode())
    assert (status, body) == (201, {"echo": {"n": 1}, "query": {"page": ["2"]}})
    assert call(fake.url + "/missing")[0] == 404
    assert [r.method + " " + r.path for r in fake.requests] == ["GET /items", "POST /items", "GET /missing"]
    assert len(fake.requests_to("GET", "/items")) == 1


def test_the_api_key_is_checked_and_never_kept_in_the_log(fake_provider):
    fake = fake_provider("http", api_key=KEY)
    fake.route("GET", "/me", body={"ok": True})
    assert call(fake.url + "/me")[0] == 401
    assert call(fake.url + "/me", key="wrong-" + "key")[0] == 401
    assert call(fake.url + "/me", key=KEY) == (200, {"ok": True})
    assert [r.authorized for r in fake.requests] == [False, False, True]
    assert KEY not in repr(fake.requests) and "authorization" not in repr([r.headers for r in fake.requests])


def test_scripted_failures_apply_once_in_order_then_the_route_answers(fake_provider):
    fake = fake_provider("http")
    fake.route("GET", "/x", body={"ok": True})
    fake.fail_next(503, {"error": "busy"}, times=2)
    assert [call(fake.url + "/x")[0] for _ in range(3)] == [503, 503, 200]
    fake.drop_next()
    with pytest.raises((urllib.error.URLError, ConnectionError, OSError)):
        call(fake.url + "/x")
    fake.delay_next(0.3)
    began = time.monotonic()
    assert call(fake.url + "/x")[0] == 200 and time.monotonic() - began >= 0.25


def test_a_provider_fake_is_registered_by_name_and_started_and_stopped_by_the_fixture(fake_provider, monkeypatch):
    monkeypatch.setattr(fakes_module, "_REGISTRY", dict(fakes_module._REGISTRY))

    class Acme(FakeHttpServer):
        pass

    register_fake("acme", Acme)
    assert "acme" in registered_fakes()
    fake = fake_provider("acme", api_key=KEY)
    assert isinstance(fake, Acme)
    port = fake.port
    fake.stop()
    with pytest.raises(OSError), socket.create_connection(("127.0.0.1", port), timeout=1):
        pass
    # the fixture stops it again at teardown: a second stop must not raise


def test_an_unknown_fake_names_the_registered_ones_and_a_bad_registration_is_refused(fake_provider, monkeypatch):
    monkeypatch.setattr(fakes_module, "_REGISTRY", dict(fakes_module._REGISTRY))
    with pytest.raises(LookupError, match="registered: http"):
        fake_provider("nope")
    with pytest.raises(ValueError, match="already registered"):
        register_fake("http", FakeHttpServer)
    for bad in ("Upper", "1abc", "has space", "", "a/b"):
        with pytest.raises(ValueError, match="must match"):
            register_fake(bad, FakeHttpServer)


def test_a_fake_uses_a_free_port_each_time_never_a_fixed_one():
    with FakeHttpServer() as first, FakeHttpServer() as second:
        assert first.port != second.port and 0 < first.port < 65536
