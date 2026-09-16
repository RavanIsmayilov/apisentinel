from __future__ import annotations

import enum


class WorkspaceRole(str, enum.Enum):
    OWNER = "owner"
    ADMIN = "admin"
    EDITOR = "editor"
    VIEWER = "viewer"


class HttpMethod(str, enum.Enum):
    GET = "GET"
    HEAD = "HEAD"
    POST = "POST"


class MonitorState(str, enum.Enum):
    UNKNOWN = "unknown"
    UP = "up"
    DEGRADED = "degraded"
    DOWN = "down"
    PAUSED = "paused"
    MAINTENANCE = "maintenance"


class FailureCategory(str, enum.Enum):
    DNS_FAILURE = "dns_failure"
    CONNECTION_FAILURE = "connection_failure"
    TLS_FAILURE = "tls_failure"
    TIMEOUT = "timeout"
    UNEXPECTED_STATUS = "unexpected_status"
    RESPONSE_TOO_SLOW = "response_too_slow"
    CONTENT_ASSERTION_FAILURE = "content_assertion_failure"
    INVALID_RESPONSE = "invalid_response"
    INTERNAL_CHECK_FAILURE = "internal_check_failure"


class IncidentSeverity(str, enum.Enum):
    MINOR = "minor"
    MAJOR = "major"
    CRITICAL = "critical"


class IncidentStatus(str, enum.Enum):
    OPEN = "open"
    ACKNOWLEDGED = "acknowledged"
    RESOLVED = "resolved"


class IncidentEventType(str, enum.Enum):
    OPENED = "opened"
    STATE_CHANGED = "state_changed"
    ACKNOWLEDGED = "acknowledged"
    RECOVERY_DETECTED = "recovery_detected"
    RESOLVED = "resolved"
    NOTIFICATION_ATTEMPTED = "notification_attempted"
    REOPENED = "reopened"


class NotificationEvent(str, enum.Enum):
    MONITOR_DOWN = "monitor_down"
    MONITOR_DEGRADED = "monitor_degraded"
    MONITOR_RECOVERED = "monitor_recovered"
    INCIDENT_ACKNOWLEDGED = "incident_acknowledged"
    INCIDENT_RESOLVED = "incident_resolved"


class NotificationDeliveryStatus(str, enum.Enum):
    PENDING = "pending"
    SUCCEEDED = "succeeded"
    FAILED = "failed"
    EXHAUSTED = "exhausted"


class MaintenanceRecurrence(str, enum.Enum):
    ONE_TIME = "one_time"
    WEEKLY = "weekly"
