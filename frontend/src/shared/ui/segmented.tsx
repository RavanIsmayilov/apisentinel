import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import type { SelectOption } from './select'

interface SegmentedProps<T extends string> {
  label: string
  options: readonly SelectOption<T>[]
  value: T
  onChange: (value: T) => void
}

export const Segmented = <T extends string>({
  label,
  options,
  value,
  onChange,
}: SegmentedProps<T>) => (
  <ToggleGroup
    aria-label={label}
    value={[value]}
    onValueChange={([next]) => next && onChange(next as T)}
    className="flex rounded-full bg-raised p-1"
  >
    {options.map((option) => (
      <Toggle
        key={option.value}
        value={option.value}
        className="rounded-full px-3.5 py-1 text-sm font-medium transition-colors hover:text-ink data-pressed:bg-edge data-pressed:text-ink"
      >
        {option.label}
      </Toggle>
    ))}
  </ToggleGroup>
)
