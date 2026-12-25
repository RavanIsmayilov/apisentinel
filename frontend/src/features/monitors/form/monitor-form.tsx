import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { Button } from '@/shared/ui/button'
import { DialogActions } from '@/shared/ui/dialog'
import { TextField } from '@/shared/ui/field'
import { FormError } from '@/shared/ui/form-error'
import { Select } from '@/shared/ui/select'
import type { MonitorDraft } from '../types'
import { ChannelPicker } from './channel-picker'
import { intervalOptions } from './interval-options'
import { MoreOptions } from './more-options'
import { METHODS, type MonitorInput, type MonitorValues, monitorSchema, toDraft } from './schema'

interface MonitorFormProps {
  initial: MonitorInput
  submitLabel: string
  busy: boolean
  error: Error | null
  onSubmit: (draft: MonitorDraft) => void
}

const METHOD_OPTIONS = METHODS.map((method) => ({ value: method, label: method }))

export function MonitorForm({ initial, submitLabel, busy, error, onSubmit }: MonitorFormProps) {
  const form = useForm<MonitorInput, unknown, MonitorValues>({
    resolver: zodResolver(monitorSchema),
    defaultValues: initial,
  })
  const { control, register, formState, handleSubmit } = form
  const { errors } = formState
  return (
    <form
      onSubmit={handleSubmit((values) => onSubmit(toDraft(values)))}
      noValidate
      className="grid gap-4"
    >
      <TextField label="Name" error={errors.name?.message} {...register('name')} />
      <TextField
        label="Address"
        type="url"
        placeholder="https://api.example.com/health"
        error={errors.target_url?.message}
        {...register('target_url')}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={control}
          name="interval_seconds"
          render={({ field }) => (
            <Select
              label="Check"
              options={intervalOptions(Number(initial.interval_seconds))}
              value={`${field.value}`}
              onChange={(seconds) => field.onChange(Number(seconds))}
            />
          )}
        />
        <Controller
          control={control}
          name="http_method"
          render={({ field }) => (
            <Select
              label="Method"
              options={METHOD_OPTIONS}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </div>
      <Controller
        control={control}
        name="notification_channel_ids"
        render={({ field }) => <ChannelPicker value={field.value} onChange={field.onChange} />}
      />
      <MoreOptions form={form} />
      <FormError error={error} />
      <DialogActions>
        <Button type="submit" variant="primary" busy={busy}>
          {submitLabel}
        </Button>
      </DialogActions>
    </form>
  )
}
