import { type ComponentProps, type ReactNode, useId } from 'react'
import { cn } from '@/shared/lib/cn'

export const controlClass = cn(
  'w-full rounded-control border border-edge bg-canvas px-3.5 text-ink transition placeholder:text-muted',
  'hover:border-muted aria-invalid:border-down',
)

interface FieldProps {
  label: string
  hint?: ReactNode
  error?: string
  className?: string
  children: (control: {
    id: string
    'aria-invalid': boolean
    'aria-describedby': string
  }) => ReactNode
}

export function Field({ label, hint, error, className, children }: FieldProps) {
  const id = useId()
  const noteId = `${id}-note`
  return (
    <div className={cn('grid content-start gap-1.5', className)}>
      <label htmlFor={id} className="font-medium text-soft">
        {label}
      </label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': noteId })}
      {(error || hint) && (
        <p id={noteId} className={cn('text-sm', error ? 'text-down-text' : 'text-muted')}>
          {error ?? hint}
        </p>
      )}
    </div>
  )
}

interface TextFieldProps extends ComponentProps<'input'> {
  label: string
  hint?: ReactNode
  error?: string
}

export function TextField({ label, hint, error, className, ...input }: TextFieldProps) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(control) => (
        <input {...control} {...input} className={cn(controlClass, 'h-11', className)} />
      )}
    </Field>
  )
}

interface TextAreaProps extends ComponentProps<'textarea'> {
  label: string
  hint?: ReactNode
  error?: string
}

export const TextArea = ({ label, hint, error, ...textarea }: TextAreaProps) => (
  <Field label={label} hint={hint} error={error}>
    {(control) => (
      <textarea rows={3} {...control} {...textarea} className={cn(controlClass, 'py-2.5')} />
    )}
  </Field>
)
