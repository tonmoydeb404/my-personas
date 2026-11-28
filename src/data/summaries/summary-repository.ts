import { ID, Query } from 'appwrite'
import type { Models } from 'appwrite'
import { appwriteConfig, ownerPermissions, TABLES, tablesDB } from '#/lib/appwrite'
import { estimateTokens } from '#/lib/chat'
import type { Summary } from './summary'

type SummaryRow = Models.Row & {
  userId: string
  chatId: string
  upToMessageId: string
  text: string
  tokens?: number
  version?: number
}

const { databaseId } = appwriteConfig

function toSummary(row: SummaryRow): Summary {
  return {
    id: row.$id,
    chatId: row.chatId,
    upToMessageId: row.upToMessageId,
    text: row.text,
    tokens: row.tokens ?? 0,
    version: row.version ?? 1,
    createdAt: row.$createdAt,
  }
}

/** The chat's current rolling summary, or `null` before the first pass. One row per chat (spec 11). */
export async function getSummary(chatId: string): Promise<Summary | null> {
  const result = await tablesDB.listRows<SummaryRow>({
    databaseId,
    tableId: TABLES.summaries,
    queries: [Query.equal('chatId', chatId), Query.orderDesc('$createdAt'), Query.limit(1)],
  })
  const row = result.rows.at(0)
  return row ? toSummary(row) : null
}

/**
 * Stores the next rolling summary: creates the row on the first pass, updates it in place
 * afterwards, and bumps `version`. The caller only advances to it after this succeeds, which
 * makes a lost pass merely repeated, never skipped (spec 11).
 */
export async function saveSummary(params: {
  userId: string
  chatId: string
  upToMessageId: string
  text: string
  /** The row being replaced, when one exists. */
  previous?: Summary | null
}): Promise<Summary> {
  const { userId, chatId, upToMessageId, text, previous } = params
  const fields = {
    upToMessageId,
    text,
    tokens: estimateTokens(text),
    version: (previous?.version ?? 0) + 1,
  }
  if (previous) {
    const row = await tablesDB.updateRow<SummaryRow>({
      databaseId,
      tableId: TABLES.summaries,
      rowId: previous.id,
      data: fields,
    })
    return toSummary(row)
  }
  const row = await tablesDB.createRow<SummaryRow>({
    databaseId,
    tableId: TABLES.summaries,
    rowId: ID.unique(),
    data: { userId, chatId, ...fields },
    permissions: ownerPermissions(userId),
  })
  return toSummary(row)
}
