from __future__ import annotations

import statistics as stats_module
import uuid
from datetime import datetime

from apisentinel.common.enums import MonitorState
from apisentinel.models.check_result import CheckResult
from apisentinel.models.incident import Incident
from apisentinel.schemas.statistics import (
    AvailabilityPoint,
    LatencyPercentiles,
    MonitorStatisticsResponse,
)


def _percentile(sorted_values: list[float], fraction: float) -> float | None:
    if not sorted_values:
        return None
    index = min(len(sorted_values) - 1, int(round(fraction * (len(sorted_values) - 1))))
    return sorted_values[index]


class StatisticsCalculator:
    def calculate_monitor_statistics(
        self,
        monitor_id: uuid.UUID,
        current_state: MonitorState,
        range_start: datetime,
        range_end: datetime,
        results: list[CheckResult],
        incidents: list[Incident],
    ) -> MonitorStatisticsResponse:
        countable = [result for result in results if not result.during_maintenance]
        successful = [result for result in countable if result.success]
        failed = [result for result in countable if not result.success]

        uptime_percentage = 100.0 if not countable else (len(successful) / len(countable)) * 100.0

        durations = sorted(float(result.duration_ms) for result in countable)
        average = stats_module.fmean(durations) if durations else None

        failure_distribution: dict[str, int] = {}
        for result in failed:
            if result.failure_category is not None:
                key = result.failure_category.value
                failure_distribution[key] = failure_distribution.get(key, 0) + 1

        acknowledge_deltas: list[float] = []
        recovery_deltas: list[float] = []
        for incident in incidents:
            if incident.acknowledged_at is not None:
                acknowledge_deltas.append((incident.acknowledged_at - incident.opened_at).total_seconds())
            if incident.resolved_at is not None:
                recovery_deltas.append((incident.resolved_at - incident.opened_at).total_seconds())

        return MonitorStatisticsResponse(
            monitor_id=monitor_id,
            range_start=range_start,
            range_end=range_end,
            current_state=current_state,
            uptime_percentage=round(uptime_percentage, 4),
            average_response_time_ms=average,
            min_response_time_ms=durations[0] if durations else None,
            max_response_time_ms=durations[-1] if durations else None,
            percentiles=LatencyPercentiles(
                p50_ms=_percentile(durations, 0.50),
                p95_ms=_percentile(durations, 0.95),
                p99_ms=_percentile(durations, 0.99),
            ),
            successful_checks=len(successful),
            failed_checks=len(failed),
            incident_count=len(incidents),
            mean_time_to_acknowledge_seconds=(
                stats_module.fmean(acknowledge_deltas) if acknowledge_deltas else None
            ),
            mean_time_to_recovery_seconds=(
                stats_module.fmean(recovery_deltas) if recovery_deltas else None
            ),
            failure_category_distribution=failure_distribution,
        )

    def build_availability_timeline(self, results: list[CheckResult]) -> list[AvailabilityPoint]:
        timeline: list[AvailabilityPoint] = []
        for result in sorted(results, key=lambda item: item.started_at):
            state = MonitorState.UP if result.success else MonitorState.DOWN
            timeline.append(
                AvailabilityPoint(timestamp=result.started_at, state=state, success=result.success)
            )
        return timeline

    def incident_statistics(
        self, incidents: list[Incident]
    ) -> tuple[dict[str, int], float | None, float | None]:
        by_severity: dict[str, int] = {}
        acknowledge_deltas: list[float] = []
        recovery_deltas: list[float] = []
        for incident in incidents:
            by_severity[incident.severity.value] = by_severity.get(incident.severity.value, 0) + 1
            if incident.acknowledged_at is not None:
                acknowledge_deltas.append((incident.acknowledged_at - incident.opened_at).total_seconds())
            if incident.resolved_at is not None:
                recovery_deltas.append((incident.resolved_at - incident.opened_at).total_seconds())
        mtta = stats_module.fmean(acknowledge_deltas) if acknowledge_deltas else None
        mttr = stats_module.fmean(recovery_deltas) if recovery_deltas else None
        return by_severity, mtta, mttr
