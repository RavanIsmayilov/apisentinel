from __future__ import annotations

from fastapi import APIRouter

from apisentinel.api.v1 import (
    audit,
    auth,
    checks,
    health,
    incidents,
    maintenance,
    members,
    monitors,
    notifications,
    statistics,
    workspaces,
)

v1_router = APIRouter()
v1_router.include_router(health.router, tags=["health"])
v1_router.include_router(auth.router, prefix="/auth", tags=["auth"])
v1_router.include_router(workspaces.router, prefix="/workspaces", tags=["workspaces"])
v1_router.include_router(members.router, prefix="/workspaces/{workspace_id}/members", tags=["members"])
v1_router.include_router(monitors.router, prefix="/workspaces/{workspace_id}/monitors", tags=["monitors"])
v1_router.include_router(
    checks.router, prefix="/workspaces/{workspace_id}/monitors/{monitor_id}/checks", tags=["checks"]
)
v1_router.include_router(incidents.router, prefix="/workspaces/{workspace_id}/incidents", tags=["incidents"])
v1_router.include_router(
    maintenance.router, prefix="/workspaces/{workspace_id}/maintenance-windows", tags=["maintenance"]
)
v1_router.include_router(
    notifications.router,
    prefix="/workspaces/{workspace_id}/notification-channels",
    tags=["notifications"],
)
v1_router.include_router(
    statistics.router, prefix="/workspaces/{workspace_id}/statistics", tags=["statistics"]
)
v1_router.include_router(audit.router, prefix="/workspaces/{workspace_id}/audit-logs", tags=["audit"])
