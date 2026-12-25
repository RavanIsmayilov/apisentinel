import { RemoveButton } from '@/shared/ui/remove-button'
import { Select } from '@/shared/ui/select'
import { useNotify } from '@/shared/ui/toaster'
import { useChangeRole, useRemoveMember } from './api'
import { roleOptions } from './roles'
import type { Member } from './types'

export function RoleSelect({ member }: { member: Member }) {
  const notify = useNotify()
  const changeRole = useChangeRole(member.id)
  return (
    <Select
      label={`Role of ${member.full_name}`}
      hideLabel
      className="w-36"
      options={roleOptions('owner')}
      value={changeRole.isPending ? changeRole.variables : member.role}
      onChange={(role) =>
        role !== member.role && changeRole.mutate(role, { onError: notify.error })
      }
    />
  )
}

export function RemoveMember({ member }: { member: Member }) {
  const remove = useRemoveMember(member.id)
  return (
    <RemoveButton
      label={`Remove ${member.full_name}`}
      title={`Remove ${member.full_name}?`}
      confirmLabel="Remove"
      busy={remove.isPending}
      error={remove.error}
      onConfirm={(close) => remove.mutate(undefined, { onSuccess: close })}
    >
      The account stays, but it cannot open this team any more.
    </RemoveButton>
  )
}
