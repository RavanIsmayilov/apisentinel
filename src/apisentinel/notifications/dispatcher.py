from __future__ import annotations

import asyncio
import json
import uuid
from datetime import datetime
from typing import Any

import structlog

from apisentinel.common.enums import NotificationDeliveryStatus, NotificationEvent
from apisentinel.common.time import utcnow
from apisentinel.config import Settings
from apisentinel.metrics import NOTIFICATIONS
from apisentinel.models.notification import NotificationChannel, NotificationDelivery
from apisentinel.monitoring.http_client import CheckExecutionError, PinnedHttpClient
from apisentinel.notifications.signing import sign_payload

logger = structlog.get_logger(__name__)


def build_payload(
    *,
    event: NotificationEvent,
    event_id: uuid.UUID,
    workspace_id: uuid.UUID,
    monitor_summary: dict[str, Any],
    incident_summary: dict[str, Any] | None,
    occurred_at: datetime,
) -> dict[str, Any]:
    return {
        "event_id": str(event_id),
        "event_type": event.value,
        "occurred_at": occurred_at.isoformat(),
        "workspace_id": str(workspace_id),
        "monitor": monitor_summary,
        "incident": incident_summary,
    }


class WebhookDispatcher:
    def __init__(self, settings: Settings, http_client: PinnedHttpClient) -> None:
        self._settings = settings
        self._http_client = http_client

    async def dispatch(
        self,
        channel: NotificationChannel,
        secret: str,
        delivery: NotificationDelivery,
        payload: dict[str, Any],
    ) -> NotificationDelivery:
        payload_bytes = json.dumps(payload, sort_keys=True).encode()
        signature = sign_payload(secret, payload_bytes)
        headers = {
            "Content-Type": "application/json",
            "X-APISentinel-Signature": signature,
            "X-APISentinel-Event": delivery.event_type.value,
            "X-APISentinel-Idempotency-Key": delivery.idempotency_key,
        }

        backoff = self._settings.notification_initial_backoff_seconds
        for attempt in range(1, self._settings.notification_max_attempts + 1):
            delivery.attempt_count = attempt
            delivery.last_attempted_at = utcnow()
            try:
                status_code = await self._http_client.deliver_webhook(
                    url=channel.webhook_url,
                    headers=headers,
                    body=payload_bytes,
                    timeout_seconds=self._settings.notification_timeout_seconds,
                )
                delivery.last_response_status = status_code
                if 200 <= status_code < 300:
                    delivery.status = NotificationDeliveryStatus.SUCCEEDED
                    NOTIFICATIONS.labels("succeeded").inc()
                    return delivery
                delivery.last_error = f"webhook responded with status {status_code}"
            except CheckExecutionError as exc:
                delivery.last_error = exc.message
            except Exception as exc:  # noqa: BLE001
                delivery.last_error = str(exc)
                logger.warning("webhook_delivery_error", channel_id=str(channel.id), attempt=attempt)

            if attempt < self._settings.notification_max_attempts:
                await asyncio.sleep(backoff)
                backoff *= 2
            else:
                delivery.status = NotificationDeliveryStatus.EXHAUSTED

        if delivery.status != NotificationDeliveryStatus.SUCCEEDED:
            delivery.status = NotificationDeliveryStatus.EXHAUSTED
            NOTIFICATIONS.labels("exhausted").inc()
        return delivery
