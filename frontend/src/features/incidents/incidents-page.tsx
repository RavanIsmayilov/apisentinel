import { useState } from 'react'
import { useMonitorNames } from '@/features/monitors/api'
import { Card } from '@/shared/ui/card'
import { EmptyState } from '@/shared/ui/empty-state'
import { Page } from '@/shared/ui/page'
import { PagedList } from '@/shared/ui/paged-list'
import { Segmented } from '@/shared/ui/segmented'
import { useIncidents } from './api'
import { statusLabel } from './incident-status'
import { IncidentTable } from './incident-table'
import { INCIDENT_STATUSES, type IncidentStatus } from './types'

type Filter = IncidentStatus | 'all'

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  ...INCIDENT_STATUSES.map((status) => ({ value: status, label: statusLabel(status) })),
]

const NoIncidents = ({ filter }: { filter: Filter }) =>
  filter === 'all' ? (
    <EmptyState title="No incidents yet">
      An incident opens when a monitor fails several checks in a row, and closes when it answers
      again.
    </EmptyState>
  ) : (
    <p>There are no incidents with this status.</p>
  )

export function IncidentsPage() {
  const [filter, setFilter] = useState<Filter>('all')
  const nameOf = useMonitorNames()
  const incidents = useIncidents(filter === 'all' ? undefined : filter)
  return (
    <Page
      title="Incidents"
      actions={<Segmented label="Status" options={FILTERS} value={filter} onChange={setFilter} />}
    >
      <Card>
        <PagedList query={incidents} empty={<NoIncidents filter={filter} />}>
          {(rows) => <IncidentTable incidents={rows} nameOf={nameOf} />}
        </PagedList>
      </Card>
    </Page>
  )
}
