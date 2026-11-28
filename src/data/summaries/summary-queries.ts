import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCurrentUser } from '../session'
import { getSummary, saveSummary } from './summary-repository'
import type { Summary } from './summary'

export const summaryKeys = {
  all: ['summaries'] as const,
  chat: (chatId: string) => [...summaryKeys.all, chatId] as const,
}

/** The chat's rolling summary, or `null` before the first pass. Pass `undefined` to skip. */
export function useChatSummary(chatId: string | undefined) {
  return useQuery({
    queryKey: summaryKeys.chat(chatId ?? ''),
    queryFn: () => getSummary(chatId as string),
    enabled: Boolean(chatId),
  })
}

/** Saves the next rolling summary and puts it straight into the cache. */
export function useSaveSummary(chatId: string) {
  const user = useCurrentUser()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { upToMessageId: string; text: string; previous?: Summary | null }) =>
      saveSummary({ userId: user.$id, chatId, ...input }),
    onSuccess: (summary) => {
      queryClient.setQueryData(summaryKeys.chat(summary.chatId), summary)
    },
  })
}
