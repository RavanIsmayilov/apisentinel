import { formatMs } from '@/shared/lib/numbers'
import { formatExact } from '@/shared/lib/time'
import { Badge } from '@/shared/ui/badge'
import { Card } from '@/shared/ui/card'
import { type Column, DataTable } from '@/shared/ui/data-table'
import { PagedList } from '@/shared/ui/paged-list'
import { useChecks } from './api'
import { describeCheck, toneOf } from './check-result'
import type { Check } from './types'

const COLUMNS: Column<Check>[] = [
  { header: 'Time', className: 'md:w-52', cell: ({ started_at }) => formatExact(started_at) },
  {
    header: 'Result',
    cell: (check) => (
      <span className="flex flex-wrap items-center gap-2">
        <Badge tone={toneOf(check)}>{describeCheck(check)}</Badge>
        {check.during_maintenance && <Badge tone="plain">Maintenance</Badge>}
      </span>
    ),
  },
  {
    header: 'Response',
    className: 'text-right text-soft max-md:ml-auto',
    cell: ({ duration_ms }) => formatMs(duration_ms),
  },
]

export const ChecksCard = ({ monitorId }: { monitorId: string }) => (
  <Card title="Checks">
    <PagedList query={useChecks(monitorId)} empty={<p>The first check has not run yet.</p>}>
      {(checks) => (
        <DataTable label="Checks" rows={checks} rowKey={({ id }) => id} columns={COLUMNS} />
      )}
    </PagedList>
  </Card>
)
