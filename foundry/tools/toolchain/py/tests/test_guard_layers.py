"""Each layer of the network guard blocks on its own, is attributed to its layer, and records only an address.
These tests run under the plugin itself: the guard is armed around every one of them."""

import asyncio
import http.client
import os
import socket
import urllib.error
import urllib.request

import pytest
from foundry_netguard import NetworkGuard, RealNetworkBlocked, is_local_host

PUBLIC_IP = "203.0.113.7"  # TEST-NET-3: reserved for documentation, never routed
PUBLIC_NAME = "blocked.invalid"  # the .invalid top-level domain never resolves


def inv(number, title):
    ident = f"INV-toolchain-root-{number}"
    return pytest.mark.parametrize("_inv", [pytest.param(ident, id=f"[{ident}] {title}")])


def one(attempts, layer):
    assert [a["layer"] for a in attempts][:1] == [layer], attempts
    return attempts[0]


def test_connect_to_a_public_address_is_refused_at_the_socket_layer(netguard):
    with netguard.expect_blocked() as attempts, socket.socket() as sock, pytest.raises(RealNetworkBlocked):
        sock.connect((PUBLIC_IP, 9))
    assert one(attempts, "socket")["target"] == f"{PUBLIC_IP}:9"


def test_connect_ex_sendto_and_sendmsg_are_refused_too(netguard):
    with netguard.expect_blocked() as attempts, socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
        with pytest.raises(RealNetworkBlocked):
            sock.connect_ex((PUBLIC_IP, 9))
        with pytest.raises(RealNetworkBlocked):
            sock.sendto(b"x", (PUBLIC_IP, 9))
        with pytest.raises(RealNetworkBlocked):
            sock.sendmsg([b"x"], [], 0, (PUBLIC_IP, 9))
    assert [a["what"] for a in attempts] == ["connect", "send datagram to", "send datagram to"]


def test_name_lookups_are_refused_at_the_dns_layer_but_an_address_needs_none(netguard):
    with netguard.expect_blocked() as attempts:
        for call in (
            lambda: socket.getaddrinfo(PUBLIC_NAME, 80),
            lambda: socket.gethostbyname(PUBLIC_NAME),
            lambda: socket.gethostbyname_ex(PUBLIC_NAME),
            lambda: socket.gethostbyaddr(PUBLIC_IP),
        ):
            with pytest.raises(RealNetworkBlocked):
                call()
        assert socket.getaddrinfo(PUBLIC_IP, 80)  # numbers need no lookup; the connect is where it is refused
    assert [a["layer"] for a in attempts] == ["dns"] * 4


def test_the_standard_library_client_is_caught_by_the_name_lookup(netguard):
    with netguard.expect_blocked() as attempts, pytest.raises(urllib.error.URLError) as caught:
        urllib.request.urlopen(f"http://{PUBLIC_NAME}/", timeout=1)
    assert isinstance(caught.value.reason, RealNetworkBlocked)
    one(attempts, "dns")


def test_asyncio_connections_are_refused_from_their_worker_threads(netguard):
    async def go():
        with pytest.raises(RealNetworkBlocked):
            await asyncio.open_connection(PUBLIC_IP, 80)
        with pytest.raises(RealNetworkBlocked):
            await asyncio.open_connection(PUBLIC_NAME, 80)

    with netguard.expect_blocked() as attempts:
        asyncio.run(go())
    assert [a["layer"] for a in attempts] == ["socket", "dns"]


def test_a_tunnel_through_a_proxy_names_the_real_host(netguard):
    with netguard.expect_blocked() as attempts, pytest.raises(RealNetworkBlocked):
        http.client.HTTPSConnection("127.0.0.1", 9).set_tunnel(PUBLIC_NAME, 443)
    assert one(attempts, "proxy")["target"] == f"{PUBLIC_NAME}:443"


def test_this_machine_is_allowed_loopback_names_and_unix_sockets_included(tmp_data_dir, netguard):
    with socket.socket() as server:
        server.bind(("127.0.0.1", 0))
        server.listen(1)
        with socket.create_connection(server.getsockname(), timeout=2):
            pass
        assert socket.getaddrinfo("localhost", server.getsockname()[1])
    path = str(tmp_data_dir / "s.sock")
    with socket.socket(socket.AF_UNIX) as unix_server:
        unix_server.bind(path)
        unix_server.listen(1)
        with socket.socket(socket.AF_UNIX) as client:
            client.connect(path)
    assert netguard.armed_depth > 0 and not netguard.violations


@pytest.mark.parametrize(
    ("host", "local"),
    [
        ("127.0.0.1", True), ("127.1.2.3", True), ("::1", True), ("[::1]", True), ("::ffff:127.0.0.1", True),
        ("localhost", True), ("LOCALHOST", True), ("a.localhost", False), ("0.0.0.0", True), ("", True),  # noqa: S104
        ("10.0.0.1", False), ("192.168.1.1", False), ("169.254.169.254", False), (PUBLIC_IP, False),
        ("localhost.example.com", False), ("evil-localhost", False), ("::ffff:10.0.0.1", False), (b"203.0.113.7", False),
    ],
)
def test_is_local_host_table(host, local):
    assert is_local_host(host) is local


def test_hosts_file_names_count_as_local_only_when_mapped_to_loopback(tmp_path):
    from foundry_netguard.guard import _hosts_file_loopback_names

    hosts = tmp_path / "hosts"
    hosts.write_text("127.0.0.1 box-one  # comment\n::1 box-six\n10.0.0.5 lan-box\n# 127.0.0.1 commented\n", encoding="utf-8")
    assert _hosts_file_loopback_names(str(hosts)) == frozenset({"box-one", "box-six"})
    assert _hosts_file_loopback_names(str(tmp_path / "missing")) == frozenset()


@inv(4, "proxy variables are removed while the guard is armed and put back when it is disarmed")
def test_proxy_variables_are_scrubbed_while_armed_and_restored_after(_inv, monkeypatch):
    class Bare(NetworkGuard):  # no patches: only the arming behaviour is under test
        def install(self):
            return None

    monkeypatch.setenv("HTTPS_PROXY", "http://127.0.0.1:9")
    monkeypatch.setenv("http_proxy", "http://127.0.0.1:9")
    monkeypatch.delenv("ALL_PROXY", raising=False)
    guard = Bare()
    with guard.armed():
        assert "HTTPS_PROXY" not in os.environ and "http_proxy" not in os.environ
        with guard.armed():  # nested arming keeps them out and restores nothing early
            assert "HTTPS_PROXY" not in os.environ
        assert "HTTPS_PROXY" not in os.environ
    assert os.environ["HTTPS_PROXY"] == "http://127.0.0.1:9" and os.environ["http_proxy"] == "http://127.0.0.1:9"
    with guard.armed():  # a proxy the code under test sets while armed is dropped, and the original comes back
        os.environ["HTTPS_PROXY"] = "http://127.0.0.2:8"
        os.environ["ALL_PROXY"] = "http://127.0.0.2:8"
    assert os.environ["HTTPS_PROXY"] == "http://127.0.0.1:9" and "ALL_PROXY" not in os.environ


def test_expect_blocked_passes_only_when_the_real_network_was_attempted(netguard):
    with pytest.raises(AssertionError, match="never tried the real network"), netguard.expect_blocked():
        pass
    with pytest.raises(KeyError), netguard.expect_blocked():  # an error inside is not masked by the assertion
        raise KeyError("inner")
    assert not netguard.violations


def test_expect_blocked_collects_instead_of_failing_the_test(netguard):
    before = len(netguard.violations)
    with netguard.expect_blocked() as attempts, pytest.raises(RealNetworkBlocked), socket.socket() as sock:
        sock.connect((PUBLIC_IP, 80))
    assert len(attempts) == 1 and len(netguard.violations) == before
