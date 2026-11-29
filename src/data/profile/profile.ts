import type { VaultRecord } from '#/lib/vault'

/** Contents of `profiles.settings`. Only the keys the app reads are typed. */
export type ProfileSettings = { onboardedAt?: string; adaptationOff?: string[] } & Record<string, unknown>

/** The user's profile row (architecture section 5). */
export type Profile = {
  id: string
  displayName: string
  /** The wrapped-key record, or `null` until the user creates a vault. */
  vault: VaultRecord | null
  /** The `settings` column as an object (unknown keys are preserved when saving). */
  settings: ProfileSettings
  /** ISO time the user finished onboarding, or `null` if they have not (spec 07). */
  onboardedAt: string | null
  /** Personas whose style adaptation is turned off (spec 15). */
  adaptationOff: Array<string>
}

/** Reads the `settings` column. Anything that is not a JSON object becomes an empty object. */
export function parseProfileSettings(raw: string | null | undefined): ProfileSettings {
  if (!raw) return {}
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) return value as ProfileSettings
  } catch {
    // Fall through: unreadable settings count as empty.
  }
  return {}
}

/** Reads the `vault` column. Anything that is not a valid v1 record is treated as "no vault". */
export function parseVaultRecord(raw: string | null | undefined): VaultRecord | null {
  if (!raw) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (
      typeof value === 'object' &&
      value !== null &&
      'v' in value && value.v === 1 &&
      'id' in value && typeof value.id === 'string' &&
      'methods' in value && Array.isArray(value.methods)
    ) {
      return value as VaultRecord
    }
  } catch {
    // Fall through: unreadable data counts as no vault.
  }
  return null
}
