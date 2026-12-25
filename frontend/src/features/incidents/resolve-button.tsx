import { DialogButton } from '@/shared/ui/dialog-button'
import { useNotify } from '@/shared/ui/toaster'
import { useResolve } from './api'
import { NoteForm } from './note-form'
import type { Incident } from './types'

export function ResolveButton({ incident }: { incident: Incident }) {
  const notify = useNotify()
  const resolve = useResolve(incident.id)
  return (
    <DialogButton
      label="Resolve"
      title="Resolve the incident"
      description="An incident closes by itself when the monitor answers again. Close it by hand only if you know that the problem is over."
      variant="secondary"
    >
      {(close) => (
        <NoteForm
          label="What fixed it?"
          submitLabel="Resolve"
          busy={resolve.isPending}
          error={resolve.error}
          onSubmit={(summary) =>
            resolve.mutate(summary, {
              onSuccess: () => {
                notify.success('Incident resolved')
                close()
              },
            })
          }
        />
      )}
    </DialogButton>
  )
}
