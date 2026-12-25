import { type FormEvent, useState } from 'react'
import { Button } from '@/shared/ui/button'
import { DialogActions } from '@/shared/ui/dialog'
import { TextArea } from '@/shared/ui/field'
import { FormError } from '@/shared/ui/form-error'

const MAX_LENGTH = 2000

interface NoteFormProps {
  label: string
  submitLabel: string
  optional?: boolean
  busy: boolean
  error: Error | null
  onSubmit: (note: string) => void
}

export function NoteForm({
  label,
  submitLabel,
  optional = false,
  busy,
  error,
  onSubmit,
}: NoteFormProps) {
  const [note, setNote] = useState('')
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit(note.trim())
  }
  return (
    <form onSubmit={submit} className="grid gap-4">
      <TextArea
        label={label}
        hint={optional ? 'You can leave it empty' : undefined}
        maxLength={MAX_LENGTH}
        value={note}
        onChange={({ target }) => setNote(target.value)}
      />
      <FormError error={error} />
      <DialogActions>
        <Button
          type="submit"
          variant="primary"
          busy={busy}
          disabled={!optional && note.trim() === ''}
        >
          {submitLabel}
        </Button>
      </DialogActions>
    </form>
  )
}
