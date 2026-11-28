# 00 · Architecture

> Status: **accepted** · Owner: whole app · Last updated: 2026-11-28

A bring-your-own-key chat app where users create AI personas (a coach, an editor, a friend) and message them in a WhatsApp-style interface across many chat sessions. The AI should feel like a person texting, remember the user, and adapt to them.

This document is the plan for the whole application. Build it one feature at a time (see [Roadmap](#16-roadmap)). Anything marked **Verify** is a claim about an external product that has not been checked yet.

---

## 1. Principles

1. **Client-side AI, no AI server.** Chat requests go from the browser straight to the user's chosen provider with the user's own key. We run no inference proxy.
2. **The cloud never sees a plaintext key.** Keys sync across devices, but only as ciphertext encrypted with a passphrase that never leaves the browser (see [section 6](#6-key-vault)).
3. **Store everything, send selectively.** The full message log is permanent. A token budget decides what each request includes.
4. **Memory is visible and editable.** Anything the AI "knows" about the user can be seen, corrected and deleted in the UI.
5. **Cheap by default.** The user pays for every token. Background work (summaries, memory) runs on a separate, cheaper model and only when there is enough new content.
6. **Human in feel, honest in label.** Natural texting rhythm and voice, while the app still states that replies come from an AI.

## 2. Stack

| Concern | Choice |
|---|---|
| App framework | TanStack Start + TanStack Router (PWA, already scaffolded) |
| Styling | Tailwind v4, tokens in `src/styles.css` |
| Backend | Appwrite Cloud: Auth (Google), Tables, Realtime, Storage |
| AI | Vercel AI SDK (`ai`) with per-provider packages, called from the browser |
| Server state | TanStack Query over Appwrite, with an IndexedDB cache for offline reads |
| Local search | Cosine similarity in the browser over cached memory vectors |
| Crypto | WebCrypto (AES-GCM, PBKDF2) for the key vault |

There is no custom backend. Appwrite Functions are not needed for v1.

## 3. Code layout

```
src/
  routes/               pages only: thin, call into features/
  features/             UI per feature (see .agents/conventions.md)
  data/                 domain types, Appwrite repositories, TanStack Query hooks
  components/           shared UI primitives
  lib/
    appwrite/           client, typed table helpers, realtime subscriptions
    vault/              passphrase -> key derivation, encrypt/decrypt, lock state
    providers/          registry: provider id -> AI SDK model factory + capabilities
    chat/
      send.ts           the send pipeline (section 8)
      assemble.ts       context assembly + token budget (section 9)
      bubbles.ts        splits a streamed reply into bubbles with delays (section 10)
    memory/
      extract.ts        background extraction pass (section 11)
      retrieve.ts       ranking + embedding search
      style.ts          measured style card (section 12)
    mock.ts             removed once real data lands
```

## 4. Authentication

- Google sign-in through Appwrite OAuth2. The `/auth` button calls it; success redirects to `/app`.
- `/app/*` routes require a session (route `beforeLoad` check, redirect to `/auth`).
- Google identity proves *who* the user is. It is **not** used to derive encryption keys (section 6).

## 5. Data model (Appwrite)

Every row is created with permissions limited to its owner (`Role.user(userId)` for read, update and delete). Use Appwrite's row-level security. No row is ever public.

Naming follows Appwrite's newer Tables API. **Verify** field type limits (long text, large JSON) before finalising the schema.

### `profiles`
| Field | Notes |
|---|---|
| `userId` | owner |
| `displayName`, `avatarId` | |
| `vault` | JSON: `{ version, kdf, salt, iterations, check }` (no secrets; see section 6) |
| `settings` | JSON: default models, theme |

### `provider_configs` (connections)
One row per saved connection. A user can have many, including several on the same provider.
| Field | Notes |
|---|---|
| `provider` | `openrouter`, `groq`, `xai`, `azure`, `anthropic`, `openai-compatible` |
| `label` | user-facing name |
| `baseUrl` | for OpenAI-compatible and Azure endpoints |
| `extra` | JSON: Azure resource name, API version, deployment names |
| `secret` | JSON ciphertext blob: `{ v, iv, ct }`. Never plaintext |
| `models` | cached list of models the user enabled on this connection |

### `personas`
`name`, `tagline`, `avatarId`, `pinned`, `archived`, `systemPrompt` (the persona card), `voiceSamples` (JSON, 3 to 5 example exchanges), `chatModel`, `memoryModel`, `embeddingModel` (each `{connectionId, modelId}` or empty to use the user-wide default, or `local` for the in-browser embedder), `temperature`, `isolated` (bool: does not read global memory), `bubbleStyle` (JSON: typical length, delay profile).

### `chats` (sessions)
`personaId`, `title`, `lastMessagePreview`, `lastMessageAt`, `unread`, `modelOverride` (`{connectionId, modelId}` or empty, see section 7), `memoryCursor` (last message id already processed by extraction), `memoryLockUntil`.

### `messages`
`chatId`, `personaId`, `role` (`user` | `assistant`), `parts` (JSON), `status` (`sending` | `sent` | `failed`), `replyToId`, `model` (`{connectionId, modelId}` that produced it), `usage` (JSON tokens). Append-only. Edits create a new row and mark the old one superseded. Index on (`chatId`, `$createdAt`).

### `summaries`
`chatId`, `upToMessageId`, `text`, `tokens`, `version`. The latest row per chat is the current rolling summary.

### `memories`
| Field | Notes |
|---|---|
| `scope` | `user` (global), `persona`, `chat` |
| `scopeId` | `userId`, `personaId` or `chatId` |
| `text` | one atomic fact, in third person |
| `kind` | `fact`, `preference`, `relationship`, `event`, `goal`, `style` |
| `importance` | 1 to 5 |
| `confidence` | 0 to 1 |
| `sources` | message ids that justify it |
| `embedding`, `embeddingModel` | optional; vector as JSON/string plus the model that produced it |
| `lastUsedAt`, `useCount` | feeds ranking |
| `supersededBy` | set instead of deleting, for undo |
| `userEdited`, `pinned` | user changes always win |

### `style_cards`
One per (user, persona): the measured and inferred communication profile (section 12) and the relationship state.

## 6. Key vault

**Goal:** a user signs in on a second device and their provider keys are there, without Appwrite (or anyone with database access) being able to read them.

**Decision (user, 2026-11-28): unlock the vault with a passkey.** A passphrase remains as the fallback.

**Design: client-side encryption, key unlocked by a passkey.**

1. The vault has one random 256-bit **vault key** (VK), generated in the browser. VK encrypts every API key (AES-GCM, fresh IV each).
2. VK is never stored in the clear. It is stored **wrapped** (encrypted) once per unlock method, in `profiles.vault`:
   - **Passkey method:** the user registers a WebAuthn passkey for this app with the **PRF extension**. The authenticator returns a stable secret for a fixed salt; we turn it into a wrapping key (HKDF) and wrap VK with it. Unlocking = a Face ID / fingerprint / security-key prompt.
   - **Passphrase method (fallback):** wrapping key from PBKDF2-SHA256 (600,000+ iterations, or Argon2id if a WASM build is acceptable) over a passphrase the user chooses. Required on browsers or authenticators without PRF support, and doubles as the recovery path if a passkey is lost.
3. A user may register **several** passkeys (phone, laptop, security key). Each wraps the same VK, so adding a device means unlocking once on a device that already can, then registering the new passkey.
4. Keep VK as a **non-extractable `CryptoKey`** in memory. Optional "remember on this device" stores that object in IndexedDB. Auto-lock after inactivity.
5. A small encrypted "check" value lets us detect a wrong passphrase immediately.

**Trade-offs, stated plainly:**
- **Passkey availability.** Passkeys sync inside an ecosystem (iCloud Keychain, Google Password Manager) but not automatically between Apple and Android; the hybrid QR flow or the passphrase covers that.
- **No recovery without a method.** If every passkey and the passphrase are lost, keys must be re-entered. The vault can be reset; chats and personas are unaffected. Encourage setting up the passphrase as a second method.
- **Why not derive from Google login?** Anything derivable from the login alone is also derivable by whoever controls the backend. A passkey or passphrase is what makes the cloud blind.
- **Proactive messages are limited.** A server that sends messages while the app is closed would need the plaintext key. That conflicts with the vault, so we do **lazy proactivity**: when the app opens after a gap, the persona may already have a message for you. Real push stays out of scope.

**Verify before building (not yet checked):** current WebAuthn PRF support on iOS Safari, Android Chrome, desktop Chrome/Safari/Firefox, and in password managers; and that PRF output is stable across a synced passkey on a second device. If PRF is unreliable on a target platform, the passphrase becomes the primary method there.

**Threat model**
| Threat | Result |
|---|---|
| Appwrite database leak or insider | Only ciphertext exposed. Safe if the passphrase is strong |
| Weak passphrase | Offline brute force is possible. Enforce length and show strength |
| XSS in our app | Can read unlocked keys. Mitigate: strict CSP, no `dangerouslySetInnerHTML`, sanitised markdown, minimal dependencies |
| Stolen unlocked device | Keys usable. Mitigate: auto-lock, "forget this device" |
| Provider-side logging | Out of our control; stated in the privacy policy |

Chat content and memories are stored as plaintext in Appwrite so they can sync and be searched. The privacy policy must say so. An optional "private mode" could encrypt them with the same vault key later.

## 7. Providers, connections and models

Three separate concepts:

- **Provider:** a kind of service (OpenRouter, xAI, Azure AI Foundry, ...). Defined in code.
- **Connection:** one saved account on a provider, with its own key. A user can have **any number**, including several on the same provider ("xAI personal", "xAI work", two OpenRouter keys). One `provider_configs` row per connection.
- **Model:** a model reachable through a connection. A **model reference** is always the pair `{ connectionId, modelId }`.

The same pair is used everywhere a model is chosen, so connections are never mixed up.

### Model slots

| Slot | Used for | Typical choice |
|---|---|---|
| **Chat model** | The replies the user sees | Strongest affordable model |
| **Memory model** | Summaries and memory extraction | Cheap and fast |
| **Embedding model** | Vectors for memory search | Provider embedding model, or in-browser |

Each persona has a default for each slot. Defaults can be left empty to fall back to a user-wide default.

### Switching models mid-conversation

The user can change the chat model at any time, from a model switcher in the chat header or composer:

- The choice is stored on the **chat** (`chats.modelOverride`), so the persona default is untouched. "Make default for this persona" is an explicit action.
- Each assistant message records the model that produced it (`messages.model`), so history stays truthful and costs are attributable.
- Context is stored **provider-agnostically** (plain text parts, not provider-specific message formats), so any history can be replayed to any model.
- The token budget (section 9) is computed from the **selected model's** context window, so a switch to a smaller model trims history for that request only. Nothing is deleted.
- If the selected connection is unavailable (key removed, vault locked, rate-limited), show a clear error with a one-tap switch to another connection.
- Switching can change the persona's voice, since models write differently. The UI says so the first time.

### Registry

`lib/providers/` maps a provider id to an AI SDK model factory and a capability record (`chat`, `embeddings`, `browserCors`, `toolCalling`, `contextWindow` per model where known).

**Launch set:** OpenRouter, xAI (Grok), and Azure AI Foundry. Anthropic, OpenAI, Groq and GLM come later through the same registry, using the AI SDK's OpenAI-compatible provider where possible.

### Embeddings

An embedding model is a different kind of model: instead of replying, it turns a piece of text into a list of numbers so that texts with similar meaning have similar numbers. That is how we find the memories most relevant to what the user just said. It is configured separately from the chat model, and there are several options:

1. **Provider embedding model** through any connection that offers one (a separate model id, for example an OpenAI-style `text-embedding-*` model on Azure). Anthropic does not offer one.
2. **In-browser model.** A small embedding model runs locally in the browser (transformers.js, WASM or WebGPU). No key, no cost, and memory text never leaves the device for embedding. The cost is a one-time download (tens of MB for small models) and some CPU on weak phones.
3. **None.** Ranking falls back to importance, recency and keyword match.

Because the in-browser option works for every user with zero setup, it is the **default**. Provider models are an opt-in upgrade for quality.

Vectors from different models are not comparable. Each memory stores its `embeddingModel`; changing the setting triggers a background re-embed of that user's memories.

**Verify before building**
- Which launch providers allow **direct browser requests (CORS)**. Third-party write-ups (not official docs) say OpenRouter does; xAI and Azure AI Foundry are unchecked. Some need special headers, and Azure may need CORS configured on the resource. A provider that blocks browsers cannot work in a client-only design.
- Current AI SDK package names and whether it offers a clean client-side (non-HTTP) transport. The plan is to call `streamText` directly in `lib/chat/send.ts` and manage state ourselves, instead of `useChat` against an API route.
- Whether OpenRouter and xAI expose embeddings.

## 8. Send pipeline

For one user message, entirely in the browser:

```
1. Write user message row (status: sending), render it immediately.
2. Resolve the model: chat `modelOverride`, else the persona default, else the user default.
   Unlock the vault if locked.
3. assemble() the context (section 9).
4. streamText(model, system, messages) -> text stream.
5. bubbles.ts splits the stream on blank lines; each finished bubble is shown
   after a typing delay, and written as its own assistant message row.
6. Update chat preview / unread; record token usage.
7. Schedule the memory pass if thresholds are met (section 11).
```

Failure handling: a failed request marks the user message `failed` with a retry control and a plain error that says what to fix (bad key, rate limit, model not found).

## 9. Context assembly

Each request is built from layers, ordered **stable first** so provider prompt caching can reuse the prefix:

```
SYSTEM
  1. Persona card          who they are, voice, rules              (stable)
  2. Voice samples         3-5 example exchanges                   (stable)
  3. User profile          global memories + style card            (slow)
  4. Persona memories      relationship-level facts                (retrieved)
  5. Chat memories         facts specific to this thread           (retrieved)
  6. Session summary       rolling summary of older messages
  7. Clock                 now, and time since last message
MESSAGES
  8. Recent turns          last N messages, verbatim
```

**Starting token budget** (tune with real usage): persona + samples 800, user profile 300, memories 800 total, summary 800, recent turns fill the rest up to roughly 6k input tokens. If the budget is exceeded, drop in this order: low-importance memories, then older recent turns (which the summary already covers).

**Memory tiers**

| Tier | Scope | Contains | Read by |
|---|---|---|---|
| Global | the user | name, job, family, long-term goals, how they like to be treated | every persona (unless `isolated`) |
| Persona | one persona | shared history and relationship with that persona | every chat with that persona |
| Chat | one session | thread-specific context, plus the rolling summary | that chat only |

The extraction pass classifies each new fact by asking: *is this about the user in general, about this relationship, or only about this thread?* Facts may be **promoted** upward when they recur. Sensitive facts (health, finances, private disclosures) default to the narrowest scope, so something said to a "therapist" persona does not leak to a "trainer" persona. Personas can be marked `isolated` to never read global memory.

## 10. Human-like behaviour

Mostly presentation and prompt design, not model capability.

- **Bubble protocol.** The persona card tells the model to reply as separate short text messages, separated by a **blank line**, with no blank lines inside a message. `bubbles.ts` splits on that and plays each bubble after a delay proportional to its length (plus a little jitter), with the typing indicator between them. Reduced-motion users get instant bubbles.
- **Texting rules** in every persona card: no markdown, lists or headings in casual personas; no "As an AI…"; don't end every message with a question; match the user's message length; hold opinions and disagree when it fits. Models drift toward agreeable, so sycophancy is called out explicitly.
- **Voice samples** beat adjectives. Three to five real exchanges anchor tone.
- **Time awareness.** The clock layer lets a persona say "how did the interview go?" after a gap.
- **Presence.** Typing indicator, read ticks, variable reply latency. Occasionally replying to a specific earlier message via `replyToId`.
- **Model matters.** Small models sound robotic sooner. The persona editor suggests a model tier and shows an estimated cost per message.
- **Persona drift** in very long chats is handled by re-sending the persona card and samples every turn (cheap when cached).
- Keep the visible "AI persona" notice in each chat.

## 11. Memory system

**Pass trigger:** a chat has been idle ~10 minutes, **or** 30+ unprocessed messages, **or** best-effort on tab hide. Because the app is client-only, the pass can be missed when the tab closes. `chats.memoryCursor` makes it idempotent: the next open processes everything after the cursor. `memoryLockUntil` stops two devices running the same pass at once.

**The pass** (memory model, one request):
- Input: new messages since the cursor, current summary, and the existing relevant memories.
- Output (structured): a list of operations, each `add`, `update` or `delete` a memory with `scope`, `kind`, `importance`, `confidence`, plus an updated rolling summary.
- Updates and deletes are essential: "moved to Berlin" must supersede "lives in London". Superseded rows are kept (`supersededBy`) so the user can undo.
- Low-confidence or sensitive items can be queued for the user to confirm instead of saved silently.

**Rolling summary.** When the unsummarised part of a chat exceeds a threshold, the oldest chunk is summarised and `upToMessageId` advances. Raw messages stay stored.

**Retrieval.** For each reply, score candidate memories by: embedding similarity to the latest message (if available), importance, recency, pinned status. Take the top K per tier, within the budget. Search runs in the browser over memories cached in IndexedDB. For a few thousand memories per user, brute-force cosine is fast enough and needs no vector database. **Update `lastUsedAt` and `useCount`** on use.

**"What I remember" screen** (in persona info): lists memories by tier, with edit, delete, pin, and "this is wrong". User edits set `userEdited` and are never overwritten by the pass.

## 12. Adapting to the user

Two sources, merged into the `style_cards` row:

- **Measured, no model call.** Computed in the client from the user's own messages: average length, emoji rate, capitalisation, punctuation habits, formality markers, language mix, typical active hours. Rendered into one line injected into the prompt ("writes short lowercase messages, sometimes emoji, usually evenings") so the persona mirrors it.
- **Inferred, from the memory pass.** Topics, goals, how they like feedback, what annoys them.

**Relationship state** (`just met`, `comfortable`, `close`) changes slowly, driven by volume and span of interaction, and shifts tone over weeks, not messages.

Safeguards: everything inferred is shown in the memory screen; the user can turn adaptation off per persona.

## 13. Sync and offline

- **Source of truth:** Appwrite. **Live updates:** Appwrite Realtime subscriptions on `messages`, `chats`, `memories`.
- **Optimistic writes:** UI updates first; failures roll back or mark `failed`.
- **Offline reads:** TanStack Query persisted to IndexedDB. Sending needs network (the AI call does), so offline composing is queued, not sent.
- **Conflicts:** `messages` are append-only, so there is nothing to merge. Memories are last-write-wins with `userEdited` taking precedence.
- Multiple tabs and devices share the pass lock described in section 11.

## 14. Security and privacy

- Owner-only row permissions on every table.
- Vault as described in section 6. Plaintext keys exist only in memory on an unlocked device.
- Strict Content-Security-Policy, no inline script, no unsanitised HTML from model output. Render markdown through a sanitising renderer.
- Provider requests carry the user's key and go to the provider they selected. Nothing is sent to us.
- **Update `/privacy` and `/terms` when this ships:** keys are encrypted with a passphrase we cannot recover, chats and memories are stored in plaintext on Appwrite, and which sub-processors receive data.
- Account deletion removes every row owned by the user.

## 15. Cost controls

- Show tokens and an estimated cost on each response, and a running total per persona.
- Separate cheap **memory model** for background work; skip the pass when little has changed.
- Use provider prompt caching by keeping the system prefix stable.
- Cap the recent window and memory count per request.
- Warn before a persona is configured with an expensive chat model.

## 16. Roadmap

Each step is a releasable feature and becomes its own commits.

| # | Feature | Done when |
|---|---|---|
| 1 | **Appwrite foundation** | Project connected via CLI; schema as code; Google sign-in works; `/app` is protected; sign-out |
| 2 | **Personas and chats on real data** | Create, edit, archive personas; chats persist; Realtime sync across two browsers |
| 3 | **Key vault and providers** | Set passphrase; save several connections (including multiple on one provider); unlock on a second device; settings screen; model picker |
| 4 | **Streaming chat** | Real replies via the AI SDK; model switcher in the chat; bubble protocol and typing delays; error states with fixes |
| 5 | **Context management** | Token budget, sliding window, rolling summaries |
| 6 | **Memory** | Extraction pass, three tiers, "What I remember" screen, `isolated` persona option |
| 7 | **Adaptation** | Measured style card, inferred profile, relationship state |
| 8 | **Embeddings** | In-browser default embedder, optional provider embedding models, retrieval ranking, re-embed on model change |
| 9 | **Polish** | Cost display, lazy proactive messages, swipe-to-reply, message menu, dark theme |
| 10 | **Hardening** | CSP, privacy/terms update, evals (below), error monitoring |

**Evals.** Keep a small set of fixture conversations to check (a) that extraction produces correct add/update/delete operations, and (b) that persona replies avoid the "assistant voice" (lists, "As an AI", question-every-turn). Run them when prompts or models change.

## 17. Open questions

1. ~~Passphrase vs passkey~~ Resolved: passkey (WebAuthn PRF) primary, passphrase fallback.
2. Should chats and memories get an optional encrypted **private mode**?
3. Which small **in-browser embedding model** to ship as the default (decide after measuring download size and speed on a phone).
4. App name and contact email for the legal pages (still placeholders).

Resolved: the launch provider is **xAI Grok** (not Groq). Embeddings are a separate, multi-option setting with an in-browser default. Multiple connections per provider and mid-chat model switching are first-class.

## 18. Out of scope for now

Group chats with multiple personas, voice messages, image generation and attachments, server-side push notifications, a persona marketplace, and any shared or social features.
