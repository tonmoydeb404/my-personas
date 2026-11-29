# 22 · Persona avatars (user-uploaded images)

> Status: done (browser-checked 2026-11-29) · Depends on: 04 (Appwrite foundation), 05 (personas), 20 (persona creator) · Last updated: 2026-11-29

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
- An in-browser crop step: after picking a file, a dialog lets the user frame it to a square
  (drag to reposition, pinch/wheel/slider to zoom); GIFs skip the crop. The cropped square is
  what gets uploaded, so the stored file is square and previews can serve it as-is.
- Upload happens on save; the stored file is deleted only after the row points away from it, and
  an upload whose save fails is cleaned up.
- `PersonaAvatar` renders the image when there is one and falls back to the tinted initial.

**Out (deliberately):**

- No AI-generated avatars — the owner decided (2026-11-29) avatars are uploaded only.
- No server-side image transformations: Appwrite Cloud's free plan rejects them with a 403
  (`storage_image_transformations_blocked`, observed 2026-11-29), so the preview endpoint is
  called without width/height — the crop happens in the browser instead.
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
| Serve the stored file as-is (`getFileView`), never a transformed preview                | Appwrite Cloud's free plan rejects image transformations with 403 — the transformed previews made **every** avatar fail to render. The stored file is already square (browser crop), and the app's `object-cover` circles handle anything else                                                                                                                                 | Transformed `getFilePreview` (403 on the free plan); upgrading the plan; per-size previews                                                                                                           |
| Crop to a square **in the browser** before upload (`react-easy-crop` + canvas)          | The owner asked to choose the framing (2026-11-29) — a center crop "looks very odd"; a cropped square upload also makes server transforms unnecessary. `react-easy-crop` is tiny and handles drag/pinch/wheel/keyboard, which hand-rolling would fumble on touch                                                                                                         | Server-side `gravity: center` crop (uncontrollable framing, and 403 on the free plan anyway); hand-rolled pointer/pinch cropper (fiddly, easy to get wrong on mobile)                                |
| Crop output is a 512px WebP (`toBlob`, PNG where WebP can't be encoded)                 | Past every render size in the app (≤ 88px, so past retina 2x), small files, keeps transparency; `toBlob` silently falls back so the blob's type wins                                                                                                                                                                                                                    | Keeping the original file (too big / not square); 144px output (soft on retina)                                                                                                                      |
| GIFs skip the crop step                                                                 | Canvas re-encoding drops the animation; GIFs upload as picked and the circle crop happens in CSS                                                                                                                                                                                                                                                                        | Dropping GIF acceptance (upload rules unchanged)                                                                                                                                                    |
| CSP `img-src` gains `blob:`                                                             | Spec 21's CSP blocked the local object-URL preview of a picked file — the form preview silently fell back to the initial (found in the 2026-11-29 browser check)                                                                                                                                                                                                        | —                                                                                                                                                                                                   |

## Design

- `appwrite.config.json` → `buckets`: `avatars`, `create("users")` + `read("any")`, max 4 MB,
  extensions jpg/jpeg/png/webp/gif, `fileSecurity: false`, antivirus/encryption off, image quality 85. Pushed with `appwrite push bucket --all` (done 2026-11-29).
- `lib/appwrite/storage.ts`: `validateAvatarFile` (pure: type + size), `avatarPreviewUrl(fileId)`
  (the stored file as-is via `getFileView` — no transformation params), `uploadAvatarImage(file)`
  (validate, create with public read, returns id), `deleteAvatarImage(fileId)` (idempotent).
- `features/personas/avatar-crop.ts`: `AVATAR_MAX_EDGE` (512), `avatarOutputEdge` (pure clamp,
  unit-tested), `cropToSquareFile` (canvas draw of the crop area → WebP blob → `File`).
- `features/personas/avatar-crop-dialog.tsx`: shadcn `Dialog` + `react-easy-crop` (square aspect,
  zoom slider, drag/pinch), `Spinner` while encoding, plain error if the image can't be read. It
  owns the picked file's object URL (created and revoked per file).
- `data/personas`: `Persona.avatarId` / `PersonaInput.avatarId` (`string | null`); the repository
  maps and writes the column.
- `components/persona-avatar.tsx`: optional `avatarId`, optional local `src` override (the form's
  object URL); image with initial fallback otherwise.
- `features/personas/persona-form.tsx`: avatar field at the top of the Persona card — preview
  (88px), upload/remove buttons, hidden file input, `FieldError` for validation. Picking a file
  opens the crop dialog (GIFs bypass it); the cropped file previews via an object URL derived in
  an effect (create/revoke per file — StrictMode-safe). On submit: upload → write row → delete
  replaced/removed old file; on save failure, delete the just-uploaded file.
- `vite.config.ts`: CSP `img-src 'self' data: blob: https:` (spec 21's list, plus `blob:`).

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
- Crop step (2026-11-29 fix): `react-easy-crop` dependency; `avatar-crop.ts` +
  `avatar-crop.test.ts` + `avatar-crop-dialog.tsx`; the form's pick → crop → preview flow;
  `storage.ts` switched to `getFileView`; CSP `img-src` + `blob:`; `slider` added to the ui kit
  (`npx shadcn add slider`, restyle script run).

## Acceptance

- `npx tsc --noEmit`, `pnpm lint`, `pnpm test` (11 tests: 8 storage + 3 crop-edge),
  `npx vite build` pass (2026-11-29). Bucket `avatars` pushed to the live project
  (`appwrite push bucket --all`).
- Browser-checked in the owner's signed-in session (2026-11-29): the previously stored avatar
  now renders in the rail and session list (it 403'd before — transformations blocked on the
  free plan); picking a file opens the crop dialog, "Use this image" shows the cropped 512×512
  square in the form preview (the old `blob:`-blocking CSP is gone). Cancel of the crop dialog
  keeps the form's previous avatar. GIFs are accepted without the crop step (code path, not
  re-verified in the browser).

## Open questions / follow-ups

- Persona deletion should delete its avatar file too (there is no persona-delete flow yet).
- If avatars ever need to be private, switch to owner-only files and fetch bytes via the SDK —
  contained in `lib/appwrite/storage.ts`.
- A rotate button in the crop dialog if phone photos ever need it (react-easy-crop supports a
  rotation prop; the canvas draw would add the same rotation).
