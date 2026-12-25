import { type Control, Controller, type Path } from 'react-hook-form'
import { Select, type SelectOption } from '@/shared/ui/select'
import type { WindowValues } from './schema'

interface ControlledSelectProps {
  control: Control<WindowValues>
  name: Path<WindowValues>
  label: string
  options: SelectOption<string>[]
}

export const ControlledSelect = ({ control, name, label, options }: ControlledSelectProps) => (
  <Controller
    control={control}
    name={name}
    render={({ field }) => (
      <Select label={label} options={options} value={field.value} onChange={field.onChange} />
    )}
  />
)
