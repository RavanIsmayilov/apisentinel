from __future__ import annotations

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from apisentinel.common.enums import WorkspaceRole
from apisentinel.common.errors import ConflictError, NotFoundError
from apisentinel.models.workspace import Workspace, WorkspaceMember
from apisentinel.repositories.user import UserRepository
from apisentinel.repositories.workspace import WorkspaceMemberRepository, WorkspaceRepository


class WorkspaceService:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session
        self._workspaces = WorkspaceRepository(session)
        self._members = WorkspaceMemberRepository(session)
        self._users = UserRepository(session)

    async def create_workspace(self, name: str, slug: str, owner_id: uuid.UUID) -> Workspace:
        existing = await self._workspaces.get_by_slug(slug)
        if existing is not None:
            raise ConflictError("a workspace with this slug already exists")
        workspace = await self._workspaces.add(Workspace(name=name, slug=slug))
        await self._members.add(
            WorkspaceMember(workspace_id=workspace.id, user_id=owner_id, role=WorkspaceRole.OWNER)
        )
        return workspace

    async def get_workspace(self, workspace_id: uuid.UUID) -> Workspace:
        workspace = await self._workspaces.get_by_id(workspace_id)
        if workspace is None:
            raise NotFoundError("workspace not found")
        return workspace

    async def list_for_user(self, user_id: uuid.UUID) -> list[tuple[Workspace, WorkspaceRole]]:
        return await self._workspaces.list_for_user(user_id)

    async def get_membership(self, workspace_id: uuid.UUID, user_id: uuid.UUID) -> WorkspaceMember | None:
        return await self._members.get_membership(workspace_id, user_id)

    async def list_members(self, workspace_id: uuid.UUID) -> list[WorkspaceMember]:
        return await self._members.list_for_workspace(workspace_id)

    async def invite_member(
        self, workspace_id: uuid.UUID, email: str, role: WorkspaceRole
    ) -> WorkspaceMember:
        user = await self._users.get_by_email(email)
        if user is None:
            raise NotFoundError("no user found with this email")
        existing = await self._members.get_membership(workspace_id, user.id)
        if existing is not None:
            raise ConflictError("user is already a member of this workspace")
        member = await self._members.add(
            WorkspaceMember(workspace_id=workspace_id, user_id=user.id, role=role)
        )
        member.user = user
        return member

    async def update_member_role(
        self, workspace_id: uuid.UUID, member_id: uuid.UUID, role: WorkspaceRole
    ) -> WorkspaceMember:
        member = await self._members.get_by_id(member_id)
        if member is None or member.workspace_id != workspace_id:
            raise NotFoundError("workspace member not found")
        if member.role == WorkspaceRole.OWNER and role != WorkspaceRole.OWNER:
            owner_count = await self._members.count_owners(workspace_id)
            if owner_count <= 1:
                raise ConflictError("workspace must retain at least one owner")
        member.role = role
        return member

    async def remove_member(self, workspace_id: uuid.UUID, member_id: uuid.UUID) -> None:
        member = await self._members.get_by_id(member_id)
        if member is None or member.workspace_id != workspace_id:
            raise NotFoundError("workspace member not found")
        if member.role == WorkspaceRole.OWNER:
            owner_count = await self._members.count_owners(workspace_id)
            if owner_count <= 1:
                raise ConflictError("workspace must retain at least one owner")
        await self._members.delete(member)
