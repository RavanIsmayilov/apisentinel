import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { ROLES, useWorkspace } from '@/shared/api/session'
import { z } from '@/shared/lib/zod'
import { Button } from '@/shared/ui/button'
import { DialogActions } from '@/shared/ui/dialog'
import { TextField } from '@/shared/ui/field'
import { FormError } from '@/shared/ui/form-error'
import { Select } from '@/shared/ui/select'
import { useNotify } from '@/shared/ui/toaster'
import { useInvite } from './api'
import { ROLE_HINTS, roleOptions } from './roles'

const schema = z.object({ email: z.email('Enter an email address'), role: z.enum(ROLES) })

type Values = z.infer<typeof schema>

export function InviteForm({ onDone }: { onDone: () => void }) {
  const notify = useNotify()
  const invite = useInvite()
  const { role: ownRole } = useWorkspace()
  const { register, control, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', role: 'editor' },
  })
  const role = useWatch({ control, name: 'role' })
  const submit = handleSubmit((values) =>
    invite.mutate(values, {
      onSuccess: ({ full_name }) => {
        notify.success(`${full_name} is in the team`)
        onDone()
      },
    }),
  )
  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <TextField
        label="Email"
        type="email"
        hint="The person needs an APISentinel account."
        error={formState.errors.email?.message}
        {...register('email')}
      />
      <Controller
        control={control}
        name="role"
        render={({ field }) => (
          <Select
            label="Role"
            options={roleOptions(ownRole)}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <p className="text-sm text-muted">{ROLE_HINTS[role]}</p>
      <FormError error={invite.error} />
      <DialogActions>
        <Button type="submit" variant="primary" busy={invite.isPending}>
          Add to the team
        </Button>
      </DialogActions>
    </form>
  )
}
