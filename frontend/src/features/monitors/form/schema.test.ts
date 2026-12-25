import { describe, expect, it } from 'vitest'
import { EMPTY_MONITOR, monitorSchema, toDraft } from './schema'

const valid = { ...EMPTY_MONITOR, name: 'Checkout', target_url: 'https://example.com/health' }

const problemsOf = (changes: object) =>
  monitorSchema.safeParse({ ...valid, ...changes }).error?.issues.map(({ path }) => path[0])

describe('monitor form', () => {
  it('turns the form into the body of a request', () => {
    const values = monitorSchema.parse({
      ...valid,
      expected_status_codes: '200, 204 301',
      timeout_seconds: '15',
    })
    expect(toDraft(values)).toMatchObject({
      expected_status_codes: [200, 204, 301],
      timeout_seconds: 15,
      body_assertion_substring: null,
    })
  })

  it('refuses addresses that cannot be checked', () => {
    expect(problemsOf({ target_url: 'example.com' })).toEqual(['target_url'])
    expect(problemsOf({ target_url: 'ftp://example.com' })).toEqual(['target_url'])
  })

  it('refuses impossible numbers', () => {
    expect(problemsOf({ expected_status_codes: '' })).toEqual(['expected_status_codes'])
    expect(problemsOf({ expected_status_codes: '200, ok' })).toEqual(['expected_status_codes'])
    expect(problemsOf({ timeout_seconds: '0' })).toEqual(['timeout_seconds'])
    expect(problemsOf({ max_response_time_ms: '' })).toEqual(['max_response_time_ms'])
  })
})
