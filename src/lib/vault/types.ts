/** AES-GCM output: a random 12-byte IV and the ciphertext (with auth tag), both base64url. */
export type Sealed = { iv: string; ct: string }

/** Unlocks the vault with a passphrase the user knows. */
export type PassphraseMethod = {
  id: string
  type: 'passphrase'
  createdAt: string
  kdf: { iterations: number; salt: string }
  wrapped: Sealed
}

/** The ways to unlock a vault. Only a passphrase exists today; the union leaves room to add more. */
export type VaultMethod = PassphraseMethod

/**
 * What is stored in `profiles.vault`. Holds the vault key wrapped once per unlock
 * method, and no plaintext secrets (see spec 06).
 */
export type VaultRecord = {
  v: 1
  /** Identifies this vault. A new vault gets a new id, which invalidates device-remembered keys. */
  id: string
  methods: Array<VaultMethod>
}
