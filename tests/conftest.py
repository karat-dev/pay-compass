import pytest


@pytest.fixture(autouse=True)
def _reset_miniapp_write_rate_limits():
    from api.miniapp_http import reset_write_rate_limits

    reset_write_rate_limits()
    yield
    reset_write_rate_limits()
