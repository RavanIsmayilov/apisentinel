import { useCan } from '@/shared/api/session'
import { Card } from '@/shared/ui/card'
import { DialogButton } from '@/shared/ui/dialog-button'
import { EmptyState } from '@/shared/ui/empty-state'
import { Page } from '@/shared/ui/page'
import { PagedList } from '@/shared/ui/paged-list'
import { useWindows } from './api'
import { WindowForm } from './form/window-form'
import { WindowTable } from './window-table'

const PlanMaintenance = () => (
  <DialogButton label="Plan maintenance" title="Plan maintenance">
    {(close) => <WindowForm onDone={close} />}
  </DialogButton>
)

export function MaintenancePage() {
  const canEdit = useCan('editor')
  const windows = useWindows()
  const isEmpty = !windows.data?.total
  return (
    <Page
      title="Maintenance"
      description="Checks keep running, but a failure at that time does not open an incident."
      actions={canEdit && !isEmpty && <PlanMaintenance />}
    >
      <Card>
        <PagedList
          query={windows}
          empty={
            <EmptyState title="No maintenance planned" action={canEdit && <PlanMaintenance />}>
              Plan it before an upgrade, so that nobody is woken up by an outage you expect.
            </EmptyState>
          }
        >
          {(rows) => <WindowTable windows={rows} />}
        </PagedList>
      </Card>
    </Page>
  )
}
