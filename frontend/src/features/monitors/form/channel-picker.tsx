import { useChannels } from '@/features/alerts/api'
import { Checkbox } from '@/shared/ui/checkbox'

interface ChannelPickerProps {
  value: string[]
  onChange: (channelIds: string[]) => void
}

export function ChannelPicker({ value, onChange }: ChannelPickerProps) {
  const { data: channels = [] } = useChannels()
  if (channels.length === 0) return null
  const toggle = (id: string, checked: boolean) =>
    onChange(checked ? [...value, id] : value.filter((channelId) => channelId !== id))
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 font-medium text-soft">Send alerts to</legend>
      {channels.map(({ id, name }) => (
        <Checkbox
          key={id}
          label={name}
          checked={value.includes(id)}
          onChange={(checked) => toggle(id, checked)}
        />
      ))}
    </fieldset>
  )
}
