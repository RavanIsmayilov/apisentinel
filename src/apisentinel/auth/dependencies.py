from __future__ import annotations

from apisentinel.common.enums import WorkspaceRole
from apisentinel.common.errors import AuthorizationError

_ROLE_RANK = {
    WorkspaceRole.VIEWER: 0,
    WorkspaceRole.EDITOR: 1,
    WorkspaceRole.ADMIN: 2,
    WorkspaceRole.OWNER: 3,
}


def require_minimum_role(actual_role: WorkspaceRole, minimum_role: WorkspaceRole) -> None:
    if _ROLE_RANK[actual_role] < _ROLE_RANK[minimum_role]:
        raise AuthorizationError("insufficient workspace role for this action")
