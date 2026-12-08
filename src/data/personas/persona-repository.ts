import { ID, Query } from 'appwrite'
import type { Models } from 'appwrite'
import {
  appwriteConfig,
  deleteAvatarImage,
  ownerPermissions,
  TABLES,
  tablesDB,
} from '#/lib/appwrite'
import { deleteChat } from '../chats/chat-repository'
import { parseModelRef, parseReplyStyle, parseTemperature, parseVoiceSamples } from './persona'
import type { Persona, PersonaInput } from './persona'

type PersonaRow = Models.Row & {
  userId: string
  name: string
  tagline?: string | null
  avatarId?: string | null
  systemPrompt: string
  /** JSON of `{user, reply}` example exchanges (spec 32); null when the persona has none. */
  voiceSamples?: string | null
  chatModel?: string | null
  memoryModel?: string | null
  embeddingModel?: string | null
  pinned?: boolean | null
  archived?: boolean | null
  isolated?: boolean | null
  /** Sampling temperature for replies (spec 34); null = provider default. */
  temperature?: number | null
  /** Reply style for the rules layer (spec 37); null = texting default. */
  replyStyle?: string | null
}

const { databaseId } = appwriteConfig

function toPersona(row: PersonaRow): Persona {
  return {
    id: row.$id,
    name: row.name,
    tagline: row.tagline ?? '',
    systemPrompt: row.systemPrompt,
    voiceSamples: parseVoiceSamples(row.voiceSamples),
    avatarId: row.avatarId ?? null,
    chatModel: parseModelRef(row.chatModel),
    memoryModel: parseModelRef(row.memoryModel),
    embeddingModel: parseModelRef(row.embeddingModel),
    isolated: row.isolated ?? false,
    temperature: parseTemperature(row.temperature),
    replyStyle: parseReplyStyle(row.replyStyle),
    pinned: row.pinned ?? false,
    archived: row.archived ?? false,
    createdAt: row.$createdAt,
  }
}

/** The columns written for a persona edit. Model refs and samples are stored as JSON text, or cleared with `null`. */
function toColumns(input: PersonaInput) {
  return {
    name: input.name,
    tagline: input.tagline,
    systemPrompt: input.systemPrompt,
    // An empty sample list stores as null, matching the other optional columns.
    voiceSamples: input.voiceSamples.length > 0 ? JSON.stringify(input.voiceSamples) : null,
    avatarId: input.avatarId,
    chatModel: input.chatModel ? JSON.stringify(input.chatModel) : null,
    memoryModel: input.memoryModel ? JSON.stringify(input.memoryModel) : null,
    embeddingModel: input.embeddingModel
      ? JSON.stringify(input.embeddingModel)
      : null,
    isolated: input.isolated,
    temperature: input.temperature,
    replyStyle: input.replyStyle,
  }
}

/** All of the user's personas, pinned first then alphabetical. Capped at 100 (spec 05 follow-up: pagination). */
export async function listPersonas(): Promise<Array<Persona>> {
  const result = await tablesDB.listRows<PersonaRow>({
    databaseId,
    tableId: TABLES.personas,
    queries: [Query.orderAsc('name'), Query.limit(100)],
  })
  return result.rows
    .map(toPersona)
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) || a.name.localeCompare(b.name),
    )
}

export async function getPersona(id: string): Promise<Persona> {
  const row = await tablesDB.getRow<PersonaRow>({
    databaseId,
    tableId: TABLES.personas,
    rowId: id,
  })
  return toPersona(row)
}

export async function createPersona(
  userId: string,
  input: PersonaInput,
): Promise<Persona> {
  const row = await tablesDB.createRow<PersonaRow>({
    databaseId,
    tableId: TABLES.personas,
    rowId: ID.unique(),
    data: { userId, ...toColumns(input), pinned: false, archived: false },
    permissions: ownerPermissions(userId),
  })
  return toPersona(row)
}

export async function updatePersona(
  id: string,
  input: PersonaInput,
): Promise<Persona> {
  const row = await tablesDB.updateRow<PersonaRow>({
    databaseId,
    tableId: TABLES.personas,
    rowId: id,
    data: toColumns(input),
  })
  return toPersona(row)
}

/** Archives or unarchives a persona. Archived personas leave the main lists but keep their chats (spec 28). */
export async function setPersonaArchived(id: string, archived: boolean): Promise<void> {
  await tablesDB.updateRow({
    databaseId,
    tableId: TABLES.personas,
    rowId: id,
    data: { archived },
  })
}

/**
 * Deletes every row of `tableId` matched by `queries` (the SDK has no bulk delete).
 * Small throttled batches: a 100-wide parallel delete trips Appwrite Cloud's rate limit (429) —
 * the same pacing as `deleteChat` (spec 13), which makes a large cascade take a while.
 */
async function deleteMatchingRows(tableId: string, queries: Array<string>): Promise<void> {
  const BATCH = 3
  const PAUSE_MS = 600
  for (;;) {
    const page = await tablesDB.listRows({
      databaseId,
      tableId,
      queries: [...queries, Query.select(['$id']), Query.limit(100)],
    })
    if (page.rows.length === 0) return
    for (let i = 0; i < page.rows.length; i += BATCH) {
      const batch = page.rows.slice(i, i + BATCH)
      await Promise.all(batch.map((row) => tablesDB.deleteRow({ databaseId, tableId, rowId: row.$id })))
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS))
    }
  }
}

/** Deletes the persona-scope memories of a persona (spec 14). */
function deletePersonaScopeMemories(personaId: string): Promise<void> {
  return deleteMatchingRows(TABLES.memories, [Query.equal('scope', 'persona'), Query.equal('scopeId', personaId)])
}

/**
 * Deletes the persona's style card (spec 15). Filtering by personaId alone finds no index on
 * `style_cards` (400, see `getStyleCardRow`), so the (userId, personaId) pair is required.
 */
function deleteStyleCards(userId: string, personaId: string): Promise<void> {
  return deleteMatchingRows(TABLES.styleCards, [Query.equal('userId', userId), Query.equal('personaId', personaId)])
}

/**
 * Deletes a persona and everything it owns: each chat (with messages, summaries and chat-scope
 * memories, via spec 13's `deleteChat`), the persona-scope memories, the style card and the
 * avatar file. The persona row goes last so a failed step leaves the persona listed and the
 * delete can simply be retried.
 */
export async function deletePersona(id: string, userId: string): Promise<void> {
  const persona = await tablesDB.getRow<PersonaRow>({
    databaseId,
    tableId: TABLES.personas,
    rowId: id,
  })
  const chats = await tablesDB.listRows({
    databaseId,
    tableId: TABLES.chats,
    queries: [Query.equal('personaId', id), Query.select(['$id']), Query.limit(100)],
  })
  for (const chat of chats.rows) await deleteChat(chat.$id)
  await deletePersonaScopeMemories(id)
  await deleteStyleCards(userId, id)
  if (persona.avatarId) await deleteAvatarImage(persona.avatarId)
  await tablesDB.deleteRow({ databaseId, tableId: TABLES.personas, rowId: id })
}
