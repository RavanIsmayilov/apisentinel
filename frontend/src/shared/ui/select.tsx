import { Select as BaseSelect } from '@base-ui/react/select'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/shared/lib/cn'
import { popupClass, popupItemClass } from './popup'

export interface SelectOption<T extends string> {
  value: T
  label: string
}

interface SelectProps<T extends string> {
  label: string
  options: SelectOption<T>[]
  value: T | null
  onChange: (value: T) => void
  placeholder?: string
  hideLabel?: boolean
  className?: string
}

export const Select = <T extends string>({
  label,
  options,
  value,
  onChange,
  placeholder,
  hideLabel = false,
  className,
}: SelectProps<T>) => (
  <div className={cn('grid gap-1.5', className)}>
    <BaseSelect.Root
      items={options}
      value={value}
      onValueChange={(next) => next !== null && onChange(next as T)}
    >
      <BaseSelect.Label className={cn('font-medium text-soft', hideLabel && 'sr-only')}>
        {label}
      </BaseSelect.Label>
      <BaseSelect.Trigger className="flex h-11 w-full items-center justify-between gap-3 rounded-control border border-edge bg-canvas px-3.5 text-ink transition-colors hover:border-muted">
        <BaseSelect.Value
          placeholder={placeholder}
          className="truncate data-placeholder:text-muted"
        />
        <BaseSelect.Icon>
          <ChevronDown className="size-4 text-muted" />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner sideOffset={6} alignItemWithTrigger={false} className="z-50">
          <BaseSelect.Popup className={cn(popupClass, 'min-w-(--anchor-width)')}>
            <BaseSelect.List className="max-h-72 overflow-y-auto">
              {options.map((option) => (
                <BaseSelect.Item key={option.value} value={option.value} className={popupItemClass}>
                  <BaseSelect.ItemText>{option.label}</BaseSelect.ItemText>
                  <BaseSelect.ItemIndicator>
                    <Check className="size-4 text-link" />
                  </BaseSelect.ItemIndicator>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  </div>
)
