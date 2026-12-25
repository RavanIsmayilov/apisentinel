import { DialogButton } from '@/shared/ui/dialog-button'
import { useNotify } from '@/shared/ui/toaster'
import { useAcknowledge } from './api'
import { NoteForm } from './note-form'
import type { Incident } from './types'

export function AcknowledgeButton({ incident }: { incident: Incident }) {
  const notify = useNotify()
  const acknowledge = useAcknowledge(incident.id)
  return (
    <DialogButton
      label="Acknowledge"
      title="Acknowledge the incident"
      description="The team sees that you are working on it."
    >
      {(close) => (
        <NoteForm
          label="Note for the team"
          submitLabel="Acknowledge"
          optional
          busy={acknowledge.isPending}
          error={acknowledge.error}
          onSubmit={(note) =>
            acknowledge.mutate(note, {
              onSuccess: () => {
                notify.success('Incident acknowledged')
                close()
              },
            })
          }
        />
      )}
    </DialogButton>
  )
}
