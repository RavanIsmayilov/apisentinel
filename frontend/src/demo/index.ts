import { replaceTransport } from '@/shared/api/http'
import { readSession, writeSession } from '@/shared/api/session'
import { Problem } from './problem'
import { DEMO_SESSION, matchRoute } from './routes'
import { createSampleState } from './sample'
import type { DemoState } from './state'
import { catchUp } from './watcher'

const API_ROOT = '/api/v1'
const LATENCY_MS = 120

const wait = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds))

export function answer(state: DemoState, now: number, url: string, options: RequestInit = {}) {
  const { method = 'GET', body } = options
  const { pathname, searchParams: query } = new URL(url, location.origin)
  catchUp(state, now)
  try {
    const { handler, params } = matchRoute(method, pathname.slice(API_ROOT.length))
    const request = { state, now, params, query, body: body ? JSON.parse(String(body)) : null }
    return Response.json(handler(request) ?? {})
  } catch (error) {
    if (!(error instanceof Problem)) throw error
    return Response.json({ message: error.message }, { status: error.status })
  }
}

export function startDemo() {
  const state = createSampleState(Date.now())
  if (!readSession()) writeSession(DEMO_SESSION)

  replaceTransport(async (url, options) => {
    await wait(LATENCY_MS)
    return answer(state, Date.now(), url, options)
  })
}
