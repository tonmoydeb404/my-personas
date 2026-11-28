import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCurrentUser } from '../session'
import { editMemory, listMemories, listPersonaMemories, removeMemory, setMemoryPinned } from './memory-repository'
import type { Memory } from './memory'

export const memoryKeys = {
  all: ['memories'] as const,
  persona: (personaId: string) => [...memoryKeys.all, 'persona', personaId] as const,
  chat: (chatId: string) => [...memoryKeys.all, 'chat', chatId] as const,
}

/** The user-global and persona-tier memories for a persona, grouped for retrieval and display. */
export function usePersonaMemories(personaId: string | undefined) {
  const user = useCurrentUser()
  return useQuery({
    queryKey: memoryKeys.persona(personaId ?? ''),
    queryFn: async () => await listPersonaMemories(user.$id, personaId as string),
    enabled: Boolean(personaId),
  })
}

/** The chat-tier memories of one chat. */
export function useChatMemories(chatId: string | undefined) {
  return useQuery({
    queryKey: memoryKeys.chat(chatId ?? ''),
    queryFn: () => listMemories('chat', chatId as string),
    enabled: Boolean(chatId),
  })
}

export function useEditMemory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string; text?: string; kind?: Memory['kind']; importance?: number }) =>
      editMemory(input.id, { text: input.text, kind: input.kind, importance: input.importance }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: memoryKeys.all })
    },
  })
}

export function useToggleMemoryPin(personaId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string; pinned: boolean }) => setMemoryPinned(input.id, input.pinned),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: memoryKeys.persona(personaId) })
    },
  })
}

export function useRemoveMemory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => removeMemory(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: memoryKeys.all })
    },
  })
}
