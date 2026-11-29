import { measureStyle, relationshipState, renderStyleLine } from '#/lib/memory'
import { listUserMessagesByPersona } from '../chats'
import { getStyleCardRow, saveStyleCardRow } from './style-card-repository'
import type { StyleCard } from './style-card'

/**
 * Recomputes the style card for a user–persona pair (spec 15): measures the user's latest
 * messages across the persona's chats, derives the relationship from count and span, and saves
 * only when the rendered line actually changed (Appwrite writes are not free). Returns the
 * current card either way; `sample: 0` cards are not persisted.
 */
export async function refreshStyleCard(userId: string, personaId: string): Promise<StyleCard | null> {
  const corpus = await listUserMessagesByPersona(personaId)
  const measured = measureStyle(corpus.map((m) => ({ text: m.text, createdAt: m.createdAt })))
  if (measured.sample === 0) return await getStyleCardRow(userId, personaId)
  const spanDays =
    corpus.length === 0
      ? 0
      : (Date.now() - new Date(corpus[corpus.length - 1].createdAt).getTime()) / 86_400_000
  const relationship = relationshipState(corpus.length, spanDays)
  const rendered = renderStyleLine(measured)
  const current = await getStyleCardRow(userId, personaId)
  const currentLine = current ? renderStyleLine(current.measured) : ''
  if (current && currentLine === rendered && current.relationship === relationship) return current
  return await saveStyleCardRow(userId, personaId, { measured, relationship })
}
