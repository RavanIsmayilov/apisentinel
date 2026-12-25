import { useCan } from '@/shared/api/session'
import { Button } from '@/shared/ui/button'
import { DialogButton } from '@/shared/ui/dialog-button'
import { RemoveButton } from '@/shared/ui/remove-button'
import { useNotify } from '@/shared/ui/toaster'
import { useDeleteMonitor, useUpdateMonitor } from './api'
import { EditMonitorForm } from './edit-monitor-form'
import { RunCheckButton } from './run-check-button'
import type { Monitor } from './types'

function PauseButton({ monitor }: { monitor: Monitor }) {
  const notify = useNotify()
  const update = useUpdateMonitor(monitor.id)
  return (
    <Button
      busy={update.isPending}
      onClick={() => update.mutate({ enabled: !monitor.enabled }, { onError: notify.error })}
    >
      {monitor.enabled ? 'Pause' : 'Resume'}
    </Button>
  )
}

function DeleteMonitor({ monitor, onRemoved }: MonitorActionsProps) {
  const remove = useDeleteMonitor(monitor.id)
  return (
    <RemoveButton
      label="Delete the monitor"
      title={`Delete ${monitor.name}?`}
      confirmLabel="Delete monitor"
      busy={remove.isPending}
      error={remove.error}
      onConfirm={() => remove.mutate(undefined, { onSuccess: onRemoved })}
    >
      Its checks and incidents are deleted too. To stop the checks and keep the history, pause it.
    </RemoveButton>
  )
}

interface MonitorActionsProps {
  monitor: Monitor
  onRemoved: () => void
}

export function MonitorActions({ monitor, onRemoved }: MonitorActionsProps) {
  const canEdit = useCan('editor')
  const canDelete = useCan('admin')
  if (!canEdit) return null
  return (
    <>
      {monitor.enabled && <RunCheckButton monitorId={monitor.id} />}
      <PauseButton monitor={monitor} />
      <DialogButton label="Edit" title={`Edit ${monitor.name}`} variant="secondary">
        {(close) => <EditMonitorForm monitor={monitor} onDone={close} />}
      </DialogButton>
      {canDelete && <DeleteMonitor monitor={monitor} onRemoved={onRemoved} />}
    </>
  )
}
