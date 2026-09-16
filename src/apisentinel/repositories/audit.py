from __future__ import annotations

import uuid

from sqlalchemy import select

from apisentinel.models.audit import AuditLog
from apisentinel.repositories.base import BaseRepository


class AuditLogRepository(BaseRepository[AuditLog]):
    model = AuditLog

    async def list_in_workspace(
        self, workspace_id: uuid.UUID, offset: int, limit: int
    ) -> tuple[list[AuditLog], int]:
        filters = [AuditLog.workspace_id == workspace_id]
        total = await self.count(*filters)
        stmt = (
            select(AuditLog)
            .where(*filters)
            .order_by(AuditLog.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all()), total
