import uuid

from apisentinel.common.enums import IncidentEventType, NotificationEvent
from apisentinel.models.incident import Incident, IncidentEvent
from apisentinel.services.notification_service import build_idempotency_key

CHANNEL_ID = uuid.uuid4()
MONITOR_ID = uuid.uuid4()


def key(incident):
    return build_idempotency_key(CHANNEL_ID, NotificationEvent.MONITOR_DOWN, MONITOR_ID, incident)


def test_same_outage_is_announced_once():
    incident = Incident(id=uuid.uuid4(), events=[])
    assert key(incident) == key(incident)


def test_reopened_incident_is_announced_again():
    incident = Incident(id=uuid.uuid4(), events=[])
    before = key(incident)
    incident.events.append(IncidentEvent(event_type=IncidentEventType.REOPENED))
    assert key(incident) != before
