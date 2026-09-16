from __future__ import annotations

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from apisentinel.common.enums import IncidentEventType, IncidentSeverity, IncidentStatus
from apisentinel.common.errors import ConflictError, NotFoundError
from apisentinel.common.time import utcnow
from apisentinel.models.incident import Incident, IncidentEvent
from apisentinel.repositories.incident import IncidentEventRepository, IncidentRepository


class IncidentManager:
    def __init__(self, session: AsyncSession) -> None:
        self._incidents = IncidentRepository(session)
        self._events = IncidentEventRepository(session)

    async def open_incident(
        self,
        workspace_id: uuid.UUID,
        monitor_id: uuid.UUID,
        severity: IncidentSeverity = IncidentSeverity.MAJOR,
    ) -> Incident:
        existing = await self._incidents.get_active_for_monitor(monitor_id)
        if existing is not None:
            return existing

        latest = await self._incidents.get_latest_for_monitor(monitor_id)
        if latest is not None and latest.status == IncidentStatus.RESOLVED and self._was_manually_resolved(latest):
            return await self.reopen(latest)

        incident = Incident(
            workspace_id=workspace_id,
            monitor_id=monitor_id,
            severity=severity,
            status=IncidentStatus.OPEN,
            opened_at=utcnow(),
            events=[],
        )
        incident = await self._incidents.add(incident)
        await self._add_event(incident, IncidentEventType.OPENED, "monitor confirmed down")
        return incident

    async def record_recovery(self, incident: Incident) -> Incident:
        incident.status = IncidentStatus.RESOLVED
        incident.resolved_at = utcnow()
        incident.resolution_summary = incident.resolution_summary or "automatically resolved after confirmed recovery"
        await self._add_event(incident, IncidentEventType.RECOVERY_DETECTED, "monitor recovery confirmed")
        await self._add_event(incident, IncidentEventType.RESOLVED, "incident automatically resolved")
        return incident

    async def acknowledge(self, incident: Incident, user_id: uuid.UUID, note: str | None) -> Incident:
        if incident.status == IncidentStatus.RESOLVED:
            raise ConflictError("cannot acknowledge a resolved incident")
        incident.status = IncidentStatus.ACKNOWLEDGED
        incident.acknowledged_at = utcnow()
        incident.acknowledged_by_id = user_id
        await self._add_event(incident, IncidentEventType.ACKNOWLEDGED, note)
        return incident

    async def resolve_manually(self, incident: Incident, resolution_summary: str) -> Incident:
        incident.status = IncidentStatus.RESOLVED
        incident.resolved_at = utcnow()
        incident.resolution_summary = resolution_summary
        await self._add_event(incident, IncidentEventType.RESOLVED, resolution_summary)
        return incident

    async def reopen(self, incident: Incident) -> Incident:
        incident.status = IncidentStatus.OPEN
        incident.resolved_at = None
        await self._add_event(incident, IncidentEventType.REOPENED, "failure detected after manual resolution")
        return incident

    async def get_in_workspace(self, workspace_id: uuid.UUID, incident_id: uuid.UUID) -> Incident:
        incident = await self._incidents.get_in_workspace(workspace_id, incident_id)
        if incident is None:
            raise NotFoundError("incident not found")
        return incident

    def _was_manually_resolved(self, incident: Incident) -> bool:
        return not any(event.event_type == IncidentEventType.RECOVERY_DETECTED for event in incident.events)

    async def _add_event(
        self, incident: Incident, event_type: IncidentEventType, message: str | None
    ) -> IncidentEvent:
        event = IncidentEvent(incident_id=incident.id, event_type=event_type, message=message)
        event = await self._events.add(event)
        incident.events.append(event)
        return event

    async def record_notification_attempt(self, incident: Incident, message: str) -> None:
        await self._add_event(incident, IncidentEventType.NOTIFICATION_ATTEMPTED, message)
