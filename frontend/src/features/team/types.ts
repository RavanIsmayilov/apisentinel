import type { Role } from '@/shared/api/session'

export interface Member {
  id: string
  user_id: string
  email: string
  full_name: string
  role: Role
  created_at: string
}

export interface Invitation {
  email: string
  role: Role
}
