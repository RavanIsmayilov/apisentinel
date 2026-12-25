import type { Session, Tokens, Workspace } from '@/shared/api/session'
import { Problem } from '../problem'
import type { Routes } from '../request'
import { incidentRoutes } from './incidents'
import { monitorRoutes } from './monitors'
import { serverRoutes } from './server'
import { settingsRoutes } from './settings'
import { teamRoutes } from './team'

const WORKSPACE: Workspace = { id: 'demo', name: 'Silk Road Travel', role: 'owner' }

const TOKENS: Tokens = { access_token: 'demo', refresh_token: 'demo' }

export const DEMO_SESSION: Session = { ...TOKENS, workspace: WORKSPACE }

const ACCOUNT_ROUTES: Routes = {
  'POST /auth/register': () => ({}),
  'POST /auth/login': () => TOKENS,
  'POST /auth/logout': () => ({}),
  'GET /workspaces': () => [WORKSPACE],
  'POST /workspaces': () => WORKSPACE,
}

const WORKSPACE_ROUTES: Routes = {
  ...monitorRoutes,
  ...incidentRoutes,
  ...settingsRoutes,
  ...teamRoutes,
  ...serverRoutes,
}

const inWorkspace = (route: string) => route.replace(' ', ` /workspaces/${WORKSPACE.id}`)

const patternOf = (route: string) => new RegExp(`^${route.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`)

const PATTERNS = [
  ...Object.entries(ACCOUNT_ROUTES),
  ...Object.entries(WORKSPACE_ROUTES).map(
    ([route, handler]) => [inWorkspace(route), handler] as const,
  ),
].map(([route, handler]) => ({ pattern: patternOf(route), handler }))

export function matchRoute(method: string, path: string) {
  for (const { pattern, handler } of PATTERNS) {
    const match = pattern.exec(`${method} ${path}`)
    if (match) return { handler, params: { ...match.groups } }
  }
  throw new Problem(404, 'there is no such address in the API')
}
