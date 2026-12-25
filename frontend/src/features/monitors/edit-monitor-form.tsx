import { useNotify } from '@/shared/ui/toaster'
import { useUpdateMonitor } from './api'
import { MonitorForm } from './form/monitor-form'
import { toInput } from './form/schema'
import type { Monitor } from './types'

export function EditMonitorForm({ monitor, onDone }: { monitor: Monitor; onDone: () => void }) {
  const notify = useNotify()
  const update = useUpdateMonitor(monitor.id)
  return (
    <MonitorForm
      initial={toInput(monitor)}
      submitLabel="Save changes"
      busy={update.isPending}
      error={update.error}
      onSubmit={(draft) =>
        update.mutate(draft, {
          onSuccess: () => {
            notify.success('Changes saved')
            onDone()
          },
        })
      }
    />
  )
}
