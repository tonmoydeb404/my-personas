/**
 * Optional "remember on this device" storage for the vault key (spec 06).
 *
 * The key is stored in IndexedDB as a **non-extractable** CryptoKey: scripts can
 * use it but can never read its raw bytes. Each entry is tagged with the vault id
 * so a key from a vault that was reset and recreated is ignored.
 */
const DB_NAME = 'personas-vault'
const STORE = 'device-keys'

type Entry = { vaultId: string; key: CryptoKey }

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Could not open the device store.'))
  })
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = work(db.transaction(STORE, mode).objectStore(STORE))
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('Device store request failed.'))
    })
  } finally {
    db.close()
  }
}

/** Stores a non-extractable copy of the vault key for this user on this device. */
export async function saveDeviceKey(userId: string, vaultId: string, vaultKey: CryptoKey): Promise<void> {
  const raw = await crypto.subtle.exportKey('raw', vaultKey)
  const key = await crypto.subtle.importKey('raw', raw, { name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ])
  const entry: Entry = { vaultId, key }
  await run('readwrite', (store) => store.put(entry, userId))
}

/** Returns the remembered key if it belongs to the given vault, otherwise `null`. */
export async function loadDeviceKey(userId: string, vaultId: string): Promise<CryptoKey | null> {
  try {
    const entry = await run<Entry | undefined>('readonly', (store) => store.get(userId))
    return entry && entry.vaultId === vaultId ? entry.key : null
  } catch {
    return null
  }
}

export async function clearDeviceKey(userId: string): Promise<void> {
  try {
    await run('readwrite', (store) => store.delete(userId))
  } catch {
    // Nothing to clear if the store is unavailable.
  }
}
