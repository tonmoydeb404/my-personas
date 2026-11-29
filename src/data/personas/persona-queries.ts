import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCurrentUser } from '../session'
import { chatKeys } from '../chats/chat-queries'
import { memoryKeys } from '../memories/memory-queries'
import { styleCardKeys } from '../style-cards/style-card-queries'
import {
  createPersona,
  deletePersona,
  getPersona,
  listPersonas,
  setPersonaArchived,
  updatePersona,
} from './persona-repository'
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

/** Archives or unarchives a persona; only the persona lists change (spec 28). */
export function useArchivePersona() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { personaId: string; archived: boolean }) =>
      setPersonaArchived(input.personaId, input.archived),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: personaKeys.all }),
  })
}

/**
 * Deletes a persona with everything it owns (spec 28). The deleted chats' ids aren't known
 * here, so every related cache is invalidated instead of removed key by key.
 */
export function useDeletePersona() {
  const user = useCurrentUser()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (personaId: string) => deletePersona(personaId, user.$id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: personaKeys.all })
      void queryClient.invalidateQueries({ queryKey: chatKeys.all })
      void queryClient.invalidateQueries({ queryKey: memoryKeys.all })
      void queryClient.invalidateQueries({ queryKey: styleCardKeys.all })
    },
  })
}
