"""foundry_netguard: a pytest plugin that makes real network use a failing test, plus a per-run sandbox and fakes."""

from .fakes import FakeHttpServer, RecordedRequest, register_fake, registered_fakes
from .guard import NetworkGuard, RealNetworkBlocked, is_local_host
from .sandbox import RunSandbox, force_test_env

__all__ = [
    "FakeHttpServer",
    "NetworkGuard",
    "RealNetworkBlocked",
    "RecordedRequest",
    "RunSandbox",
    "force_test_env",
    "is_local_host",
    "register_fake",
    "registered_fakes",
]
