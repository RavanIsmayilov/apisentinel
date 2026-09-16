from __future__ import annotations

import asyncio
import uuid

import structlog

from apisentinel.config import Settings
from apisentinel.database.session import Database
from apisentinel.models.monitor import Monitor
from apisentinel.monitoring.processor import CheckResultProcessor
from apisentinel.repositories.monitor import MonitorRepository

logger = structlog.get_logger(__name__)


class MonitorScheduler:
    def __init__(
        self,
        database: Database,
        settings: Settings,
        processor: CheckResultProcessor,
    ) -> None:
        self._database = database
        self._settings = settings
        self._processor = processor
        self._semaphore = asyncio.Semaphore(settings.monitoring_max_concurrency)
        self._tasks: dict[uuid.UUID, asyncio.Task] = {}
        self._running = False

    async def start(self) -> None:
        if self._running:
            return
        self._running = True
        async with self._database.session() as session:
            monitors = await MonitorRepository(session).list_all_enabled()
        for monitor in monitors:
            self._spawn_loop(monitor)
        logger.info("monitor_scheduler_started", monitor_count=len(monitors))

    async def stop(self) -> None:
        self._running = False
        tasks = list(self._tasks.values())
        for task in tasks:
            task.cancel()
        if tasks:
            await asyncio.gather(*tasks, return_exceptions=True)
        self._tasks.clear()
        logger.info("monitor_scheduler_stopped")

    def notify_monitor_upserted(self, monitor: Monitor) -> None:
        if not self._running:
            return
        if not monitor.enabled:
            self.notify_monitor_deleted(monitor.id)
            return
        if monitor.id not in self._tasks:
            self._spawn_loop(monitor)

    def notify_monitor_deleted(self, monitor_id: uuid.UUID) -> None:
        task = self._tasks.pop(monitor_id, None)
        if task is not None:
            task.cancel()

    def _spawn_loop(self, monitor: Monitor) -> None:
        task = asyncio.create_task(self._monitor_loop(monitor.id))
        self._tasks[monitor.id] = task

    async def _monitor_loop(self, monitor_id: uuid.UUID) -> None:
        try:
            while self._running:
                interval_seconds = self._settings.monitoring_min_interval_seconds
                async with self._database.session() as session:
                    monitor = await MonitorRepository(session).get_by_id(monitor_id)
                if monitor is None or not monitor.enabled:
                    self._tasks.pop(monitor_id, None)
                    return
                interval_seconds = max(
                    monitor.interval_seconds, self._settings.monitoring_min_interval_seconds
                )

                async with self._semaphore:
                    try:
                        await self._processor.run_check(monitor_id)
                    except asyncio.CancelledError:
                        raise
                    except Exception:  # noqa: BLE001
                        logger.warning("monitor_check_failed", monitor_id=str(monitor_id))

                await asyncio.sleep(interval_seconds)
        except asyncio.CancelledError:
            pass
