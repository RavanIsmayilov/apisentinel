import type { ReactNode } from 'react'
import type { PagedQuery } from '@/shared/api/page'
import { Button } from './button'
import { QueryBoundary } from './query-boundary'

interface PagedListProps<T> {
  query: PagedQuery<T>
  empty: ReactNode
  children: (rows: T[]) => ReactNode
}

export const PagedList = <T,>({ query, empty, children }: PagedListProps<T>) => (
  <QueryBoundary query={query}>
    {({ rows, total }) =>
      rows.length === 0 ? (
        empty
      ) : (
        <>
          {children(rows)}
          {query.hasNextPage && (
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-5">
              <p className="text-body">
                {rows.length} of {total}
              </p>
              <Button
                variant="secondary"
                size="small"
                busy={query.isFetchingNextPage}
                onClick={() => query.fetchNextPage()}
              >
                Show more
              </Button>
            </footer>
          )}
        </>
      )
    }
  </QueryBoundary>
)
