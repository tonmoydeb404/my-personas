# 22 · Persona avatars (user-uploaded images)

> Status: done (browser check pending) · Depends on: 04 (Appwrite foundation), 05 (personas), 20 (persona creator) · Last updated: 2026-11-29

## Goal

Personas are easier to tell apart — and feel more alive — with a picture. The user uploads an
avatar image (the app never generates one); it shows wherever the persona appears. The avatar is
optional, can be added at creation or changed or removed later on the edit page, exactly like the
other persona fields.

## Scope

**In:**

- An `avatars` storage bucket (schema as code, pushed with the CLI) and an `avatarId` on the
  persona row — the column already existed in the schema; the code now reads and writes it.
- An avatar picker in the shared persona form (create + edit pages): circular preview,
  "Upload image…", "Remove". Validated client-side (type, size) with plain error messages.
- Upload happens on save; the stored file is deleted only after the row points away from it, and
  an upload whose save fails is cleaned up.
- `PersonaAvatar` renders the image when there is one and falls back to the tinted initial.

**Out (deliberately):**

- No AI-generated avatars — the owner decided (2026-11-29) avatars are uploaded only.
- No cropping/zoom editor: Appwrite's preview endpoint square-crops with `gravity: center`.
- No profile-user avatar changes; no avatar for the user themselves.

## Decisions

| Decision                                                                                | Why                                                                                                                                                                                                                                                                                                                                                                    | Rejected alternatives                                                                                                                                                                               |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Public-read** `avatars` bucket, unguessable file ids, explicit `read("any")` per file | A plain `<img>` URL renders with browser caching and no auth plumbing; Appwrite's session cookie is third-party from the app's origin, so owner-only files would not load in an `<img>` at all. File ids (`ID.unique()`) are unguessable, which is the actual gate; the image is content the user chose to represent a persona, the lowest-sensitivity data in the app | Owner-only files + fetching bytes through the SDK into object URLs (more code, no browser cache, and the cookie still may not travel cross-site); signed URL tokens (expire, need refresh plumbing) |
| Upload on **save**, not on file-pick                                                    | A cancelled form must not leave orphan files or half-updated personas; the preview uses a local object URL meanwhile                                                                                                                                                                                                                                                   | Upload immediately on pick                                                                                                                                                                          |
| Delete the old file only **after** the row points away                                  | A failed save must leave a working avatar; cleanup is best-effort and idempotent (404 counts as deleted)                                                                                                                                                                                                                                                               | Deleting first                                                                                                                                                                                      |
| Validate (type/size) before upload, mirror the bucket limits                            | Plain error instead of a storage stack trace; `validateAvatarFile` is pure and unit-tested                                                                                                                                                                                                                                                                             | Bucket-only validation                                                                                                                                                                              |
| One 144px square preview per file (`gravity: center`, quality 85)                       | Every avatar in the app is ≤ 84px, so one size means one cache entry per persona                                                                                                                                                                                                                                                                                       | Per-size previews                                                                                                                                                                                   |
| `avatarId` already in the schema (varchar 36, nullable) — no schema change needed       | Spec 04's config anticipated it                                                                                                                                                                                                                                                                                                                                        | —                                                                                                                                                                                                   |

## Design

- `appwrite.config.json` → `buckets`: `avatars`, `create("users")` + `read("any")`, max 4 MB,
  extensions jpg/jpeg/png/webp/gif, `fileSecurity: false`, antivirus/encryption off, image quality 85. Pushed with `appwrite push bucket --all` (done 2026-11-29).
- `lib/appwrite/storage.ts`: `validateAvatarFile` (pure: type + size), `avatarPreviewUrl(fileId)`
  (preview URL, 144px square), `uploadAvatarImage(file)` (validate, create with public read,
  returns id), `deleteAvatarImage(fileId)` (idempotent).
- `data/personas`: `Persona.avatarId` / `PersonaInput.avatarId` (`string | null`); the repository
  maps and writes the column.
- `components/persona-avatar.tsx`: optional `avatarId`, optional local `src` override (the form's
  object URL); image with initial fallback otherwise.
- `features/personas/persona-form.tsx`: avatar field at the top of the Persona card — preview
  (72px), upload/remove buttons, hidden file input, `FieldError` for validation. On submit:
  upload → write row → delete replaced/removed old file; on save failure, delete the just-uploaded
  file.

## How it was built

- `appwrite.config.json`: added the `buckets` key with the `avatars` bucket; pushed live.
- `src/lib/appwrite/`: `client.ts` exports `storage`; `config.ts` adds `avatarBucketId`; new
  `storage.ts` (upload/delete/preview/validate) with `storage.test.ts` for the validator; barrel
  updated.
- `src/data/personas/`: `persona.ts` (`avatarId` on `Persona` and `PersonaInput`),
  `persona-repository.ts` (row mapping + `toColumns`).
- `src/components/persona-avatar.tsx`: image support (`avatarId`, `src` override).
- Call sites pass `persona.avatarId`: `persona-sidebar.tsx`, `persona-list.tsx`,
  `session-list.tsx`, `conversation.tsx`, `session-details.tsx`.
- `src/features/personas/persona-form.tsx`: the avatar field and the upload-on-save flow.

## Acceptance

- `npx tsc --noEmit`, `pnpm lint`, `pnpm test` (8 new tests in `storage.test.ts`), `npx vite build`
  pass (2026-11-29). Bucket `avatars` pushed to the live project (`appwrite push bucket --all`).
- Browser check pending: upload at creation (avatar shows in rail/list/chat header), change and
  remove on the edit page, an oversized or non-image file shows the plain error, and cancelling the
  form after picking a file leaves the stored avatar untouched.

## Open questions / follow-ups

- Persona deletion should delete its avatar file too (there is no persona-delete flow yet).
- If avatars ever need to be private, switch to owner-only files and fetch bytes via the SDK —
  contained in `lib/appwrite/storage.ts`.
