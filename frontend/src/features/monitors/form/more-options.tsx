import { Collapsible } from '@base-ui/react/collapsible'
import { ChevronRight } from 'lucide-react'
import type { UseFormReturn } from 'react-hook-form'
import { cn } from '@/shared/lib/cn'
import { TextField } from '@/shared/ui/field'
import type { MonitorInput, MonitorValues } from './schema'

export type MonitorFormApi = UseFormReturn<MonitorInput, unknown, MonitorValues>

const FIELDS = [
  { name: 'expected_status_codes', label: 'Good status codes', hint: 'For example 200, 204' },
  { name: 'max_response_time_ms', label: 'Slow after, ms', numeric: true },
  { name: 'timeout_seconds', label: 'Give up after, seconds', numeric: true },
  {
    name: 'incident_confirmation_threshold',
    label: 'Failures before an incident',
    numeric: true,
  },
  {
    name: 'body_assertion_substring',
    label: 'Text the answer must contain',
    hint: 'Leave empty to accept any answer',
    wide: true,
  },
] as const

export function MoreOptions({ form }: { form: MonitorFormApi }) {
  const { errors } = form.formState
  const hasError = FIELDS.some(({ name }) => errors[name])
  return (
    <Collapsible.Root {...(hasError && { open: true })}>
      <Collapsible.Trigger className="group flex items-center gap-1.5 font-medium text-link">
        <ChevronRight className="size-4 transition-transform group-data-panel-open:rotate-90" />
        More options
      </Collapsible.Trigger>
      <Collapsible.Panel keepMounted className="grid gap-4 pt-4 sm:grid-cols-2 [&[hidden]]:hidden">
        {FIELDS.map(({ name, label, ...field }) => (
          <div key={name} className={cn('wide' in field && 'sm:col-span-2')}>
            <TextField
              label={label}
              hint={'hint' in field ? field.hint : undefined}
              inputMode={'numeric' in field ? 'numeric' : undefined}
              error={errors[name]?.message}
              {...form.register(name)}
            />
          </div>
        ))}
      </Collapsible.Panel>
    </Collapsible.Root>
  )
}
