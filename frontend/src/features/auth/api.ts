import { publicRequest } from '@/shared/api/http'
import { type Tokens, type Workspace, writeSession } from '@/shared/api/session'

export interface Credentials {
  email: string
  password: string
}

interface Registration extends Credentials {
  full_name: string
}

const SLUG_LENGTH = 40

const login = (credentials: Credentials) =>
  publicRequest<Tokens>('/auth/login', { method: 'POST', body: credentials })

const bearer = ({ access_token }: Tokens) => ({ Authorization: `Bearer ${access_token}` })

const slugify = (name: string) => {
  const base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, SLUG_LENGTH)
    .replace(/^-|-$/g, '')
  return `${base || 'team'}-${crypto.randomUUID().slice(0, 6)}`
}

const openWorkspace = ({ access_token, refresh_token }: Tokens, { id, name, role }: Workspace) =>
  writeSession({ access_token, refresh_token, workspace: { id, name, role } })

export async function signIn(credentials: Credentials) {
  const tokens = await login(credentials)
  const [workspace] = await publicRequest<Workspace[]>('/workspaces', { headers: bearer(tokens) })
  if (!workspace) return 'needs-workspace' as const
  openWorkspace(tokens, workspace)
  return 'signed-in' as const
}

export async function createWorkspace(credentials: Credentials, name: string) {
  const tokens = await login(credentials)
  const workspace = await publicRequest<Workspace>('/workspaces', {
    method: 'POST',
    headers: bearer(tokens),
    body: { name, slug: slugify(name) },
  })
  openWorkspace(tokens, workspace)
}

export const register = (registration: Registration) =>
  publicRequest('/auth/register', { method: 'POST', body: registration })

export async function signOut(refreshToken: string) {
  writeSession(null)
  await publicRequest('/auth/logout', { method: 'POST', body: { refresh_token: refreshToken } })
}
