import { outranks, ROLES, type Role } from '@/shared/api/session'

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Owner',
  admin: 'Admin',
  editor: 'Editor',
  viewer: 'Viewer',
}

export const ROLE_HINTS: Record<Role, string> = {
  owner: 'Can do everything, also change roles and remove people.',
  admin: 'Can also set up alerts, delete monitors and invite people.',
  editor: 'Can add monitors, plan maintenance and handle incidents.',
  viewer: 'Can look at everything and change nothing.',
}

export const roleOptions = (highest: Role) =>
  ROLES.filter((role) => outranks(highest, role)).map((role) => ({
    value: role,
    label: ROLE_LABELS[role],
  }))
