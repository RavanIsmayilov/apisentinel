import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useMonitors } from '@/features/monitors/api'
import { Button } from '@/shared/ui/button'
import { DialogActions } from '@/shared/ui/dialog'
import { TextField } from '@/shared/ui/field'
import { FormError } from '@/shared/ui/form-error'
import { Segmented } from '@/shared/ui/segmented'
import { useNotify } from '@/shared/ui/toaster'
import { useCreateWindow } from '../api'
import { ControlledSelect } from './controlled-select'
import {
  DURATION_OPTIONS,
  dayOptions,
  EVERY_MONITOR,
  emptyWindow,
  RECURRENCES,
  toWindow,
  WEEKDAY_OPTIONS,
  type WindowValues,
  windowSchema,
} from './schema'

function useMonitorOptions() {
  const { data: monitors = [] } = useMonitors()
  return [
    { value: EVERY_MONITOR, label: 'All monitors' },
    ...monitors.map(({ id, name }) => ({ value: id, label: name })),
  ]
}

export function WindowForm({ onDone }: { onDone: () => void }) {
  const notify = useNotify()
  const create = useCreateWindow()
  const monitorOptions = useMonitorOptions()
  const { control, register, handleSubmit, formState } = useForm<WindowValues>({
    resolver: zodResolver(windowSchema),
    defaultValues: emptyWindow(Date.now()),
  })
  const isWeekly = useWatch({ control, name: 'recurrence' }) === 'weekly'
  const submit = handleSubmit((values) =>
    create.mutate(toWindow(values), {
      onSuccess: () => {
        notify.success('Maintenance planned')
        onDone()
      },
    }),
  )
  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <Controller
        control={control}
        name="recurrence"
        render={({ field }) => (
          <div className="flex">
            <Segmented
              label="How often"
              options={RECURRENCES}
              value={field.value}
              onChange={field.onChange}
            />
          </div>
        )}
      />
      <ControlledSelect control={control} name="monitor" label="Monitor" options={monitorOptions} />
      <div className="grid gap-4 sm:grid-cols-3">
        {isWeekly ? (
          <ControlledSelect
            key="weekday"
            control={control}
            name="weekday"
            label="Day"
            options={WEEKDAY_OPTIONS}
          />
        ) : (
          <ControlledSelect
            key="day"
            control={control}
            name="day"
            label="Day"
            options={dayOptions(Date.now())}
          />
        )}
        <TextField
          label={isWeekly ? 'Starts at, UTC' : 'Starts at'}
          placeholder="02:00"
          inputMode="numeric"
          error={formState.errors.time?.message}
          {...register('time')}
        />
        <ControlledSelect
          control={control}
          name="duration"
          label="Lasts"
          options={DURATION_OPTIONS}
        />
      </div>
      <TextField
        label="Reason"
        placeholder="Database upgrade"
        error={formState.errors.reason?.message}
        {...register('reason')}
      />
      <FormError error={create.error} />
      <DialogActions>
        <Button type="submit" variant="primary" busy={create.isPending}>
          Plan maintenance
        </Button>
      </DialogActions>
    </form>
  )
}
