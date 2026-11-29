import { ID, Query } from 'appwrite'
import type { Models } from 'appwrite'
import { clearChatDraft } from '#/lib/chat'
import { appwriteConfig, ownerPermissions, TABLES, tablesDB } from '#/lib/appwrite'
import { DEFAULT_CHAT_TITLE } from './chat'
import type { Chat } from './chat'

type ChatRow = Models.Row & {
  userId: string
  personaId: string
  title?: string | null
  lastMessagePreview?: string | null
  lastMessageAt?: string | null
  unread?: number | null
  memoryCursor?: string | null
  memoryLockUntil?: string | null
}

const { databaseId } = appwriteConfig

export function toChat(row: ChatRow): Chat {
  return {
    id: row.$id,
    personaId: row.personaId,
    title: row.title ?? DEFAULT_CHAT_TITLE,
    lastMessagePreview: row.lastMessagePreview ?? '',
    lastMessageAt: row.lastMessageAt ?? row.$createdAt,
    unread: row.unread ?? 0,
    memoryCursor: row.memoryCursor ?? null,
    memoryLockUntil: row.memoryLockUntil ?? null,
  }
}

/** All of the user's chats, newest activity first. Capped at 200 (spec 05 follow-up: pagination). */
export async function listChats(): Promise<Array<Chat>> {
  const result = await tablesDB.listRows<ChatRow>({
    databaseId,
    tableId: TABLES.chats,
    queries: [Query.orderDesc('lastMessageAt'), Query.limit(200)],
  })
  return result.rows.map(toChat)
}

export async function createChat(userId: string, personaId: string): Promise<Chat> {
  const row = await tablesDB.createRow<ChatRow>({
    databaseId,
    tableId: TABLES.chats,
    rowId: ID.unique(),
    data: {
      userId,
      personaId,
      title: DEFAULT_CHAT_TITLE,
      lastMessagePreview: '',
      lastMessageAt: new Date().toISOString(),
      unread: 0,
    },
    permissions: ownerPermissions(userId),
  })
  return toChat(row)
}

/** Updates the list-row fields of a chat after a message is added. */
export async function touchChat(
  id: string,
  fields: { lastMessagePreview: string; lastMessageAt: string; title?: string },
): Promise<void> {
  await tablesDB.updateRow({
    databaseId,
    tableId: TABLES.chats,
    rowId: id,
    data: fields,
  })
}

/** Renames a chat. The caller trims and length-checks the title (`CHAT_TITLE_MAX`). */
export async function renameChat(id: string, title: string): Promise<void> {
  await tablesDB.updateRow({
    databaseId,
    tableId: TABLES.chats,
    rowId: id,
    data: { title },
  })
}

/** Writes the memory-pass coordination fields of a chat (spec 14). */
export async function setChatMemoryFields(
  id: string,
  fields: { memoryCursor?: string; memoryLockUntil?: string | null },
): Promise<void> {
  await tablesDB.updateRow({ databaseId, tableId: TABLES.chats, rowId: id, data: fields })
}

/** Deletes every row of `tableId` that belongs to the chat (the SDK has no bulk delete). */
async function deleteChatRows(tableId: string, chatId: string): Promise<void> {
  // Small throttled batches: a 100-wide parallel delete trips Appwrite Cloud's rate limit (429).
  const BATCH = 3
  const PAUSE_MS = 600
  for (;;) {
    const page = await tablesDB.listRows({
      databaseId,
      tableId,
      queries: [Query.equal('chatId', chatId), Query.select(['$id']), Query.limit(100)],
    })
    if (page.rows.length === 0) return
    for (let i = 0; i < page.rows.length; i += BATCH) {
      const batch = page.rows.slice(i, i + BATCH)
      await Promise.all(batch.map((row) => tablesDB.deleteRow({ databaseId, tableId, rowId: row.$id })))
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS))
    }
  }
}

/** Deletes the chat-scope memories of a chat (they point at it through `scopeId`, not a chatId column). */
async function deleteChatScopeMemories(chatId: string): Promise<void> {
  const BATCH = 3
  const PAUSE_MS = 600
  for (;;) {
    const page = await tablesDB.listRows({
      databaseId,
      tableId: TABLES.memories,
      queries: [Query.equal('scope', 'chat'), Query.equal('scopeId', chatId), Query.select(['$id']), Query.limit(100)],
    })
    if (page.rows.length === 0) return
    for (let i = 0; i < page.rows.length; i += BATCH) {
      const batch = page.rows.slice(i, i + BATCH)
      await Promise.all(batch.map((row) => tablesDB.deleteRow({ databaseId, tableId: TABLES.memories, rowId: row.$id })))
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS))
    }
  }
}

/**
 * Deletes a chat together with its messages, summary and chat-scope memories, so no orphan rows
 * stay in the user's database (specs 13, 14). The chat row goes last: if a step fails the chat
 * is still listed and the delete can simply be tried again.
 */
export async function deleteChat(id: string): Promise<void> {
  await deleteChatRows(TABLES.messages, id)
  await deleteChatRows(TABLES.summaries, id)
  await deleteChatScopeMemories(id)
  await tablesDB.deleteRow({ databaseId, tableId: TABLES.chats, rowId: id })
  clearChatDraft(id)
}
