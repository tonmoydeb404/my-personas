import { Query } from 'appwrite'
import type { Models } from 'appwrite'
import { appwriteConfig, ensureProfile, TABLES, tablesDB } from '#/lib/appwrite'
import type { AppUser } from '#/lib/appwrite'
import type { VaultRecord } from '#/lib/vault'
import { parseLastModels, parseProfileSettings, parseVaultRecord } from './profile'
import type { Profile, ProfileSettings } from './profile'

type ProfileRow = Models.Row & {
  userId: string
  displayName?: string | null
  vault?: string | null
  settings?: string | null
}

const { databaseId } = appwriteConfig

function toProfile(row: ProfileRow): Profile {
  const settings = parseProfileSettings(row.settings)
  return {
    id: row.$id,
    displayName: row.displayName ?? '',
    vault: parseVaultRecord(row.vault),
    settings,
    onboardedAt: typeof settings.onboardedAt === 'string' ? settings.onboardedAt : null,
    adaptationOff: Array.isArray(settings.adaptationOff)
      ? settings.adaptationOff.filter((id): id is string => typeof id === 'string')
      : [],
    lastModels: parseLastModels(settings.lastModels),
  }
}

async function findProfileRow(userId: string): Promise<ProfileRow | undefined> {
  const result = await tablesDB.listRows<ProfileRow>({
    databaseId,
    tableId: TABLES.profiles,
    queries: [Query.equal('userId', userId), Query.limit(1)],
  })
  return result.rows.at(0)
}

/** The user's profile. Creates it first if sign-in did not (for example an interrupted first sign-in). */
export async function getProfile(user: AppUser): Promise<Profile> {
  let row = await findProfileRow(user.$id)
  if (!row) {
    await ensureProfile(user)
    row = await findProfileRow(user.$id)
  }
  if (!row) throw new Error('Could not load your profile.')
  return toProfile(row)
}

/** Stores the vault record, or clears it with `null`. */
export async function saveVaultRecord(profileId: string, record: VaultRecord | null): Promise<void> {
  await tablesDB.updateRow({
    databaseId,
    tableId: TABLES.profiles,
    rowId: profileId,
    data: { vault: record ? JSON.stringify(record) : null },
  })
}

/** Changes the display name and/or settings. `settings` replaces the whole column, so pass the merged object. */
export async function updateProfile(
  profileId: string,
  changes: { displayName?: string; settings?: ProfileSettings },
): Promise<void> {
  await tablesDB.updateRow({
    databaseId,
    tableId: TABLES.profiles,
    rowId: profileId,
    data: {
      ...(changes.displayName !== undefined ? { displayName: changes.displayName } : {}),
      ...(changes.settings ? { settings: JSON.stringify(changes.settings) } : {}),
    },
  })
}
