import { ID, Query } from 'appwrite'
import type { Models } from 'appwrite'
import { appwriteConfig, ownerPermissions, TABLES, tablesDB } from '#/lib/appwrite'
import type { MemoryKind, MemoryOp, MemoryScope } from '#/lib/memory'
import type { Memory } from './memory'

type MemoryRow = Models.Row & {
  userId: string
  scope: string
  scopeId: string
  text: string
  kind: string
  importance?: number | null
  confidence?: number | null
  sources?: string | null
  embedding?: string | null
  embeddingModel?: string | null
  supersededBy?: string | null
  userEdited?: boolean | null
  pinned?: boolean | null
  useCount?: number | null
  lastUsedAt?: string | null
}

const { databaseId } = appwriteConfig

function parseEmbedding(raw: string | null | undefined): Array<number> | null {
  if (!raw) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return null
    return value.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
  } catch {
    return null
  }
}

function toMemory(row: MemoryRow): Memory {
  let sources: Array<string> = []
  try {
    const parsed: unknown = JSON.parse(row.sources ?? '[]')
    if (Array.isArray(parsed)) sources = parsed.filter((s): s is string => typeof s === 'string')
  } catch {
    sources = []
  }
  return {
    id: row.$id,
    scope: row.scope as MemoryScope,
    scopeId: row.scopeId,
    text: row.text,
    kind: row.kind as MemoryKind,
    importance: row.importance ?? 3,
    confidence: row.confidence ?? 0.7,
    sources,
    embedding: parseEmbedding(row.embedding),
    embeddingModel: row.embeddingModel ?? null,
    supersededBy: row.supersededBy ?? null,
    userEdited: row.userEdited ?? false,
    pinned: row.pinned ?? false,
    useCount: row.useCount ?? 0,
    lastUsedAt: row.lastUsedAt ?? null,
    createdAt: row.$createdAt,
  }
}

function scopeIdFor(scope: MemoryScope, ids: { userId: string; personaId: string; chatId: string }): string {
  return scope === 'user' ? ids.userId : scope === 'persona' ? ids.personaId : ids.chatId
}

/**
 * Active (never superseded) memories of one scope, newest first. `limit` keeps the pass input
 * and the panels bounded; retrieval ranks within what is loaded.
 */
export async function listMemories(scope: MemoryScope, scopeId: string, limit = 200): Promise<Array<Memory>> {
  const result = await tablesDB.listRows<MemoryRow>({
    databaseId,
    tableId: TABLES.memories,
    queries: [
      Query.equal('scope', scope),
      Query.equal('scopeId', scopeId),
      Query.isNull('supersededBy'),
      Query.orderDesc('$createdAt'),
      Query.limit(limit),
    ],
  })
  return result.rows.map(toMemory)
}

/** The user-global and persona-tier memories, fetched together (spec 14). */
export async function listPersonaMemories(
  userId: string,
  personaId: string,
): Promise<{ user: Array<Memory>; persona: Array<Memory> }> {
  const [user, persona] = await Promise.all([listMemories('user', userId), listMemories('persona', personaId)])
  return { user, persona }
}

export async function createMemory(params: {
  userId: string
  scope: MemoryScope
  personaId: string
  chatId: string
  text: string
  kind: MemoryKind
  importance: number
  confidence: number
  sources?: Array<string>
}): Promise<Memory> {
  const { userId, scope, personaId, chatId, text, kind, importance, confidence, sources } = params
  const row = await tablesDB.createRow<MemoryRow>({
    databaseId,
    tableId: TABLES.memories,
    rowId: ID.unique(),
    data: {
      userId,
      scope,
      scopeId: scopeIdFor(scope, { userId, personaId, chatId }),
      text,
      kind,
      importance,
      confidence,
      sources: JSON.stringify(sources ?? []),
      userEdited: false,
      pinned: false,
      useCount: 0,
    },
    permissions: ownerPermissions(userId),
  })
  return toMemory(row)
}

export async function updateMemory(
  id: string,
  fields: { text?: string; kind?: MemoryKind; importance?: number; confidence?: number },
): Promise<Memory> {
  const row = await tablesDB.updateRow<MemoryRow>({ databaseId, tableId: TABLES.memories, rowId: id, data: fields })
  return toMemory(row)
}

/** The user's edit. `userEdited` makes the row invisible to the extraction pass for good. */
export async function editMemory(
  id: string,
  fields: { text?: string; kind?: MemoryKind; importance?: number },
): Promise<Memory> {
  const row = await tablesDB.updateRow<MemoryRow>({
    databaseId,
    tableId: TABLES.memories,
    rowId: id,
    data: { ...fields, userEdited: true },
  })
  return toMemory(row)
}

export async function setMemoryPinned(id: string, pinned: boolean): Promise<Memory> {
  const row = await tablesDB.updateRow<MemoryRow>({ databaseId, tableId: TABLES.memories, rowId: id, data: { pinned } })
  return toMemory(row)
}

/** Stores a memory's vector and the embedder that made it (spec 18). */
export async function saveMemoryEmbedding(id: string, embedding: Array<number>, embeddingModel: string): Promise<void> {
  await tablesDB.updateRow<MemoryRow>({
    databaseId,
    tableId: TABLES.memories,
    rowId: id,
    data: { embedding: JSON.stringify(embedding), embeddingModel },
  })
}

/**
 * Drops a memory the way the pass does: kept, but marked superseded so lists skip it and the
 * user could restore it by hand (architecture section 11).
 */
export async function removeMemory(id: string): Promise<void> {
  await tablesDB.updateRow<MemoryRow>({
    databaseId,
    tableId: TABLES.memories,
    rowId: id,
    data: { supersededBy: 'removed' },
  })
}

/**
 * Applies the pass's ops (spec 14). Rows the user edited are invisible to the pass input and
 * are skipped here as a second guard; `delete` keeps the row with a `removed` marker. Returns
 * how many ops were applied.
 */
export async function applyMemoryOps(params: {
  userId: string
  personaId: string
  chatId: string
  ops: ReadonlyArray<MemoryOp>
  existing: ReadonlyArray<Memory>
}): Promise<number> {
  const existing = new Map(params.existing.map((m) => [m.id, m]))
  let applied = 0
  for (const op of params.ops) {
    if (op.op === 'add') {
      await createMemory({
        userId: params.userId,
        scope: op.scope,
        personaId: params.personaId,
        chatId: params.chatId,
        text: op.text,
        kind: op.kind,
        importance: op.importance,
        confidence: op.confidence,
        sources: op.sourceId ? [op.sourceId] : [],
      })
      applied += 1
    } else {
      const target = existing.get(op.id)
      if (!target || target.userEdited) continue
      if (op.op === 'update') {
        await updateMemory(op.id, { text: op.text, kind: op.kind, importance: op.importance, confidence: op.confidence })
        applied += 1
      } else {
        await tablesDB.updateRow({
          databaseId,
          tableId: TABLES.memories,
          rowId: op.id,
          data: { supersededBy: op.replacementId ?? 'removed' },
        })
        applied += 1
      }
    }
  }
  return applied
}

const TOUCH_AFTER_MS = 3_600_000

/**
 * Records that memories were used, so ranking can favour them later. Writes at most 12 rows and
 * skips anything touched within the last hour — retrieval happens every reply (spec 14).
 */
export async function touchMemories(
  memories: ReadonlyArray<Pick<Memory, 'id' | 'useCount' | 'lastUsedAt'>>,
): Promise<void> {
  const now = Date.now()
  const stale = memories
    .filter((m) => !m.lastUsedAt || now - new Date(m.lastUsedAt).getTime() > TOUCH_AFTER_MS)
    .slice(0, 12)
  await Promise.all(
    stale.map((m) =>
      tablesDB.updateRow<MemoryRow>({
        databaseId,
        tableId: TABLES.memories,
        rowId: m.id,
        data: { lastUsedAt: new Date(now).toISOString(), useCount: m.useCount + 1 },
      }),
    ),
  )
}
