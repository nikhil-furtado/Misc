"""The HTTP library layer: the destination host is checked before anything is sent, so an explicit proxy on this
machine cannot hide the real host. Libraries that are not installed are skipped with that reason."""

import socket

import pytest
from foundry_netguard import RealNetworkBlocked

PUBLIC_NAME = "blocked.invalid"


def inv(number, title):
    ident = f"INV-toolchain-root-{number}"
    return pytest.mark.parametrize("_inv", [pytest.param(ident, id=f"[{ident}] {title}")])


class Listener:
    """A fake proxy on this machine; accepted() says whether anything connected to it."""

    def __init__(self):
        self.sock = socket.socket()
        self.sock.bind(("127.0.0.1", 0))
        self.sock.listen(5)
        self.sock.settimeout(0.3)
        self.port = self.sock.getsockname()[1]

    def accepted(self):
        try:
            self.sock.accept()[0].close()
        except TimeoutError:
            return False
        return True

    def close(self):
        self.sock.close()


@pytest.fixture
def proxy():
    listener = Listener()
    yield listener
    listener.close()


@inv(3, "requests with an explicit proxy on this machine is refused for the real host before the proxy is contacted")
def test_requests_names_the_real_host_even_through_a_loopback_proxy(_inv, netguard, proxy):
    requests = pytest.importorskip("requests")
    secret_like = "s3cr" + "et-value"
    url = f"http://{PUBLIC_NAME}/path/{secret_like}?token={secret_like}"
    with netguard.expect_blocked() as attempts, pytest.raises(requests.exceptions.RequestException):
        requests.get(url, proxies={"http": f"http://127.0.0.1:{proxy.port}"}, timeout=1)
    assert [a["layer"] for a in attempts] == ["requests"]
    assert attempts[0]["target"] == PUBLIC_NAME
    assert not proxy.accepted(), "the guard must refuse before the loopback proxy is contacted"


@inv(5, "a refusal records the host and the layer, never a path, query string or credential")
def test_the_record_holds_no_url_path_query_or_credentials(_inv, netguard):
    requests = pytest.importorskip("requests")
    secret_like = "s3cr" + "et-value"
    url = f"http://user:{secret_like}@{PUBLIC_NAME}:8443/private/{secret_like}?token={secret_like}"
    with netguard.expect_blocked() as attempts, pytest.raises(RealNetworkBlocked):
        requests.get(url, timeout=1)
    shown = repr(attempts) + netguard.report(0) if netguard.violations else repr(attempts)
    assert secret_like not in shown and "private" not in shown and "token" not in shown
    assert attempts[0]["target"] == PUBLIC_NAME


def test_the_refusal_is_also_a_requests_error_so_ordinary_handlers_see_a_failure(netguard):
    requests = pytest.importorskip("requests")
    with netguard.expect_blocked(), pytest.raises(requests.exceptions.ConnectionError) as caught:
        requests.get(f"http://{PUBLIC_NAME}/", timeout=1)
    assert isinstance(caught.value, RealNetworkBlocked)


def test_urllib3_pool_manager_pool_and_proxy_manager_are_refused(netguard, proxy):
    urllib3 = pytest.importorskip("urllib3")
    with netguard.expect_blocked() as attempts:
        with pytest.raises(RealNetworkBlocked):
            urllib3.PoolManager().request("GET", f"http://{PUBLIC_NAME}/")
        with pytest.raises(RealNetworkBlocked):
            urllib3.HTTPConnectionPool(PUBLIC_NAME).urlopen("GET", "/")
        with pytest.raises(RealNetworkBlocked):
            urllib3.ProxyManager(f"http://127.0.0.1:{proxy.port}").request("GET", f"http://{PUBLIC_NAME}/")
    assert [a["layer"] for a in attempts] == ["urllib3"] * 3
    assert not proxy.accepted()


def test_httpx_clients_are_refused_for_the_real_host_through_a_loopback_proxy(netguard, proxy):
    httpx = pytest.importorskip("httpx")
    with netguard.expect_blocked() as attempts:
        with pytest.raises(httpx.ConnectError):
            httpx.get(f"http://{PUBLIC_NAME}/", timeout=1)
        with pytest.raises(httpx.ConnectError):
            httpx.Client(proxy=f"http://127.0.0.1:{proxy.port}").get(f"http://{PUBLIC_NAME}/")
    assert {a["layer"] for a in attempts} == {"httpx"}
    assert not proxy.accepted()


def test_httpx_async_clients_are_refused(netguard):
    httpx = pytest.importorskip("httpx")
    import asyncio

    async def go():
        async with httpx.AsyncClient() as client:
            with pytest.raises(httpx.ConnectError):
                await client.get(f"http://{PUBLIC_NAME}/")

    with netguard.expect_blocked() as attempts:
        asyncio.run(go())
    assert [a["layer"] for a in attempts] == ["httpx"]
