import { useNotify } from '@/shared/ui/toaster'
import { useCreateMonitor } from './api'
import { MonitorForm } from './form/monitor-form'
import { EMPTY_MONITOR } from './form/schema'

export function CreateMonitorForm({ onDone }: { onDone: () => void }) {
  const notify = useNotify()
  const create = useCreateMonitor()
  return (
    <MonitorForm
      initial={EMPTY_MONITOR}
      submitLabel="Add monitor"
      busy={create.isPending}
      error={create.error}
      onSubmit={(draft) =>
        create.mutate(draft, {
          onSuccess: ({ name }) => {
            notify.success(`${name} is watched now`)
            onDone()
          },
        })
      }
    />
  )
}
