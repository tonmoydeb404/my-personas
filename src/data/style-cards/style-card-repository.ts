import { ID, Query } from 'appwrite'
import type { Models } from 'appwrite'
import { appwriteConfig, ownerPermissions, TABLES, tablesDB } from '#/lib/appwrite'
import type { MeasuredStyle, RelationshipState } from '#/lib/memory'
import type { StyleCard } from './style-card'

type StyleCardRow = Models.Row & {
  userId: string
  personaId: string
  data: string
  relationship?: string | null
}

const { databaseId } = appwriteConfig

/** Reads the `data` column defensively; anything malformed becomes an empty sample. */
function parseData(raw: string): MeasuredStyle {
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value === 'object' && value !== null && 'measured' in value) {
      const m: unknown = value.measured
      if (typeof m === 'object' && m !== null && 'sample' in m && typeof m.sample === 'number') {
        const s = m as Partial<MeasuredStyle>
        return {
          avgChars: s.avgChars ?? 0,
          emojiRate: s.emojiRate ?? 0,
          lowercaseRatio: s.lowercaseRatio ?? 0,
          exclaimRate: s.exclaimRate ?? 0,
          questionRate: s.questionRate ?? 0,
          topHour: s.topHour ?? 12,
          sample: m.sample,
        }
      }
    }
  } catch {
    // Fall through to the empty measurement.
  }
  return { avgChars: 0, emojiRate: 0, lowercaseRatio: 0, exclaimRate: 0, questionRate: 0, topHour: 12, sample: 0 }
}

/** The column is an enum with snake_case elements; the app type uses the spaced wording. */
const RELATIONSHIP_ENUM: Record<RelationshipState, string> = {
  'just met': 'just_met',
  comfortable: 'comfortable',
  close: 'close',
}

function parseRelationship(raw: string | null | undefined): RelationshipState {
  return raw === 'comfortable' || raw === 'close' || raw === 'just_met' ? (raw.replace('_', ' ') as RelationshipState) : 'just met'
}

function toStyleCard(row: StyleCardRow): StyleCard {
  return {
    id: row.$id,
    personaId: row.personaId,
    measured: parseData(row.data),
    relationship: parseRelationship(row.relationship),
    updatedAt: row.$updatedAt,
  }
}

/** The style card of a user–persona pair, or `null` before the first measurement (spec 15). */
export async function getStyleCardRow(userId: string, personaId: string): Promise<StyleCard | null> {
  const result = await tablesDB.listRows<StyleCardRow>({
    databaseId,
    tableId: TABLES.styleCards,
    // The composite index is (userId, personaId); filtering by personaId alone finds no index (400).
    queries: [Query.equal('userId', userId), Query.equal('personaId', personaId), Query.limit(1)],
  })
  const row = result.rows.at(0)
  return row ? toStyleCard(row) : null
}

/** Creates or updates the one card of this user–persona pair. `userId` is needed on create. */
export async function saveStyleCardRow(
  userId: string,
  personaId: string,
  card: { measured: MeasuredStyle; relationship: RelationshipState },
): Promise<StyleCard> {
  const data = JSON.stringify({ v: 1, measured: card.measured })
  const existing = await getStyleCardRow(userId, personaId)
  if (existing) {
    const row = await tablesDB.updateRow<StyleCardRow>({
      databaseId,
      tableId: TABLES.styleCards,
      rowId: existing.id,
      data: { data, relationship: RELATIONSHIP_ENUM[card.relationship] },
    })
    return toStyleCard(row)
  }
  const row = await tablesDB.createRow<StyleCardRow>({
    databaseId,
    tableId: TABLES.styleCards,
    rowId: ID.unique(),
    data: { userId, personaId, data, relationship: RELATIONSHIP_ENUM[card.relationship] },
    permissions: ownerPermissions(userId),
  })
  return toStyleCard(row)
}
