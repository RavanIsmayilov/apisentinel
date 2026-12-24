"""The client is tested against a real server, because a mock would hide a wrong httpx call."""

import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

from apisentinel.common.enums import FailureCategory, HttpMethod
from apisentinel.config import Settings
from apisentinel.monitoring.http_client import CheckExecutionError, PinnedHttpClient
from apisentinel.security.ssrf_guard import SsrfGuard


class Handler(BaseHTTPRequestHandler):
    received = []

    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'{"status": "ok"}')

    def do_POST(self):
        self.received.append(self.rfile.read(int(self.headers["Content-Length"])))
        self.send_response(204)
        self.end_headers()

    def log_message(self, *args):
        pass


@pytest.fixture
def server():
    httpd = HTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{httpd.server_port}/"
    httpd.shutdown()
    httpd.server_close()


def client(*, allow_private):
    settings = Settings(
        _env_file=None,
        database_url="postgresql+asyncpg://unused",
        jwt_secret_key="x" * 32,
        encryption_key="unused",
        ssrf_allow_private_networks=allow_private,
    )
    return PinnedHttpClient(settings, SsrfGuard(settings))


async def check(http, url):
    return await http.perform_check(
        url=url,
        method=HttpMethod.GET,
        headers={},
        body=None,
        timeout_seconds=2,
        follow_redirects=False,
        max_response_bytes=1000,
    )


async def test_check_reads_the_response(server):
    outcome = await check(client(allow_private=True), server)
    assert (outcome.status_code, outcome.body_json) == (200, {"status": "ok"})


async def test_webhook_is_delivered(server):
    status = await client(allow_private=True).deliver_webhook(
        url=server, headers={}, body=b"event", timeout_seconds=2
    )
    assert status == 204
    assert Handler.received == [b"event"]


async def test_private_addresses_are_blocked_by_default():
    with pytest.raises(CheckExecutionError, match="not publicly routable"):
        await check(client(allow_private=False), "http://127.0.0.1:8080/")


async def test_refused_connection_is_a_connection_failure():
    with pytest.raises(CheckExecutionError) as error:
        await check(client(allow_private=True), "http://127.0.0.1:1/")
    assert error.value.category is FailureCategory.CONNECTION_FAILURE
