from __future__ import annotations

import uuid

from sqlalchemy import select

from apisentinel.models.notification import NotificationChannel, NotificationDelivery
from apisentinel.repositories.base import BaseRepository


class NotificationChannelRepository(BaseRepository[NotificationChannel]):
    model = NotificationChannel

    async def get_in_workspace(
        self, workspace_id: uuid.UUID, channel_id: uuid.UUID
    ) -> NotificationChannel | None:
        stmt = select(NotificationChannel).where(
            NotificationChannel.id == channel_id, NotificationChannel.workspace_id == workspace_id
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def list_in_workspace(
        self, workspace_id: uuid.UUID, offset: int, limit: int
    ) -> tuple[list[NotificationChannel], int]:
        filters = [NotificationChannel.workspace_id == workspace_id]
        total = await self.count(*filters)
        stmt = (
            select(NotificationChannel)
            .where(*filters)
            .order_by(NotificationChannel.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all()), total

    async def get_by_ids(self, channel_ids: list[uuid.UUID]) -> list[NotificationChannel]:
        if not channel_ids:
            return []
        stmt = select(NotificationChannel).where(NotificationChannel.id.in_(channel_ids))
        result = await self.session.execute(stmt)
        return list(result.scalars().all())


class NotificationDeliveryRepository(BaseRepository[NotificationDelivery]):
    model = NotificationDelivery

    async def list_for_channel(
        self, channel_id: uuid.UUID, offset: int, limit: int
    ) -> tuple[list[NotificationDelivery], int]:
        filters = [NotificationDelivery.channel_id == channel_id]
        total = await self.count(*filters)
        stmt = (
            select(NotificationDelivery)
            .where(*filters)
            .order_by(NotificationDelivery.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all()), total

    async def get_by_idempotency_key(self, key: str) -> NotificationDelivery | None:
        stmt = select(NotificationDelivery).where(NotificationDelivery.idempotency_key == key)
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()
