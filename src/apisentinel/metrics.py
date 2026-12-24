"""Prometheus metrics, served on their own port so that they are never public."""

from __future__ import annotations

import time

from prometheus_client import Counter, Gauge, Histogram
from starlette.types import ASGIApp, Message, Receive, Scope, Send

HTTP_REQUESTS = Counter(
    "apisentinel_http_requests_total", "API requests", ["method", "route", "status"]
)
HTTP_DURATION = Histogram(
    "apisentinel_http_request_duration_seconds", "API request duration", ["method", "route"]
)
CHECKS = Counter("apisentinel_checks_total", "Finished monitor checks", ["monitor", "result"])
CHECK_DURATION = Histogram(
    "apisentinel_check_duration_seconds",
    "Response time of the monitored endpoint",
    ["monitor"],
    buckets=(0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 30),
)
MONITOR_UP = Gauge("apisentinel_monitor_up", "0 when the monitor is confirmed down", ["monitor"])
LAST_CHECK = Gauge("apisentinel_last_check_timestamp_seconds", "Time of the last finished check")
SCHEDULER_ACTIVE = Gauge("apisentinel_scheduler_active", "1 in the process that runs the checks")
NOTIFICATIONS = Counter(
    "apisentinel_notifications_total", "Webhook deliveries after all retries", ["status"]
)


class MetricsMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self._app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self._app(scope, receive, send)
            return

        started = time.monotonic()
        status = 500

        async def send_wrapper(message: Message) -> None:
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
            await send(message)

        try:
            await self._app(scope, receive, send_wrapper)
        finally:
            # The route template keeps IDs out of the labels.
            route = getattr(scope.get("route"), "path", "unmatched")
            HTTP_REQUESTS.labels(scope["method"], route, status).inc()
            HTTP_DURATION.labels(scope["method"], route).observe(time.monotonic() - started)


def forget_monitor(name: str) -> None:
    """Drop the state of a deleted or paused monitor, so that its alert does not stay on."""
    try:
        MONITOR_UP.remove(name)
    except KeyError:
        pass
