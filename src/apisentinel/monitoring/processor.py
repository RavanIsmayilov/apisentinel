from __future__ import annotations

import asyncio
import uuid

import structlog

from apisentinel.common.enums import HttpMethod, MonitorState, NotificationEvent
from apisentinel.common.time import utcnow
from apisentinel.config import Settings
from apisentinel.database.session import Database
from apisentinel.domain.maintenance_evaluator import MaintenanceEvaluator
from apisentinel.domain.state_machine import MonitorStateInput, MonitorStateMachine
from apisentinel.incidents.manager import IncidentManager
from apisentinel.metrics import CHECK_DURATION, CHECKS, LAST_CHECK, MONITOR_UP
from apisentinel.models.check_result import CheckResult
from apisentinel.models.monitor import Monitor
from apisentinel.monitoring.executor import CheckExecutor, CheckSpec
from apisentinel.monitoring.http_client import PinnedHttpClient
from apisentinel.repositories.check_result import CheckResultRepository
from apisentinel.repositories.incident import IncidentRepository
from apisentinel.repositories.maintenance import MaintenanceWindowRepository
from apisentinel.repositories.monitor import MonitorRepository
from apisentinel.security.encryption import EncryptionService
from apisentinel.services.notification_service import NotificationService

logger = structlog.get_logger(__name__)

PendingNotification = tuple[uuid.UUID, NotificationEvent, uuid.UUID | None]

DRAIN_TIMEOUT_SECONDS = 5


class CheckResultProcessor:
    def __init__(
        self,
        database: Database,
        settings: Settings,
        encryption: EncryptionService,
        http_client: PinnedHttpClient,
    ) -> None:
        self._database = database
        self._settings = settings
        self._encryption = encryption
        self._executor = CheckExecutor(http_client)
        self._http_client = http_client
        self._state_machine = MonitorStateMachine()
        self._maintenance_evaluator = MaintenanceEvaluator()
        self._deliveries: set[asyncio.Task[None]] = set()

    async def run_check(self, monitor_id: uuid.UUID) -> CheckResult | None:
        pending_notifications: list[PendingNotification] = []

        async with self._database.transaction() as session:
            monitors = MonitorRepository(session)
            monitor = await monitors.get_by_id(monitor_id)
            if monitor is None or not monitor.enabled:
                return None

            windows_repo = MaintenanceWindowRepository(session)
            windows = await windows_repo.list_active_candidates(monitor.id, monitor.workspace_id)
            in_maintenance = self._maintenance_evaluator.is_active(windows, utcnow())

            spec = self._build_spec(monitor)
            result = await self._executor.execute(spec)

            state_input = MonitorStateInput(
                current_state=monitor.current_state,
                consecutive_failures=monitor.consecutive_failures,
                consecutive_successes=monitor.consecutive_successes,
                check_succeeded=result.success,
                is_slow=result.is_slow,
                incident_threshold=monitor.incident_confirmation_threshold,
                recovery_threshold=monitor.recovery_confirmation_threshold,
                in_maintenance=in_maintenance,
            )
            outcome = self._state_machine.evaluate(state_input)

            incident_manager = IncidentManager(session)
            incident_id: uuid.UUID | None = None
            previous_state = monitor.current_state

            if outcome.should_open_incident:
                incident = await incident_manager.open_incident(monitor.workspace_id, monitor.id)
                incident_id = incident.id
                pending_notifications.append((monitor.id, NotificationEvent.MONITOR_DOWN, incident.id))
            elif outcome.should_resolve_incident:
                incidents_repo = IncidentRepository(session)
                active_incident = await incidents_repo.get_active_for_monitor(monitor.id)
                if active_incident is not None:
                    await incident_manager.record_recovery(active_incident)
                    incident_id = active_incident.id
                    pending_notifications.append(
                        (monitor.id, NotificationEvent.MONITOR_RECOVERED, active_incident.id)
                    )
            elif outcome.became_degraded and previous_state != MonitorState.DEGRADED:
                pending_notifications.append((monitor.id, NotificationEvent.MONITOR_DEGRADED, None))

            monitor.current_state = outcome.next_state
            monitor.consecutive_failures = outcome.consecutive_failures
            monitor.consecutive_successes = outcome.consecutive_successes

            check_result = CheckResult(
                monitor_id=monitor.id,
                incident_id=incident_id,
                started_at=result.started_at,
                completed_at=result.completed_at,
                duration_ms=result.duration_ms,
                http_status_code=result.http_status_code,
                success=result.success,
                failure_category=result.failure_category,
                failure_message=result.failure_message,
                retry_count=result.retry_count,
                response_size_bytes=result.response_size_bytes,
                assertion_results=result.assertion_results,
                during_maintenance=in_maintenance,
            )
            label, category = str(monitor.id), result.failure_category
            CHECKS.labels(label, category.value if category else "ok").inc()
            CHECK_DURATION.labels(label).observe(result.duration_ms / 1000)
            MONITOR_UP.labels(label).set(outcome.next_state != MonitorState.DOWN)
            LAST_CHECK.set_to_current_time()

            check_results = CheckResultRepository(session)
            await check_results.add(check_result)

        if pending_notifications and not in_maintenance:
            self._deliver_in_background(pending_notifications)

        return check_result

    async def drain(self) -> None:
        if self._deliveries:
            await asyncio.wait(self._deliveries, timeout=DRAIN_TIMEOUT_SECONDS)
        for task in list(self._deliveries):
            task.cancel()
        await asyncio.gather(*self._deliveries, return_exceptions=True)

    def _deliver_in_background(self, notifications: list[PendingNotification]) -> None:
        task = asyncio.create_task(self._deliver(notifications))
        self._deliveries.add(task)
        task.add_done_callback(self._deliveries.discard)

    async def _deliver(self, notifications: list[PendingNotification]) -> None:
        for monitor_id, event, incident_id in notifications:
            try:
                async with self._database.transaction() as session:
                    monitor = await MonitorRepository(session).get_by_id(monitor_id)
                    if monitor is None:
                        continue
                    incident = (
                        await IncidentRepository(session).get_by_id(incident_id)
                        if incident_id is not None
                        else None
                    )
                    await NotificationService(
                        session, self._settings, self._encryption, self._http_client
                    ).notify_monitor_channels(monitor, event, incident)
            except Exception:  # noqa: BLE001
                logger.warning(
                    "notification_dispatch_failed",
                    monitor_id=str(monitor_id),
                    notification_event=event.value,
                )

    def _build_spec(self, monitor: Monitor) -> CheckSpec:
        headers: dict[str, str] = {}
        for header in monitor.headers:
            try:
                headers[header.name] = self._encryption.decrypt(header.value_encrypted)
            except Exception:  # noqa: BLE001
                continue
        return CheckSpec(
            url=monitor.target_url,
            method=HttpMethod(monitor.http_method),
            headers=headers,
            body=monitor.request_body,
            timeout_seconds=monitor.timeout_seconds,
            retry_attempts=monitor.retry_attempts,
            retry_delay_seconds=monitor.retry_delay_seconds,
            expected_status_codes=monitor.expected_status_codes,
            max_response_time_ms=monitor.max_response_time_ms,
            body_assertion_substring=monitor.body_assertion_substring,
            json_path_assertion_path=monitor.json_path_assertion_path,
            json_path_assertion_value=monitor.json_path_assertion_value,
            follow_redirects=monitor.follow_redirects,
            max_response_bytes=self._settings.http_max_response_bytes,
        )
