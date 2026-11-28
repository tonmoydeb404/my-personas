import { describe, expect, it } from 'vitest'
import { fromBase64Url, toBase64Url, utf8 } from './bytes'
import {
  createPassphraseMethod,
  createVault,
  decryptApiKey,
  encryptApiKey,
  generateVaultKey,
  open,
  seal,
  unlockWithPassphrase,
  validatePassphrase,
} from './crypto'

const PASSPHRASE = 'correct horse battery staple'

describe('base64url', () => {
  it('round-trips arbitrary bytes', () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 251, 252, 253, 254, 255])
    expect(Array.from(fromBase64Url(toBase64Url(bytes)))).toEqual(Array.from(bytes))
  })
})

describe('seal / open', () => {
  it('round-trips', async () => {
    const key = await generateVaultKey()
    const sealed = await seal(key, utf8('hello'))
    expect(new TextDecoder().decode(await open(key, sealed))).toBe('hello')
  })

  it('uses a fresh IV every time', async () => {
    const key = await generateVaultKey()
    const a = await seal(key, utf8('same'))
    const b = await seal(key, utf8('same'))
    expect(a.iv).not.toBe(b.iv)
    expect(a.ct).not.toBe(b.ct)
  })

  it('rejects a different key', async () => {
    const sealed = await seal(await generateVaultKey(), utf8('secret'))
    await expect(open(await generateVaultKey(), sealed)).rejects.toThrow()
  })

  it('rejects tampered ciphertext', async () => {
    const key = await generateVaultKey()
    const sealed = await seal(key, utf8('secret'))
    const bytes = fromBase64Url(sealed.ct)
    bytes[0] ^= 1
    await expect(open(key, { ...sealed, ct: toBase64Url(bytes) })).rejects.toThrow()
  })
})

describe('passphrase vault', () => {
  it('creates a vault that unlocks with the right passphrase and rejects a wrong one', async () => {
    const { record, vaultKey } = await createVault(PASSPHRASE)
    const sealed = await encryptApiKey(vaultKey, 'user-1', 'sk-test-123')

    const unlocked = await unlockWithPassphrase(record, PASSPHRASE)
    expect(unlocked).not.toBeNull()
    expect(await decryptApiKey(unlocked as CryptoKey, 'user-1', sealed)).toBe('sk-test-123')

    expect(await unlockWithPassphrase(record, 'not the passphrase!')).toBeNull()
  })

  it('stores no plaintext secret in the record', async () => {
    const { record } = await createVault(PASSPHRASE)
    expect(JSON.stringify(record)).not.toContain(PASSPHRASE)
  })

  it('gives every new vault its own id', async () => {
    const a = await createVault(PASSPHRASE)
    const b = await createVault(PASSPHRASE)
    expect(a.record.id).not.toBe(b.record.id)
  })

  it('only requires a non-empty passphrase', async () => {
    expect(validatePassphrase('')).not.toBeNull()
    expect(validatePassphrase('x')).toBeNull()
    expect(validatePassphrase(PASSPHRASE)).toBeNull()
    await expect(createVault('')).rejects.toThrow()
    const { record, vaultKey } = await createVault('abc')
    expect(await unlockWithPassphrase(record, 'abc')).not.toBeNull()
    expect(vaultKey).toBeDefined()
  })

  it('unlocks with any of several passphrase methods that wrap the same vault key', async () => {
    const { record, vaultKey } = await createVault(PASSPHRASE)
    const second = await createPassphraseMethod(vaultKey, 'a different long passphrase')
    const both = { ...record, methods: [...record.methods, second] }
    const sealed = await encryptApiKey(vaultKey, 'u', 'key')

    for (const phrase of [PASSPHRASE, 'a different long passphrase']) {
      const key = await unlockWithPassphrase(both, phrase)
      expect(await decryptApiKey(key as CryptoKey, 'u', sealed)).toBe('key')
    }
  })
})

describe('API key encryption', () => {
  it('is bound to the user id', async () => {
    const vaultKey = await generateVaultKey()
    const sealed = await encryptApiKey(vaultKey, 'alice', 'sk-alice')
    await expect(decryptApiKey(vaultKey, 'bob', sealed)).rejects.toThrow()
  })

  it('does not contain the key in the stored value', async () => {
    const vaultKey = await generateVaultKey()
    const sealed = await encryptApiKey(vaultKey, 'alice', 'sk-very-secret')
    expect(JSON.stringify(sealed)).not.toContain('sk-very-secret')
  })
})
