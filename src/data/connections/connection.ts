import type { ProviderId } from '#/lib/providers'
import type { Sealed } from '#/lib/vault'

/**
 * One saved account on an AI provider. A user can have many, including several
 * on the same provider (spec 06). The API key is only ever present as ciphertext.
 */
export type Connection = {
  id: string
  provider: ProviderId
  label: string
  /** API base URL (fixed for most providers; user-supplied for Azure and custom endpoints). */
  baseUrl: string
  /** The API key, encrypted with the vault key. */
  secret: Sealed
  createdAt: string
}

/** What the settings form collects before the key is encrypted. */
export type ConnectionInput = {
  provider: ProviderId
  label: string
  baseUrl: string
  secret: Sealed
}
