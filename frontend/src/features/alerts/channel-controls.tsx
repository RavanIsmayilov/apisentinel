import { DialogButton } from '@/shared/ui/dialog-button'
import { RemoveButton } from '@/shared/ui/remove-button'
import { Switch } from '@/shared/ui/switch'
import { useNotify } from '@/shared/ui/toaster'
import { useDeleteChannel, useToggleChannel } from './api'
import { Deliveries } from './deliveries'
import type { Channel } from './types'

interface ChannelProps {
  channel: Channel
}

export function ChannelSwitch({ channel, canEdit }: ChannelProps & { canEdit: boolean }) {
  const notify = useNotify()
  const toggle = useToggleChannel(channel.id)
  return (
    <Switch
      label={`Send alerts to ${channel.name}`}
      checked={toggle.isPending ? toggle.variables : channel.enabled}
      disabled={!canEdit}
      onChange={(enabled) => toggle.mutate(enabled, { onError: notify.error })}
    />
  )
}

export const DeliveriesButton = ({ channel }: ChannelProps) => (
  <DialogButton label="Sent alerts" title={`Alerts sent to ${channel.name}`} variant="secondary">
    {() => <Deliveries channelId={channel.id} />}
  </DialogButton>
)

export function DeleteChannel({ channel }: ChannelProps) {
  const remove = useDeleteChannel(channel.id)
  return (
    <RemoveButton
      label={`Delete ${channel.name}`}
      title={`Delete ${channel.name}?`}
      confirmLabel="Delete channel"
      busy={remove.isPending}
      error={remove.error}
      onConfirm={(close) => remove.mutate(undefined, { onSuccess: close })}
    >
      Monitors stop sending alerts to it, and the list of sent alerts is deleted.
    </RemoveButton>
  )
}
