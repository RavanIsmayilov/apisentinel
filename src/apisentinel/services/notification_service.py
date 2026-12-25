from __future__ import annotations

import hashlib
import uuid
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from apisentinel.common.enums import (
    IncidentEventType,
    NotificationDeliveryStatus,
    NotificationEvent,
)
from apisentinel.common.errors import NotFoundError
from apisentinel.common.time import utcnow
from apisentinel.config import Settings
from apisentinel.models.incident import Incident
from apisentinel.models.monitor import Monitor
from apisentinel.models.notification import NotificationChannel, NotificationDelivery
from apisentinel.monitoring.http_client import PinnedHttpClient
from apisentinel.notifications.dispatcher import WebhookDispatcher, build_payload
from apisentinel.repositories.monitor import MonitorNotificationChannelRepository
from apisentinel.repositories.notification import (
    NotificationChannelRepository,
    NotificationDeliveryRepository,
)
from apisentinel.security.encryption import EncryptionService, mask_secret


def build_idempotency_key(
    channel_id: uuid.UUID,
    event: NotificationEvent,
    monitor_id: uuid.UUID,
    incident: Incident | None,
) -> str:
    if incident is None:
        occurrence = utcnow().isoformat()
    else:
        reopened = sum(item.event_type == IncidentEventType.REOPENED for item in incident.events)
        occurrence = f"{incident.id}:{reopened}" if reopened else str(incident.id)
    source = f"{channel_id}:{event.value}:{monitor_id}:{occurrence}"
    return hashlib.sha256(source.encode()).hexdigest()


class NotificationService:
    def __init__(
        self,
        session: AsyncSession,
        settings: Settings,
        encryption: EncryptionService,
        http_client: PinnedHttpClient,
    ) -> None:
        self._session = session
        self._settings = settings
        self._encryption = encryption
        self._channels = NotificationChannelRepository(session)
        self._deliveries = NotificationDeliveryRepository(session)
        self._monitor_channels = MonitorNotificationChannelRepository(session)
        self._dispatcher = WebhookDispatcher(settings, http_client)

    def mask_channel(self, channel: NotificationChannel) -> str:
        return mask_secret(self._encryption.decrypt(channel.secret_encrypted))

    async def create_channel(self, workspace_id: uuid.UUID, name: str, webhook_url: str, secret: str, enabled: bool) -> NotificationChannel:
        channel = NotificationChannel(
            workspace_id=workspace_id,
            name=name,
            webhook_url=webhook_url,
            secret_encrypted=self._encryption.encrypt(secret),
            enabled=enabled,
        )
        return await self._channels.add(channel)

    async def get_in_workspace(self, workspace_id: uuid.UUID, channel_id: uuid.UUID) -> NotificationChannel:
        channel = await self._channels.get_in_workspace(workspace_id, channel_id)
        if channel is None:
            raise NotFoundError("notification channel not found")
        return channel

    async def list_in_workspace(
        self, workspace_id: uuid.UUID, offset: int, limit: int
    ) -> tuple[list[NotificationChannel], int]:
        return await self._channels.list_in_workspace(workspace_id, offset, limit)

    async def update_channel(
        self,
        channel: NotificationChannel,
        name: str | None,
        webhook_url: str | None,
        secret: str | None,
        enabled: bool | None,
    ) -> NotificationChannel:
        if name is not None:
            channel.name = name
        if webhook_url is not None:
            channel.webhook_url = webhook_url
        if secret is not None:
            channel.secret_encrypted = self._encryption.encrypt(secret)
        if enabled is not None:
            channel.enabled = enabled
        return channel

    async def delete_channel(self, channel: NotificationChannel) -> None:
        await self._channels.delete(channel)

    async def list_deliveries(
        self, channel_id: uuid.UUID, offset: int, limit: int
    ) -> tuple[list[NotificationDelivery], int]:
        return await self._deliveries.list_for_channel(channel_id, offset, limit)

    async def notify_monitor_channels(
        self,
        monitor: Monitor,
        event: NotificationEvent,
        incident: Incident | None,
    ) -> None:
        channel_ids = [link.notification_channel_id for link in monitor.notification_channels]
        if not channel_ids:
            return
        channels = await self._channels.get_by_ids(channel_ids)
        for channel in channels:
            if not channel.enabled:
                continue
            await self._notify_channel(channel, monitor, event, incident)

    async def _notify_channel(
        self,
        channel: NotificationChannel,
        monitor: Monitor,
        event: NotificationEvent,
        incident: Incident | None,
    ) -> None:
        idempotency_key = build_idempotency_key(channel.id, event, monitor.id, incident)
        existing = await self._deliveries.get_by_idempotency_key(idempotency_key)
        if existing is not None:
            return

        monitor_summary = {
            "id": str(monitor.id),
            "name": monitor.name,
            "target_url": monitor.target_url,
            "state": monitor.current_state.value,
        }
        incident_summary: dict[str, Any] | None = None
        if incident is not None:
            incident_summary = {
                "id": str(incident.id),
                "severity": incident.severity.value,
                "status": incident.status.value,
                "opened_at": incident.opened_at.isoformat(),
            }

        payload = build_payload(
            event=event,
            event_id=uuid.uuid4(),
            workspace_id=channel.workspace_id,
            monitor_summary=monitor_summary,
            incident_summary=incident_summary,
            occurred_at=utcnow(),
        )

        delivery = NotificationDelivery(
            channel_id=channel.id,
            event_type=event,
            idempotency_key=idempotency_key,
            status=NotificationDeliveryStatus.PENDING,
        )
        delivery = await self._deliveries.add(delivery)

        secret = self._encryption.decrypt(channel.secret_encrypted)
        await self._dispatcher.dispatch(channel, secret, delivery, payload)
