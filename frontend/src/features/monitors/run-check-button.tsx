import { formatMs } from '@/shared/lib/numbers'
import { Button } from '@/shared/ui/button'
import { useNotify } from '@/shared/ui/toaster'
import { useRunCheck } from './api'
import { describeCheck } from './check-result'
import type { Check } from './types'

export function RunCheckButton({ monitorId }: { monitorId: string }) {
  const notify = useNotify()
  const runCheck = useRunCheck(monitorId)
  const report = (check: Check) =>
    notify.success(`${describeCheck(check)} in ${formatMs(check.duration_ms)}`)
  return (
    <Button
      busy={runCheck.isPending}
      onClick={() => runCheck.mutate(undefined, { onSuccess: report, onError: notify.error })}
    >
      Run a check
    </Button>
  )
}
