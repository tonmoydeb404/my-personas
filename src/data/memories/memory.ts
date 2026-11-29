import type { MemoryKind, MemoryScope } from '#/lib/memory'

/** One stored memory. Mirrors the `memories` table (architecture section 5, spec 14). */
export type Memory = {
  id: string
  scope: MemoryScope
  /** `userId`, `personaId` or `chatId`, per `scope`. */
  scopeId: string
  text: string
  kind: MemoryKind
  /** 1 (trivial) to 5 (core). */
  importance: number
  /** 0 to 1, from the extraction pass. */
  confidence: number
  /** Message ids that justify the memory. */
  sources: Array<string>
  /** The vector from the persona's embedder, once lazily computed (spec 18). */
  embedding: Array<number> | null
  /** Which embedder made the vector; vectors from different makers are never compared. */
  embeddingModel: string | null
  /** Set instead of hard-deleting: `'removed'` when the pass dropped it, or the replacing id. */
  supersededBy: string | null
  /** Set on any user edit; the pass can never touch the row again. */
  userEdited: boolean
  pinned: boolean
  useCount: number
  lastUsedAt: string | null
  createdAt: string
}
