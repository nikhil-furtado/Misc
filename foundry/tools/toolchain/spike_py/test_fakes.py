"""Spike: provider fakes run on this machine, so the network guard stays armed while a test uses them."""

import json
import urllib.request


def test_the_generic_fake_serves_a_route_and_records_the_request(fake_provider, netguard):
    fake = fake_provider("http", api_key="fixture-" + "key")
    fake.route("GET", "/ping", body={"ok": True})
    request = urllib.request.Request(fake.url + "/ping", headers={"Authorization": "fixture-" + "key"})
    with urllib.request.urlopen(request, timeout=5) as response:
        assert json.load(response) == {"ok": True}
    assert netguard.armed_depth > 0
    assert [r.path for r in fake.requests] == ["/ping"]
