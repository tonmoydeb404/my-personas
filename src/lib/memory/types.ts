/** Memory domain vocabulary shared by the extraction pipeline and the data layer (spec 14). */

export const MEMORY_SCOPES = ['user', 'persona', 'chat'] as const
export type MemoryScope = (typeof MEMORY_SCOPES)[number]

export const MEMORY_KINDS = ['fact', 'preference', 'relationship', 'event', 'goal', 'style'] as const
export type MemoryKind = (typeof MEMORY_KINDS)[number]

/** Reads a scope from model output; anything else falls back to the narrowest tier (`chat`). */
export function parseMemoryScope(value: unknown): MemoryScope {
  return MEMORY_SCOPES.find((s) => s === value) ?? 'chat'
}

/** Reads a kind from model output; anything else falls back to the generic `fact`. */
export function parseMemoryKind(value: unknown): MemoryKind {
  return MEMORY_KINDS.find((k) => k === value) ?? 'fact'
}
