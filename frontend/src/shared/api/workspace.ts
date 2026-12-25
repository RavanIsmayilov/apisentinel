import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type RequestOptions, request } from './http'
import { readSession } from './session'

export const inWorkspace = <T>(path: string, options?: RequestOptions) =>
  request<T>(`/workspaces/${readSession()?.workspace.id}${path}`, options)

export function useWorkspaceMutation<Input = void, Output = unknown>(
  mutationFn: (input: Input) => Promise<Output>,
) {
  const client = useQueryClient()
  return useMutation({ mutationFn, onSettled: () => client.invalidateQueries() })
}
