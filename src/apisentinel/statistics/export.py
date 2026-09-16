from __future__ import annotations

import csv
import io

from apisentinel.models.check_result import CheckResult
from apisentinel.models.incident import Incident


def check_results_to_csv(results: list[CheckResult]) -> str:
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        [
            "id",
            "monitor_id",
            "started_at",
            "completed_at",
            "duration_ms",
            "http_status_code",
            "success",
            "failure_category",
            "failure_message",
            "retry_count",
            "during_maintenance",
        ]
    )
    for result in results:
        writer.writerow(
            [
                result.id,
                result.monitor_id,
                result.started_at.isoformat(),
                result.completed_at.isoformat(),
                result.duration_ms,
                result.http_status_code,
                result.success,
                result.failure_category.value if result.failure_category else "",
                result.failure_message or "",
                result.retry_count,
                result.during_maintenance,
            ]
        )
    return buffer.getvalue()


def incidents_to_csv(incidents: list[Incident]) -> str:
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        [
            "id",
            "monitor_id",
            "severity",
            "status",
            "opened_at",
            "acknowledged_at",
            "resolved_at",
            "resolution_summary",
        ]
    )
    for incident in incidents:
        writer.writerow(
            [
                incident.id,
                incident.monitor_id,
                incident.severity.value,
                incident.status.value,
                incident.opened_at.isoformat(),
                incident.acknowledged_at.isoformat() if incident.acknowledged_at else "",
                incident.resolved_at.isoformat() if incident.resolved_at else "",
                incident.resolution_summary or "",
            ]
        )
    return buffer.getvalue()
