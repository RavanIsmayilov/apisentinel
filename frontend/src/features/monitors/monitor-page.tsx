import { useIncidents, useUnresolvedIncidents } from '@/features/incidents/api'
import { IncidentTable } from '@/features/incidents/incident-table'
import { useNow } from '@/shared/lib/live'
import { formatDuration, formatInterval } from '@/shared/lib/time'
import { Card } from '@/shared/ui/card'
import { Page } from '@/shared/ui/page'
import { PagedList } from '@/shared/ui/paged-list'
import { QueryBoundary } from '@/shared/ui/query-boundary'
import { useMonitor } from './api'
import { ChecksCard } from './checks-card'
import { MonitorActions } from './monitor-actions'
import { StateLabel } from './monitor-state'
import type { Range } from './ranges'
import { ResponseCard } from './response-card'
import type { Monitor } from './types'

interface MonitorPageProps {
  monitorId: string
  range: Range
  onRangeChange: (range: Range) => void
  onRemoved: () => void
}

function MonitorSummary({ monitor }: { monitor: Monitor }) {
  const now = useNow()
  const incident = useUnresolvedIncidents().find(({ monitor_id }) => monitor_id === monitor.id)
  const suffix =
    monitor.current_state === 'down' && incident
      ? ` for ${formatDuration(now - Date.parse(incident.opened_at))}`
      : ''
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
      <StateLabel state={monitor.current_state} suffix={suffix} />
      <span className="break-all">
        {monitor.http_method} {monitor.target_url}
      </span>
      <span>every {formatInterval(monitor.interval_seconds)}</span>
    </div>
  )
}

const MonitorIncidents = ({ monitorId }: { monitorId: string }) => (
  <Card title="Incidents">
    <PagedList
      query={useIncidents(undefined, monitorId)}
      empty={<p>This monitor has not had an incident.</p>}
    >
      {(incidents) => <IncidentTable incidents={incidents} />}
    </PagedList>
  </Card>
)

export const MonitorPage = ({ monitorId, onRemoved, ...response }: MonitorPageProps) => (
  <QueryBoundary query={useMonitor(monitorId)}>
    {(monitor) => (
      <Page
        title={monitor.name}
        description={<MonitorSummary monitor={monitor} />}
        actions={<MonitorActions monitor={monitor} onRemoved={onRemoved} />}
      >
        <ResponseCard monitorId={monitorId} {...response} />
        <MonitorIncidents monitorId={monitorId} />
        <ChecksCard monitorId={monitorId} />
      </Page>
    )}
  </QueryBoundary>
)
