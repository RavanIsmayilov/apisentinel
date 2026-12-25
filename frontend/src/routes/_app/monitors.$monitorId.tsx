import { createFileRoute } from '@tanstack/react-router'
import { MonitorPage } from '@/features/monitors/monitor-page'
import { isRange, type Range } from '@/features/monitors/ranges'

export const Route = createFileRoute('/_app/monitors/$monitorId')({
  validateSearch: ({ range }): { range?: Range } => (isRange(range) ? { range } : {}),
  component: MonitorRoute,
})

function MonitorRoute() {
  const { monitorId } = Route.useParams()
  const { range = 'last_24_hours' } = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <MonitorPage
      key={monitorId}
      monitorId={monitorId}
      range={range}
      onRangeChange={(next) => navigate({ search: { range: next }, replace: true })}
      onRemoved={() => navigate({ to: '/' })}
    />
  )
}
