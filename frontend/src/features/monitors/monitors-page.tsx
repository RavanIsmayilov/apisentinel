import { useUnresolvedIncidents } from '@/features/incidents/api'
import { useCan, useWorkspace } from '@/shared/api/session'
import { Card } from '@/shared/ui/card'
import { DialogButton } from '@/shared/ui/dialog-button'
import { EmptyState } from '@/shared/ui/empty-state'
import { Page } from '@/shared/ui/page'
import { QueryBoundary } from '@/shared/ui/query-boundary'
import { useMonitors, useTimeline } from './api'
import { CalmPanel } from './calm-panel'
import { CreateMonitorForm } from './create-monitor-form'
import { bySeverity } from './monitor-state'
import { MonitorTable } from './monitor-table'
import { TroublePanel } from './trouble-panel'
import type { Monitor } from './types'

const AddMonitor = () => (
  <DialogButton label="Add a monitor" title="Add a monitor">
    {(close) => <CreateMonitorForm onDone={close} />}
  </DialogButton>
)

const needsAttention = ({ current_state }: Monitor) =>
  current_state === 'down' || current_state === 'degraded'

function MonitorsOverview({ monitors }: { monitors: Monitor[] }) {
  const { data: timeline } = useTimeline()
  const incidents = useUnresolvedIncidents()
  const [worst] = monitors.filter(needsAttention).toSorted(bySeverity)
  const isCalm = monitors.some(({ current_state }) => current_state === 'up')
  return (
    <>
      {worst && (
        <TroublePanel
          key={worst.id}
          monitor={worst}
          timeline={timeline}
          incident={incidents.find(({ monitor_id }) => monitor_id === worst.id)}
        />
      )}
      {!worst && isCalm && <CalmPanel />}
      <Card className="pb-1 sm:pb-1">
        <MonitorTable monitors={monitors} timeline={timeline} />
      </Card>
    </>
  )
}

const NoMonitors = ({ canAdd }: { canAdd: boolean }) => (
  <Card>
    <EmptyState title="Nothing is watched yet" action={canAdd && <AddMonitor />}>
      Give the address of an API or a site. APISentinel asks it for an answer again and again, and
      opens an incident when it stops answering.
    </EmptyState>
  </Card>
)

export function MonitorsPage() {
  const { name } = useWorkspace()
  const canAdd = useCan('editor')
  const monitors = useMonitors()
  return (
    <Page title={name} actions={canAdd && Boolean(monitors.data?.length) && <AddMonitor />}>
      <QueryBoundary query={monitors}>
        {(rows) =>
          rows.length ? <MonitorsOverview monitors={rows} /> : <NoMonitors canAdd={canAdd} />
        }
      </QueryBoundary>
    </Page>
  )
}
