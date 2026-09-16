from __future__ import annotations

import uuid
from datetime import datetime, time

from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, Integer, String, Time
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from apisentinel.common.enums import MaintenanceRecurrence
from apisentinel.database.base import Base
from apisentinel.models.mixins import TimestampMixin, UUIDPrimaryKeyMixin


class MaintenanceWindow(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "maintenance_windows"

    workspace_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True
    )
    monitor_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("monitors.id", ondelete="CASCADE"), nullable=True, index=True
    )
    reason: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    recurrence: Mapped[MaintenanceRecurrence] = mapped_column(
        Enum(
            MaintenanceRecurrence,
            name="maintenance_recurrence",
            values_callable=lambda e: [m.value for m in e],
        ),
        nullable=False,
    )
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    start_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    end_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    weekday: Mapped[int | None] = mapped_column(Integer, nullable=True)
    start_time_utc: Mapped[time | None] = mapped_column(Time, nullable=True)
    duration_minutes: Mapped[int | None] = mapped_column(Integer, nullable=True)
