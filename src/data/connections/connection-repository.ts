import { ID, Query } from 'appwrite'
import type { Models } from 'appwrite'
import { appwriteConfig, ownerPermissions, TABLES, tablesDB } from '#/lib/appwrite'
import { isProviderId } from '#/lib/providers'
import type { Sealed } from '#/lib/vault'
import type { Connection, ConnectionInput } from './connection'

type ConnectionRow = Models.Row & {
  userId: string
  provider: string
  label: string
  baseUrl?: string | null
  secret: string
}

const { databaseId } = appwriteConfig

function parseSealed(raw: string): Sealed | null {
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value === 'object' && value !== null && 'iv' in value && 'ct' in value &&
        typeof value.iv === 'string' && typeof value.ct === 'string') {
      return { iv: value.iv, ct: value.ct }
    }
  } catch {
    // Unreadable ciphertext: the connection is skipped below.
  }
  return null
}

/** Rows with an unknown provider or unreadable ciphertext are skipped rather than crashing the list. */
function toConnection(row: ConnectionRow): Connection | null {
  const secret = parseSealed(row.secret)
  if (!secret || !isProviderId(row.provider)) return null
  return {
    id: row.$id,
    provider: row.provider,
    label: row.label,
    baseUrl: row.baseUrl ?? '',
    secret,
    createdAt: row.$createdAt,
  }
}

/** All of the user's connections, oldest first. Capped at 100. */
export async function listConnections(): Promise<Array<Connection>> {
  const result = await tablesDB.listRows<ConnectionRow>({
    databaseId,
    tableId: TABLES.providerConfigs,
    queries: [Query.orderAsc('$createdAt'), Query.limit(100)],
  })
  return result.rows.map(toConnection).filter((c): c is Connection => c !== null)
}

export async function createConnection(userId: string, input: ConnectionInput): Promise<void> {
  await tablesDB.createRow({
    databaseId,
    tableId: TABLES.providerConfigs,
    rowId: ID.unique(),
    data: {
      userId,
      provider: input.provider,
      label: input.label,
      baseUrl: input.baseUrl,
      secret: JSON.stringify(input.secret),
    },
    permissions: ownerPermissions(userId),
  })
}

export async function deleteConnection(id: string): Promise<void> {
  await tablesDB.deleteRow({ databaseId, tableId: TABLES.providerConfigs, rowId: id })
}

/** Removes every connection. Used when the vault is reset, since the keys can no longer be decrypted. */
export async function deleteAllConnections(): Promise<void> {
  const result = await tablesDB.listRows<ConnectionRow>({
    databaseId,
    tableId: TABLES.providerConfigs,
    queries: [Query.limit(100)],
  })
  await Promise.all(result.rows.map((row) => deleteConnection(row.$id)))
}
