from __future__ import annotations

import uuid
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, Enum, ForeignKey, Integer, JSON, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from apisentinel.common.enums import HttpMethod, MonitorState
from apisentinel.database.base import Base
from apisentinel.models.mixins import TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    pass


class Monitor(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "monitors"
    __table_args__ = (UniqueConstraint("workspace_id", "name", name="uq_monitor_workspace_name"),)

    workspace_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    target_url: Mapped[str] = mapped_column(String(2048), nullable=False)
    http_method: Mapped[HttpMethod] = mapped_column(
        Enum(HttpMethod, name="http_method", values_callable=lambda e: [m.value for m in e]),
        nullable=False,
        default=HttpMethod.GET,
    )
    request_body: Mapped[str | None] = mapped_column(String(65536), nullable=True)
    interval_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=60)
    timeout_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=10)
    retry_attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    retry_delay_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
    expected_status_codes: Mapped[list[int]] = mapped_column(JSON, nullable=False, default=list)
    max_response_time_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=2000)
    body_assertion_substring: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    json_path_assertion_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    json_path_assertion_value: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    follow_redirects: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    incident_confirmation_threshold: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    recovery_confirmation_threshold: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    current_state: Mapped[MonitorState] = mapped_column(
        Enum(MonitorState, name="monitor_state", values_callable=lambda e: [m.value for m in e]),
        nullable=False,
        default=MonitorState.UNKNOWN,
    )
    consecutive_failures: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    consecutive_successes: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    headers: Mapped[list[MonitorHeader]] = relationship(
        back_populates="monitor", cascade="all, delete-orphan", lazy="selectin"
    )
    notification_channels: Mapped[list[MonitorNotificationChannel]] = relationship(
        back_populates="monitor", cascade="all, delete-orphan", lazy="selectin"
    )


class MonitorHeader(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "monitor_headers"
    __table_args__ = (UniqueConstraint("monitor_id", "name", name="uq_monitor_header_name"),)

    monitor_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("monitors.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    value_encrypted: Mapped[str] = mapped_column(String(4096), nullable=False)
    is_sensitive: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    monitor: Mapped[Monitor] = relationship(back_populates="headers", lazy="selectin")


class MonitorNotificationChannel(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "monitor_notification_channels"
    __table_args__ = (
        UniqueConstraint("monitor_id", "notification_channel_id", name="uq_monitor_channel"),
    )

    monitor_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("monitors.id", ondelete="CASCADE"), nullable=False, index=True
    )
    notification_channel_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("notification_channels.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    monitor: Mapped[Monitor] = relationship(back_populates="notification_channels", lazy="selectin")
