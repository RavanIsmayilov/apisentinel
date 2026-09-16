from __future__ import annotations

import asyncio

import click
import uvicorn

from apisentinel.common.enums import HttpMethod, MonitorState, WorkspaceRole
from apisentinel.config import get_settings
from apisentinel.database.session import Database
from apisentinel.models.monitor import Monitor
from apisentinel.models.notification import NotificationChannel
from apisentinel.models.user import User
from apisentinel.models.workspace import Workspace, WorkspaceMember
from apisentinel.security.encryption import EncryptionService
from apisentinel.security.passwords import hash_password


@click.group()
def main() -> None:
    pass


@main.command()
@click.option("--host", default=None)
@click.option("--port", default=None, type=int)
@click.option("--reload", is_flag=True, default=False)
def serve(host: str | None, port: int | None, reload: bool) -> None:
    settings = get_settings()
    uvicorn.run(
        "apisentinel.app:app",
        host=host or settings.app_host,
        port=port or settings.app_port,
        reload=reload,
    )


@main.command()
def seed() -> None:
    asyncio.run(_seed_development_data())


async def _seed_development_data() -> None:
    settings = get_settings()
    database = Database(settings)
    encryption = EncryptionService(settings.encryption_key)

    async with database.transaction() as session:
        user = User(
            email="demo@apisentinel.dev",
            password_hash=hash_password("DevPassword123!"),
            full_name="Demo Owner",
        )
        session.add(user)
        await session.flush()

        workspace = Workspace(name="Demo Workspace", slug="demo-workspace")
        session.add(workspace)
        await session.flush()

        session.add(WorkspaceMember(workspace_id=workspace.id, user_id=user.id, role=WorkspaceRole.OWNER))

        channel = NotificationChannel(
            workspace_id=workspace.id,
            name="Demo Webhook",
            webhook_url="https://example.com/webhooks/apisentinel",
            secret_encrypted=encryption.encrypt("demo-webhook-secret"),
            enabled=True,
        )
        session.add(channel)

        monitor = Monitor(
            workspace_id=workspace.id,
            name="Example API Health",
            description="Seeded development monitor",
            target_url="https://example.com/health",
            http_method=HttpMethod.GET,
            interval_seconds=60,
            timeout_seconds=10,
            retry_attempts=1,
            retry_delay_seconds=5,
            expected_status_codes=[200],
            max_response_time_ms=1500,
            enabled=True,
            incident_confirmation_threshold=2,
            recovery_confirmation_threshold=2,
            current_state=MonitorState.UNKNOWN,
        )
        session.add(monitor)

    await database.dispose()
    click.echo("seeded development data: demo@apisentinel.dev / DevPassword123!")


if __name__ == "__main__":
    main()
