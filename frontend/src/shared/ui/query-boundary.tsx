import type { ReactNode } from 'react'
import { Button } from './button'

interface LoadableQuery<T> {
  data: T | undefined
  isError: boolean
  error: Error | null
  refetch: () => unknown
}

interface QueryBoundaryProps<T> {
  query: LoadableQuery<T>
  children: (data: T) => ReactNode
}

export function QueryBoundary<T>({ query, children }: QueryBoundaryProps<T>) {
  if (query.data !== undefined) return children(query.data)
  if (query.isError) {
    return (
      <div role="alert" className="grid justify-items-start gap-3 p-6">
        <p className="text-down-text">{query.error?.message}</p>
        <Button onClick={() => query.refetch()}>Try again</Button>
      </div>
    )
  }
  return (
    <div role="status" className="animate-waiting p-6">
      Loading
    </div>
  )
}
