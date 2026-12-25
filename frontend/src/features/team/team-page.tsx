import { useCan } from '@/shared/api/session'
import { Card } from '@/shared/ui/card'
import { type Column, DataTable } from '@/shared/ui/data-table'
import { DialogButton } from '@/shared/ui/dialog-button'
import { Page } from '@/shared/ui/page'
import { QueryBoundary } from '@/shared/ui/query-boundary'
import { useMembers } from './api'
import { InviteForm } from './invite-form'
import { RemoveMember, RoleSelect } from './member-controls'
import { ROLE_LABELS } from './roles'
import type { Member } from './types'

const PERSON: Column<Member> = {
  header: 'Person',
  className: 'max-md:w-full',
  cell: ({ full_name, email }) => (
    <>
      <span className="block font-medium text-ink">{full_name}</span>
      <span className="block text-[13px] break-all text-muted">{email}</span>
    </>
  ),
}

const READ_ONLY: Column<Member>[] = [
  PERSON,
  { header: 'Role', className: 'md:w-60', cell: ({ role }) => ROLE_LABELS[role] },
]

const MANAGED: Column<Member>[] = [
  PERSON,
  {
    header: 'Role',
    className: 'md:w-60 max-md:w-full max-md:pt-2',
    cell: (member) => (
      <div className="flex items-center gap-2">
        <RoleSelect member={member} />
        <RemoveMember member={member} />
      </div>
    ),
  },
]

export function TeamPage() {
  const canInvite = useCan('admin')
  const canManage = useCan('owner')
  return (
    <Page
      title="Team"
      actions={
        canInvite && (
          <DialogButton label="Add a person" title="Add a person">
            {(close) => <InviteForm onDone={close} />}
          </DialogButton>
        )
      }
    >
      <Card>
        <QueryBoundary query={useMembers()}>
          {(members) => (
            <DataTable
              label="Team"
              rows={members}
              rowKey={({ id }) => id}
              columns={canManage ? MANAGED : READ_ONLY}
            />
          )}
        </QueryBoundary>
      </Card>
    </Page>
  )
}
