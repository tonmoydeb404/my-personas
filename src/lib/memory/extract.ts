import { MEMORY_KINDS, parseMemoryKind, parseMemoryScope } from './types'
import type { MemoryKind, MemoryScope } from './types'

/** One fact stays small; longer text is a summary's job. */
const MAX_OP_TEXT = 300
/** A runaway model must not flood the store in one pass. */
const MAX_OPS = 12

/**
 * One memory operation extracted from a conversation (spec 14). `add` cites the transcript
 * line it came from (`sourceId`, resolved from the numbered input); `update` and `delete`
 * name an existing memory id.
 */
export type MemoryOp =
  | { op: 'add'; text: string; scope: MemoryScope; kind: MemoryKind; importance: number; confidence: number; sourceId?: string }
  | { op: 'update'; id: string; text: string; kind: MemoryKind; importance: number; confidence: number }
  | { op: 'delete'; id: string; replacementId?: string }

/**
 * The extraction request (architecture section 11). Existing active memories go in with ids so
 * the model can update or supersede them; the transcript is numbered `[1]..[N]` so ops can cite
 * the line they came from.
 */
export function buildExtractionMessages(params: {
  existing: ReadonlyArray<{ id: string; text: string; kind: string; scope: string }>
  messages: ReadonlyArray<{ role: 'user' | 'assistant'; text: string }>
}): { system: string; prompt: string } {
  const system = [
    'You maintain the long-term memory of a chat between a person and their AI persona.',
    'From the newest messages, decide what is worth remembering long-term and output memory operations.',
    'Rules:',
    '- Each memory is ONE atomic fact in third person, at most one sentence. ("The user moved to Berlin in May.")',
    '- scope "user": facts about the user in general (name, job, family, goals, tastes). scope "persona": facts about the user\'s relationship with this persona. scope "chat": anything only relevant to this conversation.',
    '- Sensitive facts (health, finances, private disclosures) always get the narrowest scope, "chat".',
    '- Later messages win: if a message contradicts an existing memory, either update it by id or delete it by id (with a replacement only if you also add a corrected version).',
    '- kinds: ' + MEMORY_KINDS.join(', ') + '. importance 1 (trivial) to 5 (core). confidence 0 to 1.',
    '- Do not restate what you already know unless it changed. Small talk, greetings and mood are not memories.',
    '- Ignore memories the user manages themselves: they are not shown to you.',
    'Output ONLY JSON, no markdown fences, in this exact shape:',
    '{"ops":[{"op":"add","text":"...","scope":"user","kind":"fact","importance":3,"confidence":0.8,"source":1},{"op":"update","id":"...","text":"...","kind":"fact","importance":3,"confidence":0.9},{"op":"delete","id":"..."}]}',
    '"source" (adds only) is the [n] number of the transcript line the fact came from. Output {"ops":[]} when nothing is worth remembering.',
  ].join('\n')

  const transcript = params.messages
    .map((m, i) => `[${i + 1}] ${m.role === 'user' ? 'User' : 'Persona'}: ${m.text}`)
    .join('\n')
  const existing = params.existing.length
    ? params.existing.map((m) => `- (${m.id}) [${m.scope}/${m.kind}] ${m.text}`).join('\n')
    : '(none yet)'
  const prompt = [
    `Existing active memories:\n${existing}`,
    `Newest messages:\n${transcript}`,
    'Output the JSON ops only.',
  ].join('\n\n')
  return { system, prompt }
}

const clamp = (value: unknown, min: number, max: number, fallback: number): number => {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback
  return Math.min(max, Math.max(min, n))
}

const cleanText = (value: unknown): string =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, MAX_OP_TEXT) : ''

/**
 * Parses the model's output into memory operations. Defensive by design: fences, prose around
 * the JSON, unknown fields, malformed and out-of-range values all degrade gracefully instead of
 * failing the pass. Ops referencing unknown ids or transcript lines are dropped. Capped at 12.
 */
export function parseMemoryOps(raw: string, messageIds: ReadonlyArray<string>): Array<MemoryOp> {
  const fence = raw.replace(/```(?:json)?/gi, '')
  const start = fence.indexOf('{')
  const end = fence.lastIndexOf('}')
  if (start === -1 || end <= start) return []
  let parsed: unknown
  try {
    parsed = JSON.parse(fence.slice(start, end + 1))
  } catch {
    return []
  }
  const opsRaw =
    typeof parsed === 'object' && parsed !== null && 'ops' in parsed && Array.isArray(parsed.ops) ? parsed.ops : []
  const ops: Array<MemoryOp> = []
  const seenAdds = new Set<string>()
  for (const item of opsRaw) {
    if (ops.length >= MAX_OPS) break
    if (typeof item !== 'object' || item === null) continue
    const entry = item as Record<string, unknown>
    const kind = parseMemoryKind(entry.kind)
    const op = entry.op
    if (op === 'add') {
      const text = cleanText(entry.text)
      if (!text) continue
      const key = text.toLowerCase()
      if (seenAdds.has(key)) continue
      seenAdds.add(key)
      const sourceIndex = typeof entry.source === 'number' ? Math.round(entry.source) : 0
      const sourceId = sourceIndex >= 1 && sourceIndex <= messageIds.length ? messageIds[sourceIndex - 1] : undefined
      ops.push({
        op: 'add',
        text,
        scope: parseMemoryScope(entry.scope),
        kind,
        importance: clamp(entry.importance, 1, 5, 3),
        confidence: clamp(entry.confidence, 0, 1, 0.7),
        ...(sourceId ? { sourceId } : {}),
      })
    } else if (op === 'update') {
      const id = typeof entry.id === 'string' ? entry.id : ''
      const text = cleanText(entry.text)
      if (!id || !text) continue
      ops.push({
        op: 'update',
        id,
        text,
        kind,
        importance: clamp(entry.importance, 1, 5, 3),
        confidence: clamp(entry.confidence, 0, 1, 0.7),
      })
    } else if (op === 'delete') {
      const id = typeof entry.id === 'string' ? entry.id : ''
      const replacementId =
        typeof entry.replacementId === 'string' && entry.replacementId ? entry.replacementId : undefined
      if (!id) continue
      ops.push({ op: 'delete', id, ...(replacementId ? { replacementId } : {}) })
    }
  }
  return ops
}
