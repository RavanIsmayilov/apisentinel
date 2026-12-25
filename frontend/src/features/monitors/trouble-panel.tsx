import { Link } from '@tanstack/react-router'
import { useChannels } from '@/features/alerts/api'
import { AcknowledgeButton } from '@/features/incidents/acknowledge-button'
import type { Incident } from '@/features/incidents/types'
import { LatencyChart } from '@/features/latency/latency-chart'
import { useCan } from '@/shared/api/session'
import { useNow } from '@/shared/lib/live'
import { formatDuration } from '@/shared/lib/time'
import { listOf } from '@/shared/lib/words'
import { buttonClass } from '@/shared/ui/button'
import { Card } from '@/shared/ui/card'
import { describeTrouble } from './diagnosis'
import { StateLabel } from './monitor-state'
import { RunCheckButton } from './run-check-button'
import { latestPart, timelineOf } from './timeline'
import type { Monitor, Timeline } from './types'

const RECENT_BUCKETS = 48

interface TroublePanelProps {
  monitor: Monitor
  incident?: Incident
  timeline?: Timeline
}

function useAlertSentence({ notification_channel_ids }: Monitor) {
  const { data: channels = [] } = useChannels()
  const names = channels
    .filter(({ id, enabled }) => enabled && notification_channel_ids.includes(id))
    .map(({ name }) => name)
  return names.length ? ` Alerts go to ${listOf(names)}.` : ' Nobody gets an alert about it.'
}

export function TroublePanel({ monitor, incident, timeline }: TroublePanelProps) {
  const now = useNow()
  const canEdit = useCan('editor')
  const alerts = useAlertSentence(monitor)
  const row = timelineOf(timeline, monitor.id)
  const downSince = monitor.current_state === 'down' ? incident?.opened_at : undefined
  const recent = timeline && row && latestPart(timeline, row, RECENT_BUCKETS)
  return (
    <Card className="grid items-center gap-x-9 gap-y-6 lg:grid-cols-[300px_minmax(0,1fr)]">
      <div>
        <StateLabel
          state={monitor.current_state}
          suffix={downSince && ` for ${formatDuration(now - Date.parse(downSince))}`}
        />
        <h2 className="mt-2.5 text-[26px] leading-tight">
          <Link
            to="/monitors/$monitorId"
            params={{ monitorId: monitor.id }}
            className="underline-offset-4 hover:underline"
          >
            {monitor.name}
          </Link>
        </h2>
        {timeline && row && (
          <p className="mt-3.5 text-soft">
            {describeTrouble({ monitor, timeline, row, downSince })}
            {alerts}
          </p>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          {canEdit && incident?.status === 'open' && <AcknowledgeButton incident={incident} />}
          {incident && incident.status !== 'open' && (
            <Link
              to="/incidents/$incidentId"
              params={{ incidentId: incident.id }}
              className={buttonClass({ variant: 'primary' })}
            >
              Open the incident
            </Link>
          )}
          {canEdit && <RunCheckButton monitorId={monitor.id} />}
        </div>
      </div>
      {recent && <LatencyChart {...recent} />}
    </Card>
  )
}
