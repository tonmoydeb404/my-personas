import { ID, Query } from 'appwrite'
import type { Models } from 'appwrite'
import type { ReplyUsage } from '#/lib/chat'
import { appwriteConfig, ownerPermissions, TABLES, tablesDB } from '#/lib/appwrite'
import { touchChat } from './chat-repository'
import { CHAT_TITLE_MAX, DEFAULT_CHAT_TITLE, PREVIEW_MAX } from './chat'
import type { Chat } from './chat'
import { decodeParts, encodeParts, parseMessageModel, parseUsage } from './message'
import type { Message, MessageRole } from './message'

type MessageRow = Models.Row & {
  userId: string
  chatId: string
  personaId: string
  role: MessageRole
  parts: string
  status?: 'sending' | 'sent' | 'failed'
  model?: string | null
  usage?: string | null
  replyToId?: string | null
}

const { databaseId } = appwriteConfig

/** How many of a chat's latest messages are loaded (spec 05 follow-up: load earlier). */
const MESSAGE_PAGE = 200

function toMessage(row: MessageRow): Message {
  return {
    id: row.$id,
    chatId: row.chatId,
    role: row.role,
    text: decodeParts(row.parts),
    createdAt: row.$createdAt,
    usage: parseUsage(row.usage),
    replyToId: row.replyToId ?? null,
    model: parseMessageModel(row.model),
  }
}

/**
 * The latest messages of a chat, oldest first.
 * Queried newest-first so the cap keeps the most recent ones, then reversed.
 */
export async function listMessages(chatId: string): Promise<Array<Message>> {
  const result = await tablesDB.listRows<MessageRow>({
    databaseId,
    tableId: TABLES.messages,
    queries: [Query.equal('chatId', chatId), Query.orderDesc('$createdAt'), Query.limit(MESSAGE_PAGE)],
  })
  return result.rows.map(toMessage).reverse()
}

/**
 * The chat's latest user message, or `null`. One row — this answers "did the user speak last?"
 * for the catch-up sweep (spec 40) without loading the thread.
 */
export async function listLastUserMessage(chatId: string): Promise<Message | null> {
  const result = await tablesDB.listRows<MessageRow>({
    databaseId,
    tableId: TABLES.messages,
    queries: [
      Query.equal('chatId', chatId),
      Query.equal('role', 'user'),
      Query.orderDesc('$createdAt'),
      Query.limit(1),
    ],
  })
  // `.at(0)` on purpose: the query may legitimately return no row, and the type-aware lint
  // treats a plain index read as always-defined.
  const row = result.rows.at(0)
  return row ? toMessage(row) : null
}

/**
 * The user's latest messages across a persona's chats, for style measurement (spec 15).
 * Goes through the indexed `chats.by_persona` and `messages.by_chat` indexes: persona-scoped
 * message filters have no index (Appwrite answers 400). Newest first, capped.
 */
export async function listUserMessagesByPersona(
  personaId: string,
  limit = 300,
): Promise<Array<{ id: string; text: string; createdAt: string }>> {
  const chats = await tablesDB.listRows({
    databaseId,
    tableId: TABLES.chats,
    queries: [Query.equal('personaId', personaId), Query.orderDesc('lastMessageAt'), Query.limit(5)],
  })
  const pages = await Promise.all(
    chats.rows.map((chat) =>
      tablesDB.listRows<MessageRow>({
        databaseId,
        tableId: TABLES.messages,
        queries: [Query.equal('chatId', chat.$id), Query.orderDesc('$createdAt'), Query.limit(100)],
      }),
    ),
  )
  return pages
    .flatMap((page) => page.rows)
    .filter((row) => row.role === 'user')
    .map((row) => ({ id: row.$id, text: decodeParts(row.parts), createdAt: row.$createdAt }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit)
}

/**
 * Stores a message and updates the chat's preview and timestamp.
 * A chat that still has the default title is renamed after its first user message.
 */
export async function appendMessage(params: {
  userId: string
  chat: Chat
  role: MessageRole
  text: string
  /** The model that wrote it (assistant messages only). Stored as JSON. */
  model?: { connectionId: string; modelId: string }
  /** Token usage of the response (final assistant bubble only, spec 11). Stored as JSON. */
  usage?: ReplyUsage | null
  /** The message being replied to (spec 19). */
  replyToId?: string | null
}): Promise<Message> {
  const { userId, chat, role, text, model, usage, replyToId } = params
  const row = await tablesDB.createRow<MessageRow>({
    databaseId,
    tableId: TABLES.messages,
    rowId: ID.unique(),
    data: {
      userId,
      chatId: chat.id,
      personaId: chat.personaId,
      role,
      parts: encodeParts(text),
      status: 'sent',
      ...(model ? { model: JSON.stringify(model) } : {}),
      ...(usage ? { usage: JSON.stringify(usage) } : {}),
      ...(replyToId ? { replyToId } : {}),
    },
    permissions: ownerPermissions(userId),
  })

  const flat = text.replace(/\s+/g, ' ').trim()
  await touchChat(chat.id, {
    lastMessagePreview: flat.slice(0, PREVIEW_MAX),
    lastMessageAt: row.$createdAt,
    ...(role === 'user' && chat.title === DEFAULT_CHAT_TITLE
      ? { title: flat.slice(0, CHAT_TITLE_MAX) || DEFAULT_CHAT_TITLE }
      : {}),
  })
  return toMessage(row)
}
