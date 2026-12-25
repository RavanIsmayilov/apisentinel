import { Link } from '@tanstack/react-router'
import { useMonitorNames } from '@/features/monitors/api'
import { RunCheckButton } from '@/features/monitors/run-check-button'
import { useMemberNames } from '@/features/team/api'
import { useCan } from '@/shared/api/session'
import { useNow } from '@/shared/lib/live'
import { formatDateTime } from '@/shared/lib/time'
import { buttonClass } from '@/shared/ui/button'
import { Card } from '@/shared/ui/card'
import { Page } from '@/shared/ui/page'
import { QueryBoundary } from '@/shared/ui/query-boundary'
import { AcknowledgeButton } from './acknowledge-button'
import { useIncident } from './api'
import { durationOf } from './duration'
import { IncidentEvents } from './incident-events'
import { IncidentStatusBadge } from './incident-status'
import { ResolveButton } from './resolve-button'
import type { Incident } from './types'

function IncidentActions({ incident }: { incident: Incident }) {
  const canEdit = useCan('editor')
  const isOngoing = incident.status !== 'resolved'
  return (
    <>
      {canEdit && incident.status === 'open' && <AcknowledgeButton incident={incident} />}
      {canEdit && isOngoing && <ResolveButton incident={incident} />}
      {canEdit && isOngoing && <RunCheckButton monitorId={incident.monitor_id} />}
      <Link
        to="/monitors/$monitorId"
        params={{ monitorId: incident.monitor_id }}
        className={buttonClass({ variant: 'quiet' })}
      >
        Open the monitor
      </Link>
    </>
  )
}

function IncidentSummary({ incident }: { incident: Incident }) {
  const duration = durationOf(incident, useNow())
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <IncidentStatusBadge status={incident.status} />
      <span>Started {formatDateTime(incident.opened_at)}</span>
      <span>{incident.resolved_at ? `lasted ${duration}` : `${duration} so far`}</span>
    </div>
  )
}

export function IncidentPage({ incidentId }: { incidentId: string }) {
  const nameOf = useMonitorNames()
  const memberNameOf = useMemberNames()
  return (
    <QueryBoundary query={useIncident(incidentId)}>
      {(incident) => (
        <Page
          title={`${nameOf(incident.monitor_id)} went down`}
          description={<IncidentSummary incident={incident} />}
          actions={<IncidentActions incident={incident} />}
        >
          <Card title="What happened">
            <IncidentEvents
              events={incident.events}
              acknowledgedBy={
                incident.acknowledged_by_id ? memberNameOf(incident.acknowledged_by_id) : undefined
              }
            />
          </Card>
        </Page>
      )}
    </QueryBoundary>
  )
}
