import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox'
import { Field } from '@base-ui/react/field'
import { Check } from 'lucide-react'

interface CheckboxProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

export const Checkbox = ({ label, checked, onChange }: CheckboxProps) => (
  <Field.Root>
    <Field.Label className="flex w-fit cursor-pointer items-center gap-2.5 text-soft">
      <BaseCheckbox.Root
        checked={checked}
        onCheckedChange={onChange}
        className="grid size-5 place-items-center rounded-md border border-edge bg-canvas transition-colors hover:border-muted data-checked:border-brand data-checked:bg-brand"
      >
        <BaseCheckbox.Indicator>
          <Check className="size-3.5 stroke-3 text-white" />
        </BaseCheckbox.Indicator>
      </BaseCheckbox.Root>
      {label}
    </Field.Label>
  </Field.Root>
)
