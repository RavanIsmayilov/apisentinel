import {
  keepPreviousData,
  type UseInfiniteQueryResult,
  useInfiniteQuery,
} from '@tanstack/react-query'
import { inWorkspace } from './workspace'

export interface Page<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

export interface PagedRows<T> {
  rows: T[]
  total: number
}

export type PagedQuery<T> = UseInfiniteQueryResult<PagedRows<T>, Error>

interface PagesOptions {
  filter?: Record<string, string>
  refetchInterval?: number
}

const PAGE_SIZE = 20

export const EVERYTHING = 'page_size=500'

export const usePages = <T>(
  queryKey: unknown[],
  path: string,
  { filter = {}, refetchInterval }: PagesOptions = {},
): PagedQuery<T> =>
  useInfiniteQuery({
    queryKey: [...queryKey, filter],
    initialPageParam: 1,
    placeholderData: keepPreviousData,
    refetchInterval,
    queryFn: ({ pageParam, signal }) => {
      const query = new URLSearchParams({
        page_size: `${PAGE_SIZE}`,
        page: `${pageParam}`,
        ...filter,
      })
      return inWorkspace<Page<T>>(`${path}?${query}`, { signal })
    },
    getNextPageParam: ({ page, page_size, total }) =>
      page * page_size < total ? page + 1 : undefined,
    select: ({ pages }) => ({
      rows: pages.flatMap(({ items }) => items),
      total: pages[0]?.total ?? 0,
    }),
  })
