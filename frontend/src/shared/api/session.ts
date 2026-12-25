import { useSyncExternalStore } from 'react'

export const ROLES = ['owner', 'admin', 'editor', 'viewer'] as const

export type Role = (typeof ROLES)[number]

export interface Tokens {
  access_token: string
  refresh_token: string
}

export interface Workspace {
  id: string
  name: string
  role: Role
}

export interface Session extends Tokens {
  workspace: Workspace
}

const STORAGE_KEY = 'apisentinel.session'
const listeners = new Set<() => void>()

let cachedText: string | null = null
let cachedSession: Session | null = null

export function readSession(): Session | null {
  const text = localStorage.getItem(STORAGE_KEY)
  if (text !== cachedText) {
    cachedText = text
    cachedSession = text ? (JSON.parse(text) as Session) : null
  }
  return cachedSession
}

export function writeSession(session: Session | null) {
  if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
  else localStorage.removeItem(STORAGE_KEY)
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

export const useSession = () => useSyncExternalStore(subscribe, readSession)

export function useWorkspace(): Workspace {
  const session = useSession()
  if (!session) throw new Error('There is no open workspace')
  return session.workspace
}

export const outranks = (role: Role, minimum: Role) => ROLES.indexOf(role) <= ROLES.indexOf(minimum)

export function useCan(minimum: Role) {
  const session = useSession()
  return session !== null && outranks(session.workspace.role, minimum)
}
