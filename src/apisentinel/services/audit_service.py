from __future__ import annotations

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from apisentinel.common.time import utcnow
from apisentinel.models.audit import AuditLog
from apisentinel.repositories.audit import AuditLogRepository


class AuditService:
    def __init__(self, session: AsyncSession) -> None:
        self._repository = AuditLogRepository(session)

    async def record(
        self,
        *,
        actor_id: uuid.UUID | None,
        workspace_id: uuid.UUID | None,
        action: str,
        entity_type: str,
        entity_id: str | None,
        request_id: str | None,
        metadata: dict | None = None,
    ) -> AuditLog:
        entry = AuditLog(
            actor_id=actor_id,
            workspace_id=workspace_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            created_at=utcnow(),
            request_id=request_id,
            metadata_json=metadata or {},
        )
        return await self._repository.add(entry)
