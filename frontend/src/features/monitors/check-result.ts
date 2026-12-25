import type { Check, FailureCategory } from './types'

const FAILURES: Record<FailureCategory, string> = {
  dns_failure: 'Address not found',
  connection_failure: 'No connection',
  tls_failure: 'Certificate problem',
  timeout: 'No answer in time',
  unexpected_status: 'Wrong status code',
  response_too_slow: 'Slow answer',
  content_assertion_failure: 'Expected text is missing',
  invalid_response: 'Unreadable answer',
  internal_check_failure: 'The check itself failed',
}

export const describeCheck = ({
  failure_category,
  http_status_code,
}: Pick<Check, 'failure_category' | 'http_status_code'>) => {
  if (failure_category === 'unexpected_status') return `Answered ${http_status_code}`
  return failure_category ? FAILURES[failure_category] : `Answered ${http_status_code}`
}

export const toneOf = ({ success, failure_category }: Check) => {
  if (!success) return 'bad' as const
  return failure_category ? ('warn' as const) : ('good' as const)
}
