from __future__ import annotations

import structlog
from asyncpg import Connection, connect

logger = structlog.get_logger(__name__)

SCHEDULER_LOCK_KEY = 727271

def _to_asyncpg_dsn(database_url: str) -> str:
    return database_url.replace("postgresql+asyncpg://", "postgresql://", 1)


class SchedulerAdvisoryLock:
    def __init__(self, database_url: str, lock_key: int = SCHEDULER_LOCK_KEY) -> None:
        self._dsn = _to_asyncpg_dsn(database_url)
        self._lock_key = lock_key
        self._connection: Connection | None = None
        self._acquired = False

    @property
    def acquired(self) -> bool:
        return self._acquired

    async def try_acquire(self) -> bool:
        self._connection = await connect(dsn=self._dsn)
        row = await self._connection.fetchrow(
            "SELECT pg_try_advisory_lock($1) AS locked", self._lock_key
        )
        self._acquired = bool(row["locked"]) if row else False
        if not self._acquired:
            await self._connection.close()
            self._connection = None
        else:
            logger.info("scheduler_advisory_lock_acquired")
        return self._acquired

    async def release(self) -> None:
        if self._connection is not None:
            if self._acquired:
                await self._connection.execute("SELECT pg_advisory_unlock($1)", self._lock_key)
                logger.info("scheduler_advisory_lock_released")
            await self._connection.close()
            self._connection = None
            self._acquired = False
