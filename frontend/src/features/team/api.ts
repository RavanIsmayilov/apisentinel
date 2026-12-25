import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import type { Role } from '@/shared/api/session'
import { inWorkspace, useWorkspaceMutation } from '@/shared/api/workspace'
import type { Invitation, Member } from './types'

export const useMembers = () =>
  useQuery({
    queryKey: ['members'],
    queryFn: ({ signal }) => inWorkspace<Member[]>('/members', { signal }),
  })

export function useMemberNames() {
  const { data } = useMembers()
  return useMemo(() => {
    const names = new Map(data?.map(({ user_id, full_name }) => [user_id, full_name]))
    return (userId: string) => names.get(userId) ?? 'A former member'
  }, [data])
}

export const useInvite = () =>
  useWorkspaceMutation((invitation: Invitation) =>
    inWorkspace<Member>('/members', { method: 'POST', body: invitation }),
  )

export const useChangeRole = (memberId: string) =>
  useWorkspaceMutation((role: Role) =>
    inWorkspace<Member>(`/members/${memberId}`, { method: 'PATCH', body: { role } }),
  )

export const useRemoveMember = (memberId: string) =>
  useWorkspaceMutation(() => inWorkspace(`/members/${memberId}`, { method: 'DELETE' }))
