import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from '@/shared/lib/zod'
import { Button } from '@/shared/ui/button'
import { DialogActions } from '@/shared/ui/dialog'
import { TextField } from '@/shared/ui/field'
import { FormError } from '@/shared/ui/form-error'
import { useNotify } from '@/shared/ui/toaster'
import { useCreateChannel } from './api'

const MIN_SECRET_LENGTH = 8

const schema = z.object({
  name: z.string().trim().min(1, 'Give the channel a name'),
  webhook_url: z.url({
    protocol: /^https?$/,
    error: 'Write a full address, starting with https://',
  }),
  secret: z.string().min(MIN_SECRET_LENGTH, `Use at least ${MIN_SECRET_LENGTH} characters`),
})

type Values = z.infer<typeof schema>

export function ChannelForm({ onDone }: { onDone: () => void }) {
  const notify = useNotify()
  const create = useCreateChannel()
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', webhook_url: '', secret: '' },
  })
  const { errors } = formState
  const submit = handleSubmit((values) =>
    create.mutate(values, {
      onSuccess: ({ name }) => {
        notify.success(`${name} is added`)
        onDone()
      },
    }),
  )
  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <TextField
        label="Name"
        placeholder="#ops"
        error={errors.name?.message}
        {...register('name')}
      />
      <TextField
        label="Webhook address"
        type="url"
        placeholder="https://hooks.example.com/alerts"
        error={errors.webhook_url?.message}
        {...register('webhook_url')}
      />
      <TextField
        label="Secret"
        type="password"
        autoComplete="off"
        hint="Every alert is signed with it, so the receiver can check who sent it."
        error={errors.secret?.message}
        {...register('secret')}
      />
      <FormError error={create.error} />
      <DialogActions>
        <Button type="submit" variant="primary" busy={create.isPending}>
          Add channel
        </Button>
      </DialogActions>
    </form>
  )
}
