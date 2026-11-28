import { fromBase64Url, fromUtf8, randomBytes, toBase64Url, toBytes, utf8 } from './bytes'
import type { PassphraseMethod, Sealed, VaultRecord } from './types'

/**
 * Vault cryptography (spec 06). Everything here is pure WebCrypto with no I/O,
 * so it can be unit-tested and reviewed in isolation.
 *
 * Model: one random 256-bit vault key (VK) encrypts every secret. VK is stored
 * only *wrapped* (encrypted) by a key derived from the user's passphrase, so
 * changing the passphrase later never re-encrypts the secrets.
 */

/** OWASP's current minimum for PBKDF2-HMAC-SHA256. */
export const PBKDF2_ITERATIONS = 600_000
export const MIN_PASSPHRASE_LENGTH = 12

const IV_LENGTH = 12

/** Returns a message if the passphrase is not acceptable, otherwise `null`. */
export function validatePassphrase(passphrase: string): string | null {
  if (passphrase.length < MIN_PASSPHRASE_LENGTH) {
    return `Use at least ${MIN_PASSPHRASE_LENGTH} characters. A few random words work well.`
  }
  return null
}

/** Creates a new random vault key. Extractable so it can be wrapped for each method. */
export function generateVaultKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
}

/** Encrypts bytes with AES-GCM. `aad` is authenticated but not stored. */
export async function seal(key: CryptoKey, plaintext: Uint8Array, aad?: Uint8Array): Promise<Sealed> {
  const iv = randomBytes(IV_LENGTH)
  const params: AesGcmParams = { name: 'AES-GCM', iv }
  if (aad) params.additionalData = toBytes(aad)
  const ct = await crypto.subtle.encrypt(params, key, toBytes(plaintext))
  return { iv: toBase64Url(iv), ct: toBase64Url(new Uint8Array(ct)) }
}

/** Decrypts a sealed value. Throws if the key, data or `aad` are wrong or the data was altered. */
export async function open(key: CryptoKey, sealed: Sealed, aad?: Uint8Array): Promise<Uint8Array> {
  const params: AesGcmParams = { name: 'AES-GCM', iv: fromBase64Url(sealed.iv) }
  if (aad) params.additionalData = toBytes(aad)
  const plaintext = await crypto.subtle.decrypt(params, key, fromBase64Url(sealed.ct))
  return new Uint8Array(plaintext)
}

/** Derives a wrapping key from a passphrase with PBKDF2-SHA256. */
export async function deriveKekFromPassphrase(
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', utf8(passphrase), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: toBytes(salt), iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

/** Encrypts the vault key under a wrapping key. */
export async function wrapVaultKey(vaultKey: CryptoKey, kek: CryptoKey): Promise<Sealed> {
  const raw = await crypto.subtle.exportKey('raw', vaultKey)
  return seal(kek, new Uint8Array(raw))
}

/** Recovers the vault key. Fails (throws) if the wrapping key is wrong. */
export async function unwrapVaultKey(wrapped: Sealed, kek: CryptoKey): Promise<CryptoKey> {
  const raw = await open(kek, wrapped)
  return crypto.subtle.importKey('raw', toBytes(raw), { name: 'AES-GCM', length: 256 }, true, [
    'encrypt',
    'decrypt',
  ])
}

/** Builds a passphrase unlock method that wraps `vaultKey`. */
export async function createPassphraseMethod(
  vaultKey: CryptoKey,
  passphrase: string,
): Promise<PassphraseMethod> {
  const problem = validatePassphrase(passphrase)
  if (problem) throw new Error(problem)
  const salt = randomBytes(16)
  const kek = await deriveKekFromPassphrase(passphrase, salt, PBKDF2_ITERATIONS)
  return {
    id: crypto.randomUUID(),
    type: 'passphrase',
    createdAt: new Date().toISOString(),
    kdf: { iterations: PBKDF2_ITERATIONS, salt: toBase64Url(salt) },
    wrapped: await wrapVaultKey(vaultKey, kek),
  }
}

/** Creates a brand-new vault protected by a passphrase. */
export async function createVault(
  passphrase: string,
): Promise<{ record: VaultRecord; vaultKey: CryptoKey }> {
  const vaultKey = await generateVaultKey()
  const method = await createPassphraseMethod(vaultKey, passphrase)
  return { record: { v: 1, id: crypto.randomUUID(), methods: [method] }, vaultKey }
}

/**
 * Unlocks with a passphrase by trying each passphrase method.
 * Returns `null` for a wrong passphrase (AES-GCM authentication fails).
 */
export async function unlockWithPassphrase(
  record: VaultRecord,
  passphrase: string,
): Promise<CryptoKey | null> {
  for (const method of record.methods) {
    try {
      const kek = await deriveKekFromPassphrase(
        passphrase,
        fromBase64Url(method.kdf.salt),
        method.kdf.iterations,
      )
      return await unwrapVaultKey(method.wrapped, kek)
    } catch {
      // Wrong passphrase for this method; try the next one.
    }
  }
  return null
}

const aadFor = (userId: string) => utf8(`personas:secret:${userId}`)

/** Encrypts an API key for storage. Bound to `userId`, so it cannot be replayed on another account. */
export function encryptApiKey(vaultKey: CryptoKey, userId: string, apiKey: string): Promise<Sealed> {
  return seal(vaultKey, utf8(JSON.stringify({ apiKey })), aadFor(userId))
}

/** Decrypts an API key. Throws if the key, owner or data are wrong. */
export async function decryptApiKey(vaultKey: CryptoKey, userId: string, sealed: Sealed): Promise<string> {
  const plaintext = await open(vaultKey, sealed, aadFor(userId))
  const parsed: unknown = JSON.parse(fromUtf8(plaintext))
  if (typeof parsed !== 'object' || parsed === null || !('apiKey' in parsed) || typeof parsed.apiKey !== 'string') {
    throw new Error('Stored key is malformed.')
  }
  return parsed.apiKey
}
