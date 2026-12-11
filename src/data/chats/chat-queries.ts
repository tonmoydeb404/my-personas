import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ReplyUsage } from '#/lib/chat'
import { useCurrentUser } from '../session'
import { createChat, deleteChat, listChats, renameChat } from './chat-repository'
import { appendMessage, listMessages } from './message-repository'
import { cancelReply } from './reply-runner'
import type { Chat } from './chat'
import type { Message, MessageRole } from './message'

export const chatKeys = {
  all: ['chats'] as const,
  list: () => [...chatKeys.all, 'list'] as const,
}

export const messageKeys = {
  all: ['messages'] as const,
  list: (chatId: string) => [...messageKeys.all, chatId] as const,
}

/** Every chat the user has, newest activity first. */
export function useChats() {
  return useQuery({ queryKey: chatKeys.list(), queryFn: listChats })
}

/** The latest messages of one chat, oldest first. Pass `undefined` to skip the request. */
export function useMessages(chatId: string | undefined) {
  return useQuery({
    queryKey: messageKeys.list(chatId ?? ''),
    queryFn: () => listMessages(chatId as string),
    enabled: Boolean(chatId),
  })
}

export function useCreateChat() {
  const user = useCurrentUser()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (personaId: string) => createChat(user.$id, personaId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chatKeys.all }),
  })
}

/** Renames a chat; the list refreshes on success. */
export function useRenameChat() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { chatId: string; title: string }) => renameChat(input.chatId, input.title),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chatKeys.all }),
  })
}

/** Deletes a chat with its messages and summary, and drops them from the cache. */
export function useDeleteChat() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (chatId: string) => deleteChat(chatId),
    onSuccess: (_data, chatId) => {
      // A reply still being generated for a deleted chat must stop now (spec 40).
      cancelReply(chatId)
      queryClient.removeQueries({ queryKey: messageKeys.list(chatId) })
      queryClient.removeQueries({ queryKey: ['summaries', chatId] })
      return queryClient.invalidateQueries({ queryKey: chatKeys.all })
    },
  })
}

/**
 * Appends a message to a chat. The new message is added to the cache straight
 * away so the thread updates without waiting for a refetch.
 */
export function useAppendMessage(chat: Chat | undefined) {
  const user = useCurrentUser()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      role: MessageRole
      text: string
      model?: { connectionId: string; modelId: string }
      usage?: ReplyUsage | null
      replyToId?: string | null
    }) => {
      if (!chat) throw new Error('Chat not loaded.')
      return appendMessage({ userId: user.$id, chat, ...input })
    },
    onSuccess: (message) => {
      queryClient.setQueryData<Array<Message>>(messageKeys.list(message.chatId), (current) =>
        current && !current.some((m) => m.id === message.id) ? [...current, message] : current,
      )
      void queryClient.invalidateQueries({ queryKey: chatKeys.all })
    },
  })
}
