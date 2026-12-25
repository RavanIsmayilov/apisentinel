import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from '@/shared/lib/zod'
import { Button } from '@/shared/ui/button'
import { TextField } from '@/shared/ui/field'
import { FormError } from '@/shared/ui/form-error'
import { createWorkspace, signIn } from './api'

const schema = z.object({
  email: z.email('Enter your email address'),
  password: z.string().min(1, 'Enter your password'),
  workspace: z.string().trim(),
})

type Values = z.infer<typeof schema>

export function SignInForm({ onSignedIn }: { onSignedIn: () => void }) {
  const [needsWorkspace, setNeedsWorkspace] = useState(false)
  const { register, handleSubmit, formState, setError } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '', workspace: '' },
  })
  const { errors } = formState

  const submit = useMutation({
    mutationFn: async ({ workspace, ...credentials }: Values) => {
      if (!needsWorkspace) return signIn(credentials)
      await createWorkspace(credentials, workspace)
      return 'signed-in' as const
    },
    onSuccess: (result) => (result === 'signed-in' ? onSignedIn() : setNeedsWorkspace(true)),
  })

  const onSubmit = handleSubmit((values) => {
    if (needsWorkspace && !values.workspace) {
      setError('workspace', { message: 'Enter the name of your team' })
      return
    }
    submit.mutate(values)
  })

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register('email')}
      />
      <TextField
        label="Password"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password')}
      />
      {needsWorkspace && (
        <TextField
          label="Team"
          hint="You are not in a team yet, so name a new one."
          autoFocus
          error={errors.workspace?.message}
          {...register('workspace')}
        />
      )}
      <FormError error={submit.error} />
      <Button type="submit" variant="primary" busy={submit.isPending} className="mt-2">
        {needsWorkspace ? 'Create the team' : 'Sign in'}
      </Button>
    </form>
  )
}
