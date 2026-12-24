from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import JSON, Boolean, DateTime, Enum, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from apisentinel.common.enums import FailureCategory
from apisentinel.database.base import Base
from apisentinel.models.mixins import UUIDPrimaryKeyMixin


class CheckResult(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "check_results"

    monitor_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("monitors.id", ondelete="CASCADE"), nullable=False, index=True
    )
    incident_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("incidents.id", ondelete="SET NULL"), nullable=True, index=True
    )
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    completed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    duration_ms: Mapped[int] = mapped_column(Integer, nullable=False)
    http_status_code: Mapped[int | None] = mapped_column(Integer, nullable=True)
    success: Mapped[bool] = mapped_column(Boolean, nullable=False, index=True)
    failure_category: Mapped[FailureCategory | None] = mapped_column(
        Enum(FailureCategory, name="failure_category", values_callable=lambda e: [m.value for m in e]),
        nullable=True,
    )
    failure_message: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    retry_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    response_size_bytes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    assertion_results: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    during_maintenance: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
