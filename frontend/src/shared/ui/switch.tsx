import { Switch as BaseSwitch } from '@base-ui/react/switch'

interface SwitchProps {
  label: string
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}

export const Switch = ({ label, checked, disabled, onChange }: SwitchProps) => (
  <BaseSwitch.Root
    aria-label={label}
    checked={checked}
    disabled={disabled}
    onCheckedChange={onChange}
    className="flex h-6 w-10 cursor-pointer rounded-full bg-empty p-0.5 transition-colors data-checked:bg-brand data-disabled:cursor-not-allowed data-disabled:opacity-45"
  >
    <BaseSwitch.Thumb className="size-5 rounded-full bg-white transition-transform data-checked:translate-x-4" />
  </BaseSwitch.Root>
)
