import { RemoveButton } from '@/shared/ui/remove-button'
import { Switch } from '@/shared/ui/switch'
import { useNotify } from '@/shared/ui/toaster'
import { useDeleteWindow, useToggleWindow } from './api'
import type { MaintenanceWindow } from './types'

interface WindowProps {
  window: MaintenanceWindow
  name: string
}

export function WindowSwitch({ window, name, canEdit }: WindowProps & { canEdit: boolean }) {
  const notify = useNotify()
  const toggle = useToggleWindow(window.id)
  return (
    <Switch
      label={`Use ${name}`}
      checked={toggle.isPending ? toggle.variables : window.enabled}
      disabled={!canEdit}
      onChange={(enabled) => toggle.mutate(enabled, { onError: notify.error })}
    />
  )
}

export function DeleteWindow({ window, name }: WindowProps) {
  const remove = useDeleteWindow(window.id)
  return (
    <RemoveButton
      label={`Delete ${name}`}
      title={`Delete ${name}?`}
      confirmLabel="Delete maintenance"
      busy={remove.isPending}
      error={remove.error}
      onConfirm={(close) => remove.mutate(undefined, { onSuccess: close })}
    >
      Failed checks open incidents again at that time.
    </RemoveButton>
  )
}
