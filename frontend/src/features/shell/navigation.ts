import type { LinkProps } from '@tanstack/react-router'
import { outranks, type Role } from '@/shared/api/session'

interface NavItem {
  to: LinkProps['to']
  label: string
  minimumRole: Role
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Monitors', minimumRole: 'viewer' },
  { to: '/incidents', label: 'Incidents', minimumRole: 'viewer' },
  { to: '/maintenance', label: 'Maintenance', minimumRole: 'viewer' },
  { to: '/alerts', label: 'Alerts', minimumRole: 'viewer' },
  { to: '/team', label: 'Team', minimumRole: 'viewer' },
  { to: '/activity', label: 'Activity', minimumRole: 'admin' },
]

export const navigationFor = (role: Role) =>
  NAV_ITEMS.filter(({ minimumRole }) => outranks(role, minimumRole))

export const isInSection = (to: LinkProps['to'], pathname: string) =>
  to === '/'
    ? pathname === '/' || pathname.startsWith('/monitors')
    : pathname.startsWith(String(to))
