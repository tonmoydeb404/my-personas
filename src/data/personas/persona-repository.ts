import { ID, Query } from 'appwrite'
import type { Models } from 'appwrite'
import {
  appwriteConfig,
  ownerPermissions,
  TABLES,
  tablesDB,
} from '#/lib/appwrite'
import { parseModelRef } from './persona'
import type { Persona, PersonaInput } from './persona'

type PersonaRow = Models.Row & {
  userId: string
  name: string
  tagline?: string | null
  avatarId?: string | null
  systemPrompt: string
  chatModel?: string | null
  memoryModel?: string | null
  embeddingModel?: string | null
  pinned?: boolean | null
  archived?: boolean | null
  isolated?: boolean | null
}

const { databaseId } = appwriteConfig

function toPersona(row: PersonaRow): Persona {
  return {
    id: row.$id,
    name: row.name,
    tagline: row.tagline ?? '',
    systemPrompt: row.systemPrompt,
    avatarId: row.avatarId ?? null,
    chatModel: parseModelRef(row.chatModel),
    memoryModel: parseModelRef(row.memoryModel),
    embeddingModel: parseModelRef(row.embeddingModel),
    isolated: row.isolated ?? false,
    pinned: row.pinned ?? false,
    createdAt: row.$createdAt,
  }
}

/** The columns written for a persona edit. Model refs are stored as JSON text, or cleared with `null`. */
function toColumns(input: PersonaInput) {
  return {
    name: input.name,
    tagline: input.tagline,
    systemPrompt: input.systemPrompt,
    avatarId: input.avatarId,
    chatModel: input.chatModel ? JSON.stringify(input.chatModel) : null,
    memoryModel: input.memoryModel ? JSON.stringify(input.memoryModel) : null,
    embeddingModel: input.embeddingModel
      ? JSON.stringify(input.embeddingModel)
      : null,
    isolated: input.isolated,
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
