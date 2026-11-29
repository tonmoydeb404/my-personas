import type { MeasuredStyle, RelationshipState } from '#/lib/memory'

/** The measured style profile and relationship state of a user–persona pair (section 12). */
export type StyleCard = {
  id: string
  personaId: string
  measured: MeasuredStyle
  relationship: RelationshipState
  updatedAt: string
}
