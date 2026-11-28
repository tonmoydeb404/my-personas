import { ID, Query } from 'appwrite'
import type { Models } from 'appwrite'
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
  await tablesDB.updateRow({ databaseId, tableId: TABLES.chats, rowId: id, data: fields })
}
