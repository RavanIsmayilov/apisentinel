import { beforeEach, describe, expect, it } from 'vitest'
import type { Incident } from '@/features/incidents/types'
import type { Monitor, Timeline } from '@/features/monitors/types'
import type { Page } from '@/shared/api/page'
import { answer } from '.'
import { createSampleState } from './sample'
import type { DemoState } from './state'

const MINUTE = 60_000
const start = Date.UTC(2026, 11, 25, 12, 0)

let state: DemoState

async function call<T>(minutes: number, path: string, method = 'GET', body?: unknown) {
  const response = answer(state, start + minutes * MINUTE, `/api/v1/workspaces/demo${path}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return (await response.json()) as T
}

const stateOf = async (minutes: number, id: string) =>
  (await call<Monitor>(minutes, `/monitors/${id}`)).current_state

const unresolved = async (minutes: number) =>
  (await call<Page<Incident>>(minutes, '/incidents')).items.filter(
    ({ status }) => status !== 'resolved',
  )

beforeEach(() => {
  state = createSampleState(start)
})

describe('demo server', () => {
  it('starts with one outage and one slow monitor', async () => {
    const { items } = await call<Page<Monitor>>(0, '/monitors')
    const troubled = items.filter(({ current_state }) => current_state !== 'up')
    expect(troubled.map(({ id, current_state }) => [id, current_state])).toEqual([
      ['checkout', 'down'],
      ['flight-search', 'degraded'],
    ])
    expect(await unresolved(0)).toHaveLength(1)
  })

  it('repairs the service after somebody acknowledges the incident', async () => {
    const [incident] = await unresolved(0)
    await call(0, `/incidents/${incident?.id}/acknowledge`, 'POST', { note: 'On it' })
    expect(await stateOf(0.2, 'checkout')).toBe('down')
    expect(await stateOf(2, 'checkout')).toBe('up')
    const closed = await call<Incident>(2, `/incidents/${incident?.id}`)
    expect(closed.events.map(({ event_type }) => event_type)).toEqual([
      'opened',
      'acknowledged',
      'recovery_detected',
      'resolved',
    ])
  })

  it('opens an incident again when the server is stopped', async () => {
    await call(0, '/demo/server', 'POST', { stopped: false })
    expect(await unresolved(3)).toHaveLength(0)
    await call(3, '/demo/server', 'POST', { stopped: true })
    expect(await stateOf(5, 'checkout')).toBe('down')
    expect(await unresolved(5)).toHaveLength(1)
  })

  it('does not check a paused monitor', async () => {
    await call(0, '/monitors/sign-in', 'PATCH', { enabled: false })
    expect(await stateOf(10, 'sign-in')).toBe('paused')
    const { items } = await call<Page<{ started_at: string }>>(10, '/monitors/sign-in/checks')
    expect(Date.parse(items[0]?.started_at ?? '')).toBeLessThanOrEqual(start)
    await call(10, '/monitors/sign-in', 'PATCH', { enabled: true })
    expect(await stateOf(12, 'sign-in')).toBe('up')
  })

  it('fills every period of the last day', async () => {
    const { monitors } = await call<Timeline>(0, '/statistics/timeline?range=last_24_hours')
    expect(monitors).toHaveLength(7)
    for (const { buckets } of monitors) {
      expect(buckets).toHaveLength(96)
      expect(buckets.every(({ checks }) => checks > 0)).toBe(true)
    }
  })
})
