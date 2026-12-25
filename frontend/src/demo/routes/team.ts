import type { Invitation, Member } from '@/features/team/types'
import type { Role } from '@/shared/api/session'
import { Problem } from '../problem'
import { type DemoRequest, find, pageOf, type Routes, record, removeFrom } from '../request'
import { iso, newId } from '../state'

const memberOf = (request: DemoRequest) => find(request.state.members, request, 'workspace member')

function requireOtherOwner({ state }: DemoRequest, member: Member) {
  const hasOther = state.members.some((other) => other !== member && other.role === 'owner')
  if (member.role === 'owner' && !hasOther) {
    throw new Problem(409, 'workspace must retain at least one owner')
  }
}

function invite(request: DemoRequest) {
  const { email, role } = request.body as Invitation
  const { members } = request.state
  if (members.some((member) => member.email === email)) {
    throw new Problem(409, 'user is already a member of this workspace')
  }
  const [name = email] = email.split('@')
  const id = newId()
  const member: Member = {
    id,
    user_id: id,
    email,
    role,
    full_name: name.charAt(0).toUpperCase() + name.slice(1),
    created_at: iso(request.now),
  }
  members.push(member)
  record(request, 'member.invited')
  return member
}

export const teamRoutes: Routes = {
  'GET /members': ({ state }) => state.members,
  'POST /members': invite,
  'PATCH /members/:id': (request) => {
    const member = memberOf(request)
    const { role } = request.body as { role: Role }
    if (role !== 'owner') requireOtherOwner(request, member)
    member.role = role
    record(request, 'member.role_updated')
    return member
  },
  'DELETE /members/:id': (request) => {
    const member = memberOf(request)
    requireOtherOwner(request, member)
    removeFrom(request.state.members, member)
    record(request, 'member.removed')
  },
  'GET /audit-logs': ({ state, query }) => pageOf(state.log, query),
}
