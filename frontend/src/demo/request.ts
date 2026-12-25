import type { Page } from '@/shared/api/page'
import { Problem } from './problem'
import { DEMO_USER_ID } from './sample/team'
import { type DemoState, iso, newId } from './state'

export interface DemoRequest {
  state: DemoState
  now: number
  params: Record<string, string>
  query: URLSearchParams
  body: unknown
}

export type Routes = Record<string, (request: DemoRequest) => unknown>

export function pageOf<T>(rows: T[], query: URLSearchParams): Page<T> {
  const page_size = Number(query.get('page_size') ?? 20)
  const page = Number(query.get('page') ?? 1)
  return {
    items: rows.slice((page - 1) * page_size, page * page_size),
    total: rows.length,
    page,
    page_size,
  }
}

export function find<T extends { id: string }>(rows: T[], { params }: DemoRequest, noun: string) {
  const row = rows.find(({ id }) => id === params.id)
  if (!row) throw new Problem(404, `${noun} not found`)
  return row
}

export function removeFrom<T extends { id: string }>(rows: T[], row: T) {
  rows.splice(rows.indexOf(row), 1)
}

export function record(
  { state, now }: DemoRequest,
  action: string,
  entity_id: string | null = null,
) {
  const [entity_type = ''] = action.split('.')
  state.log.unshift({
    id: newId(),
    actor_id: DEMO_USER_ID,
    action,
    entity_type,
    entity_id,
    created_at: iso(now),
  })
}
