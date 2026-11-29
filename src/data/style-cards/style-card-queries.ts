import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getStyleCardRow } from './style-card-repository'
import { refreshStyleCard } from './refresh-style-card'
import { useCurrentUser } from '../session'
import type { StyleCard } from './style-card'

export const styleCardKeys = {
  all: ['style-cards'] as const,
  persona: (personaId: string) => [...styleCardKeys.all, personaId] as const,
}

/** The style card of this persona, or `null` before the first measurement. */
export function useStyleCard(personaId: string | undefined) {
  const user = useCurrentUser()
  return useQuery({
    queryKey: styleCardKeys.persona(personaId ?? ''),
    queryFn: async () => await getStyleCardRow(user.$id, personaId as string),
    enabled: Boolean(personaId),
  })
}

/** Re-measures the card for this persona (once per chat open, spec 15) and refreshes the cache. */
export function useRefreshStyleCard(personaId: string | undefined) {
  const user = useCurrentUser()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => await refreshStyleCard(user.$id, personaId as string),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: styleCardKeys.persona(personaId ?? '') })
    },
  })
}

export type { StyleCard }
