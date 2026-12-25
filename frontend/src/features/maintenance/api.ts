import { usePages } from '@/shared/api/page'
import { inWorkspace, useWorkspaceMutation } from '@/shared/api/workspace'
import type { MaintenanceWindow, NewWindow } from './types'

const PATH = '/maintenance-windows'

export const useWindows = () => usePages<MaintenanceWindow>(['maintenance'], PATH)

export const useCreateWindow = () =>
  useWorkspaceMutation((window: NewWindow) =>
    inWorkspace<MaintenanceWindow>(PATH, { method: 'POST', body: window }),
  )

export const useToggleWindow = (windowId: string) =>
  useWorkspaceMutation((enabled: boolean) =>
    inWorkspace<MaintenanceWindow>(`${PATH}/${windowId}`, { method: 'PATCH', body: { enabled } }),
  )

export const useDeleteWindow = (windowId: string) =>
  useWorkspaceMutation(() => inWorkspace(`${PATH}/${windowId}`, { method: 'DELETE' }))
