import { readSession, type Session, type Tokens, writeSession } from './session'

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  headers?: Record<string, string>
  signal?: AbortSignal
}

type Transport = (url: string, options: RequestInit) => Promise<Response>

let transport: Transport = (url, options) => fetch(url, options)

export const replaceTransport = (replacement: Transport) => {
  transport = replacement
}

const REFRESH_LOCK = 'apisentinel.refresh'

async function send(path: string, options: RequestOptions, accessToken?: string) {
  try {
    return await transport(`/api/v1${path}`, {
      method: options.method ?? 'GET',
      signal: options.signal,
      headers: {
        ...(options.body !== undefined && { 'Content-Type': 'application/json' }),
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
        ...options.headers,
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, 'The server does not answer. Check your connection and try again.')
  }
}

async function readBody<T>(response: Response): Promise<T> {
  const text = await response.text()
  if (response.ok) return (text ? JSON.parse(text) : undefined) as T
  throw new ApiError(response.status, describeProblem(text, response.status))
}

interface Problem {
  message?: string
  details?: { errors?: { loc: (string | number)[]; msg: string }[] }
}

const sentence = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}.`

export function describeProblem(text: string, status: number) {
  try {
    const { message, details } = JSON.parse(text) as Problem
    const [invalid] = details?.errors ?? []
    if (invalid)
      return `${sentence(String(invalid.loc.at(-1)).replaceAll('_', ' '))} ${invalid.msg}`
    if (message) return sentence(message)
  } catch {
    return `The request failed (${status}).`
  }
  return `The request failed (${status}).`
}

function refreshSession(staleToken: string) {
  return navigator.locks.request(REFRESH_LOCK, async (): Promise<Session | null> => {
    const current = readSession()
    if (!current || current.access_token !== staleToken) return current
    const response = await send('/auth/refresh', {
      method: 'POST',
      body: { refresh_token: current.refresh_token },
    })
    if (response.status >= 500) throw new ApiError(response.status, 'The server has a problem.')
    const next = response.ok ? { ...current, ...((await response.json()) as Tokens) } : null
    writeSession(next)
    return next
  })
}

export async function publicRequest<T>(path: string, options: RequestOptions = {}) {
  return readBody<T>(await send(path, options))
}

export async function request<T>(path: string, options: RequestOptions = {}) {
  const session = readSession()
  const response = await send(path, options, session?.access_token)
  if (response.status !== 401 || !session) return readBody<T>(response)

  const renewed = await refreshSession(session.access_token)
  if (!renewed) throw new ApiError(401, 'Your session has ended. Sign in again.')
  return readBody<T>(await send(path, options, renewed.access_token))
}
