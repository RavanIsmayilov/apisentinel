import { useQuery } from '@tanstack/react-query'
import { inWorkspace, useWorkspaceMutation } from '@/shared/api/workspace'

export interface DemoServer {
  id: string
  name: string
  stopped: boolean
}

export const useDemoServer = () =>
  useQuery({
    queryKey: ['demo-server'],
    refetchInterval: 5_000,
    queryFn: ({ signal }) => inWorkspace<DemoServer>('/demo/server', { signal }),
  })

export const useSwitchServer = () =>
  useWorkspaceMutation((stopped: boolean) =>
    inWorkspace<DemoServer>('/demo/server', { method: 'POST', body: { stopped } }),
  )
