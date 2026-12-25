import { Link } from '@tanstack/react-router'
import { useMonitorNames } from '@/features/monitors/api'
import { useMemberNames } from '@/features/team/api'
import { usePages } from '@/shared/api/page'
import { formatExact } from '@/shared/lib/time'
import { Card } from '@/shared/ui/card'
import { type Column, DataTable } from '@/shared/ui/data-table'
import { Page } from '@/shared/ui/page'
import { PagedList } from '@/shared/ui/paged-list'
import { describeAction } from './actions'

interface AuditLog {
  id: string
  actor_id: string | null
  action: string
  entity_type: string
  entity_id: string | null
  created_at: string
}

const linkClass = 'text-link underline-offset-4 hover:underline'

function Subject({ entity_type, entity_id, action }: AuditLog) {
  const nameOf = useMonitorNames()
  if (!entity_id || action.endsWith('.deleted')) return null
  if (entity_type === 'monitor') {
    return (
      <Link to="/monitors/$monitorId" params={{ monitorId: entity_id }} className={linkClass}>
        {nameOf(entity_id)}
      </Link>
    )
  }
  if (entity_type !== 'incident') return null
  return (
    <Link to="/incidents/$incidentId" params={{ incidentId: entity_id }} className={linkClass}>
      Open the incident
    </Link>
  )
}

const columnsFor = (nameOf: (userId: string) => string): Column<AuditLog>[] => [
  {
    header: 'Time',
    className: 'md:w-48 max-md:order-last max-md:w-full max-md:text-sm max-md:text-muted',
    cell: ({ created_at }) => formatExact(created_at),
  },
  {
    header: 'Person',
    className: 'md:w-52 font-medium text-ink',
    cell: ({ actor_id }) => (actor_id ? nameOf(actor_id) : 'APISentinel'),
  },
  {
    header: 'Action',
    cell: (log) => (
      <span className="flex flex-wrap gap-x-3">
        {describeAction(log.action)}
        <Subject {...log} />
      </span>
    ),
  },
]

export function ActivityPage() {
  const nameOf = useMemberNames()
  const logs = usePages<AuditLog>(['activity'], '/audit-logs')
  return (
    <Page title="Activity" description="Who changed what in this team.">
      <Card>
        <PagedList query={logs} empty={<p>Nothing has changed yet.</p>}>
          {(rows) => (
            <DataTable
              label="Activity"
              rows={rows}
              rowKey={({ id }) => id}
              columns={columnsFor(nameOf)}
            />
          )}
        </PagedList>
      </Card>
    </Page>
  )
}
