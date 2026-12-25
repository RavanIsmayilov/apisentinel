import { Menu } from '@base-ui/react/menu'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { Check, ChevronsUpDown, LogOut } from 'lucide-react'
import { signOut } from '@/features/auth/api'
import { request } from '@/shared/api/http'
import { readSession, useWorkspace, type Workspace, writeSession } from '@/shared/api/session'
import { popupClass, popupItemClass } from '@/shared/ui/popup'

function useWorkspaceActions() {
  const client = useQueryClient()
  const navigate = useNavigate()
  return {
    open: ({ id, name, role }: Workspace) => {
      const session = readSession()
      if (session) writeSession({ ...session, workspace: { id, name, role } })
      client.clear()
      return navigate({ to: '/', reloadDocument: true })
    },
    leave: async () => {
      const session = readSession()
      client.clear()
      if (session) await signOut(session.refresh_token).catch(() => undefined)
    },
  }
}

export function WorkspaceMenu({ side }: { side: 'top' | 'bottom' }) {
  const current = useWorkspace()
  const { open, leave } = useWorkspaceActions()
  const { data: workspaces = [current] } = useQuery({
    queryKey: ['workspaces'],
    queryFn: () => request<Workspace[]>('/workspaces'),
  })
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger className="flex w-full min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2 text-soft transition-colors hover:bg-raised hover:text-ink data-popup-open:bg-raised">
        <span className="truncate">{current.name}</span>
        <ChevronsUpDown className="size-4 shrink-0 text-muted" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side={side} sideOffset={8} align="end" className="z-50">
          <Menu.Popup className={`${popupClass} min-w-52`}>
            {workspaces.map((workspace) => (
              <Menu.Item
                key={workspace.id}
                className={popupItemClass}
                onClick={() => workspace.id !== current.id && open(workspace)}
              >
                {workspace.name}
                {workspace.id === current.id && <Check className="size-4" />}
              </Menu.Item>
            ))}
            <Menu.Separator className="mx-3 my-1.5 h-px bg-edge" />
            <Menu.Item className={popupItemClass} onClick={leave}>
              Sign out
              <LogOut className="size-4" />
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
