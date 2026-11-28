import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCurrentUser } from '../session'
import { createPersona, getPersona, listPersonas, updatePersona } from './persona-repository'
import type { PersonaInput } from './persona'

export const personaKeys = {
  all: ['personas'] as const,
  list: () => [...personaKeys.all, 'list'] as const,
  detail: (id: string) => [...personaKeys.all, 'detail', id] as const,
}

export function usePersonas() {
  return useQuery({ queryKey: personaKeys.list(), queryFn: listPersonas })
}

/** One persona by id. Pass `undefined` to skip the request. */
export function usePersona(id: string | undefined) {
  return useQuery({
    queryKey: personaKeys.detail(id ?? ''),
    queryFn: () => getPersona(id as string),
    enabled: Boolean(id),
  })
}

export function useCreatePersona() {
  const user = useCurrentUser()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: PersonaInput) => createPersona(user.$id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: personaKeys.all }),
  })
}

export function useUpdatePersona(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: PersonaInput) => updatePersona(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: personaKeys.all }),
  })
}
