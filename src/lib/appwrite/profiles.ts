import { AppwriteException, ID, Query } from 'appwrite'
import type { Models } from 'appwrite'
import { appwriteConfig, TABLES } from './config'
import { tablesDB } from './client'
import { ownerPermissions } from './permissions'

/**
 * Creates the user's `profiles` row on first sign-in. Safe to call repeatedly.
 * The profile later holds vault metadata and settings (architecture sections 5, 6).
 */
export async function ensureProfile(user: Models.User<Models.Preferences>): Promise<void> {
  const { databaseId } = appwriteConfig
  const existing = await tablesDB.listRows({
    databaseId,
    tableId: TABLES.profiles,
    queries: [Query.equal('userId', user.$id), Query.limit(1)],
  })
  if (existing.total > 0) return

  try {
    await tablesDB.createRow({
      databaseId,
      tableId: TABLES.profiles,
      rowId: ID.unique(),
      data: { userId: user.$id, displayName: user.name },
      permissions: ownerPermissions(user.$id),
    })
  } catch (error) {
    // Two tabs raced: the unique index on `userId` rejected the second insert. That is fine.
    if (error instanceof AppwriteException && error.code === 409) return
    throw error
  }
}
