# 06 · Key vault and provider connections

> Status: done · Depends on: 00 (sections 6, 7), 04, 05 · Last updated: 2026-11-28

## Goal
Let the user save API keys for AI providers so that they sync across devices, while Appwrite (and anyone with database access) can only ever see ciphertext. The user can hold several connections, including several on one provider, and unlocks them with a vault passphrase.

## Scope
**In:**
- `src/lib/vault`: pure crypto (key generation, passphrase key-wrapping, AES-GCM encrypt/decrypt) and an opt-in device store. Unit-tested.
- Vault record stored in `profiles.vault`; encrypted keys stored in `provider_configs.secret`.
- Vault lifecycle: set up, unlock, lock, "remember on this device", reset.
- Provider registry (OpenRouter, xAI, Azure AI Foundry, custom OpenAI-compatible) and a connection check.
- Settings screen at `/app/settings`: vault status and connections list/add/remove.

**Out (deliberately):** passkeys (see Decisions), changing the passphrase, calling models for chat (next spec), model pickers and per-persona model slots, embeddings.

## Verified facts (2026-11-28)
| Claim | Result | How |
|---|---|---|
| OpenRouter accepts browser requests | Yes. `Access-Control-Allow-Origin: *`; preflight allows `Authorization`, `Content-Type`, `HTTP-Referer`, `X-Title` | `curl` preflight and POST from origin `http://localhost:3000`, then confirmed from the owner's Chrome |
| xAI accepts browser requests | Yes. Preflight and responses send `*` for origin, headers and methods | same |
| OpenAI accepts browser requests (reference) | Yes | `curl` |
| Anthropic accepts plain browser requests | No: preflight has no allow-origin. It needs its dedicated browser-access header; out of scope for launch providers | `curl` |
| Azure AI Foundry accepts browser requests | **Unverified.** Endpoints are per resource and nonexistent hosts do not resolve, so it can only be tested with a real resource hostname | attempted |
| Key checks | OpenRouter `GET /key` needs auth (401 otherwise); `GET /models` is public so it proves nothing about the key. xAI `GET /models` rejects a bad key (HTTP 400) | `curl` with an invalid key; confirmed in the owner's Chrome |

## Decisions
| Decision | Why | Rejected |
|---|---|---|
| **Passphrase only. Passkeys were considered and dropped** (owner decision, 2026-11-28) | Simpler to build, test and explain; works the same on every device and browser, with no origin-bound credentials | Passkeys with WebAuthn PRF (biometric unlock; uneven device support and a dev/production origin split) |
| One random 256-bit **vault key (VK)** encrypts every API key; VK is stored *wrapped* by a key derived from the passphrase | Changing the passphrase later never re-encrypts the keys | Deriving the data key directly from the passphrase |
| PBKDF2-SHA256, 600,000 iterations, random 16-byte salt. **No minimum passphrase length** (owner decision, 2026-11-28); it only has to be non-empty | The iteration count meets current OWASP guidance; built into WebCrypto, so no dependency. The owner prefers no forced length. The trade-off: anyone who obtains the stored ciphertext can try guesses offline, so a short passphrase is easy to crack | A 12-character minimum (earlier version); Argon2id (needs a WASM dependency; revisit later) |
| `VaultRecord.methods` stays an array of `{type: 'passphrase', ...}` | Existing data stays valid and another unlock method can be added later without a migration | A bare passphrase field |
| AES-GCM with a fresh 12-byte IV per encryption; the user id is bound as additional authenticated data | Ciphertext cannot be moved to another user's rows | No AAD |
| A wrong passphrase is detected by AES-GCM authentication when unwrapping | No separate "check" value to store or leak | A stored verifier |
| VK lives in memory, never in `localStorage`. "Remember on this device" stores a **non-extractable** copy in IndexedDB, opt-in, tagged with the vault id | Convenience without exposing raw key bytes; a reset-and-recreated vault invalidates stale copies | Persisting raw VK |
| No vault recovery. Reset deletes the vault record **and** all saved connections | Zero-knowledge means we cannot recover; the user re-enters keys | Escrow |
| Connections are rows in `provider_configs`: many per user, many per provider | Matches architecture section 7 | One key per provider |
| `lib/providers` is a plain registry (no AI SDK yet) describing base URL, auth header and how to check a key | The chat spec adds SDK factories on the same registry | Wiring the SDK now |
| Azure keys use the `api-key` header and a user-supplied endpoint; no key check until a real resource is available | Cannot be verified here | Guessing CORS behavior |

## Design
**Vault record** (`profiles.vault`, JSON; contains no plaintext secrets):
```ts
type VaultRecord = { v: 1; id: string; methods: Array<PassphraseMethod> }
type PassphraseMethod = { id; type: 'passphrase'; createdAt; kdf: { iterations; salt }; wrapped: Sealed }
type Sealed = { iv: string; ct: string }   // base64url
```
**Stored secret** (`provider_configs.secret`): `Sealed` of `{"apiKey": "..."}` under VK, with the user id as AAD.

**State machine:** `loading -> no-vault -> unlocked` after setup; `loading -> locked -> unlocked` on later visits (or straight to `unlocked` when the device remembers the key); `lock()` returns to `locked` and forgets the device copy; reset returns to `no-vault`.

**Check a connection** (`lib/providers`): OpenRouter `GET /key`, xAI `GET /models`, custom OpenAI-compatible `GET /models`; Azure is saved without a check. A network or CORS failure is reported as "unreachable" and offers "Save anyway"; a rejected key is not saved.

**UI:** the settings area under `/app/settings` (static route beside `$personaId`), split into pages by spec 09: `/app/settings/vault` and `/app/settings/connections`. Entry points: the Settings icon in the desktop rail and a settings link in the mobile persona list header.

## How it was built
- **`src/lib/vault/`** (no React or Appwrite): `crypto.ts` (vault key, AES-GCM `seal`/`open`, PBKDF2, wrap/unwrap, `createVault`, `unlockWithPassphrase`, `encryptApiKey`/`decryptApiKey`), `device-store.ts` (IndexedDB "remember on this device"), `bytes.ts`, `types.ts`. Tests in `crypto.test.ts` (Vitest, `pnpm test`).
- **`src/lib/providers/`:** `PROVIDERS` registry and `checkConnection`, which separates "key rejected" from "unreachable".
- **`src/data/`:** `profile` (profile row and vault record), `connections` (rows in `provider_configs`, ciphertext only), `vault` (`VaultProvider` and `useVault`: the state machine and actions). `useRealtimeSync` also watches `profiles` and `provider_configs`, so a vault created or reset on another device shows up here.
- **`src/features/settings/`:** the vault and connections pages (`VaultPage`, `ConnectionsPage`) and `VaultUnlockedPanel`; see spec 09 for the page structure. The setup and unlock forms live in `src/features/vault/` (spec 07), which also puts them in a required onboarding modal.
- **Route and navigation:** `/app/settings/*`; links from the desktop rail and the mobile persona list header.
- The privacy page describes encrypted key storage (and that chats are stored readable).
- A passkey (WebAuthn PRF) implementation was built, tested on desktop Chrome, and then removed by owner decision. It is in git history if it is ever wanted again.

## Acceptance
Verified 2026-11-28:
- **Unit tests (12):** round-trip; fresh IV every time; wrong key and tampered ciphertext rejected; wrong passphrase rejected; only an empty passphrase is rejected; several passphrase methods unlock one vault key; ciphertext bound to the user id; each new vault gets its own id.
- **Real Chrome, owner's account:** short or mismatched passphrase refused; vault created; stored record holds only salt, iterations and a wrapped key (no passphrase); a saved connection is stored as `{iv, ct}` with no plaintext (checked with the admin CLI); lock, reload stays locked, wrong passphrase refused, right one unlocks; "keep unlocked on this device" reopens after reload; Reset vault deletes the vault and the connection.
- **Provider checks from the browser:** OpenRouter `GET /key` answered 401 and xAI `GET /models` answered 400 for fake keys; the app read both responses (so browser access works) and refused to save.
- `npx tsc --noEmit`, `pnpm lint`, `pnpm test` and `npx vite build` pass.
- All test data was removed; the owner's profile row remains with an empty vault.

## Follow-ups
Change passphrase (re-wrap VK under a new passphrase); Azure browser-access verification with a real resource (needs a real endpoint hostname); Argon2id; a Reset that also says how many connections will be deleted; reading a connection's key for chat requests (next spec); the accessible name of form fields includes their hint text, which is verbose for screen readers.
