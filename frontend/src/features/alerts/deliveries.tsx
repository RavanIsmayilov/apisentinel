import { formatDateTime } from '@/shared/lib/time'
import { countOf } from '@/shared/lib/words'
import { Badge, type Tone } from '@/shared/ui/badge'
import { PagedList } from '@/shared/ui/paged-list'
import { useDeliveries } from './api'
import type { AlertEvent, Delivery, DeliveryStatus } from './types'

const EVENTS: Record<AlertEvent, string> = {
  monitor_down: 'Monitor went down',
  monitor_degraded: 'Monitor got slow',
  monitor_recovered: 'Monitor answers again',
  incident_acknowledged: 'Incident acknowledged',
  incident_resolved: 'Incident resolved',
}

const STATUSES: Record<DeliveryStatus, { label: string; tone: Tone }> = {
  pending: { label: 'Sending', tone: 'plain' },
  succeeded: { label: 'Delivered', tone: 'good' },
  failed: { label: 'Trying again', tone: 'warn' },
  exhausted: { label: 'Not delivered', tone: 'bad' },
}

function DeliveryRow({ delivery }: { delivery: Delivery }) {
  const { status, attempt_count, last_attempted_at, last_response_status, last_error } = delivery
  const answer = last_response_status ? `answered ${last_response_status}` : last_error
  return (
    <li className="flex items-start justify-between gap-4 border-t border-rule py-3 first:border-0">
      <div className="min-w-0">
        <p className="font-medium text-ink">{EVENTS[delivery.event_type]}</p>
        <p className="text-sm break-words text-muted">
          {last_attempted_at && `${formatDateTime(last_attempted_at)}, `}
          {countOf(attempt_count, 'attempt')}
          {answer && `, ${answer}`}
        </p>
      </div>
      <Badge tone={STATUSES[status].tone}>{STATUSES[status].label}</Badge>
    </li>
  )
}

export const Deliveries = ({ channelId }: { channelId: string }) => (
  <PagedList query={useDeliveries(channelId)} empty={<p>No alert has been sent here yet.</p>}>
    {(deliveries) => (
      <ul>
        {deliveries.map((delivery) => (
          <DeliveryRow key={delivery.id} delivery={delivery} />
        ))}
      </ul>
    )}
  </PagedList>
)
