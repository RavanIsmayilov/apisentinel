import { cn } from '@/shared/lib/cn'
import { formatExact } from '@/shared/lib/time'
import type { Tone } from '@/shared/ui/badge'
import { describeEvent } from './describe-event'
import type { IncidentEvent } from './types'

const DOTS: Record<Tone, string> = {
  good: 'bg-up',
  warn: 'bg-slow',
  bad: 'bg-down',
  plain: 'bg-muted',
}

interface IncidentEventsProps {
  events: IncidentEvent[]
  acknowledgedBy?: string
}

export const IncidentEvents = ({ events, acknowledgedBy }: IncidentEventsProps) => (
  <ol className="grid">
    {events.map((event) => {
      const { title, detail, tone } = describeEvent(event, acknowledgedBy)
      return (
        <li
          key={event.id}
          className="group relative grid grid-cols-[10px_minmax(0,1fr)] gap-x-4 pb-6 last:pb-0"
        >
          <span
            aria-hidden="true"
            className="absolute top-3 bottom-0 left-1 w-px translate-y-1.5 bg-edge group-last:hidden"
          />
          <span aria-hidden="true" className={cn('mt-1.5 size-2.5 rounded-full', DOTS[tone])} />
          <div>
            <p className="font-medium text-ink">{title}</p>
            {detail && <p className="mt-0.5 break-words text-soft">{detail}</p>}
            <time dateTime={event.created_at} className="text-sm text-muted">
              {formatExact(event.created_at)}
            </time>
          </div>
        </li>
      )
    })}
  </ol>
)
