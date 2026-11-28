import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCurrentUser } from '../session'
import { createConnection, deleteConnection, listConnections } from './connection-repository'
import type { ConnectionInput } from './connection'

export const connectionKeys = { all: ['connections'] as const }

export function useConnections() {
  return useQuery({ queryKey: connectionKeys.all, queryFn: listConnections })
}

export function useCreateConnection() {
  const user = useCurrentUser()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: ConnectionInput) => createConnection(user.$id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: connectionKeys.all }),
  })
}

export function useDeleteConnection() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteConnection(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: connectionKeys.all }),
  })
}
