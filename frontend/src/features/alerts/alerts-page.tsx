import { useCan } from '@/shared/api/session'
import { Card } from '@/shared/ui/card'
import { type Column, DataTable } from '@/shared/ui/data-table'
import { DialogButton } from '@/shared/ui/dialog-button'
import { EmptyState } from '@/shared/ui/empty-state'
import { Page } from '@/shared/ui/page'
import { QueryBoundary } from '@/shared/ui/query-boundary'
import { useChannels } from './api'
import { ChannelSwitch, DeleteChannel, DeliveriesButton } from './channel-controls'
import { ChannelForm } from './channel-form'
import type { Channel } from './types'

const columnsFor = (canEdit: boolean): Column<Channel>[] => [
  {
    header: 'Channel',
    className: 'max-md:min-w-0 max-md:flex-1',
    cell: ({ name, webhook_url }) => (
      <>
        <span className="block font-medium text-ink">{name}</span>
        <span className="block text-[13px] break-all text-muted">{webhook_url}</span>
      </>
    ),
  },
  {
    header: 'On',
    className: 'md:w-20',
    cell: (channel) => <ChannelSwitch channel={channel} canEdit={canEdit} />,
  },
  {
    header: 'Actions',
    className: 'md:w-52 md:text-right max-md:w-full max-md:pt-2',
    cell: (channel) => (
      <div className="flex items-center gap-2 md:justify-end">
        <DeliveriesButton channel={channel} />
        {canEdit && <DeleteChannel channel={channel} />}
      </div>
    ),
  },
]

const AddChannel = () => (
  <DialogButton label="Add a channel" title="Add a channel">
    {(close) => <ChannelForm onDone={close} />}
  </DialogButton>
)

export function AlertsPage() {
  const canEdit = useCan('admin')
  const channels = useChannels()
  return (
    <Page
      title="Alerts"
      description="Channels that hear about it when a monitor goes down and when it is back."
      actions={canEdit && Boolean(channels.data?.length) && <AddChannel />}
    >
      <Card>
        <QueryBoundary query={channels}>
          {(rows) =>
            rows.length ? (
              <DataTable
                label="Channels"
                rows={rows}
                rowKey={({ id }) => id}
                columns={columnsFor(canEdit)}
              />
            ) : (
              <EmptyState title="Nobody gets alerts yet" action={canEdit && <AddChannel />}>
                Add the address of a webhook, then choose it in the settings of a monitor.
              </EmptyState>
            )
          }
        </QueryBoundary>
      </Card>
    </Page>
  )
}
