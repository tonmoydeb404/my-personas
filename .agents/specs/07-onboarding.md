# 07 · Onboarding

> Status: done (dialog implementation superseded by spec 10) · Depends on: 04, 05, 06 · Last updated: 2026-11-28

## Goal
Every signed-in user must finish a short onboarding before using the app: confirm their name, then create or unlock their key vault. It replaces "go find the vault in Settings". The vault passphrase is entered at the start of a session, so saved provider keys are ready when needed.

## Scope
**In:**
- A required modal shown inside `/app` until onboarding is complete. It cannot be dismissed.
- Step 1, **name** (shown once): prefilled from Google, editable, saved to `profiles.displayName`.
- Step 2, **vault** (every session until unlocked):
  - No vault: create a passphrase (and optionally keep the vault unlocked on this device).
  - Vault exists: enter the passphrase. A correct passphrase unlocks every saved connection.
  - Forgot the passphrase: confirm, delete all saved keys, then create a new passphrase.
- A responsive dialog primitive: centered dialog on desktop, bottom drawer on mobile.
- `profiles.settings.onboardedAt` records completion.

**Out (deliberately):** passkeys (dropped, spec 06), skipping or closing the modal, onboarding for adding the first provider connection, a progress indicator, changing the passphrase.

## Decisions
| Decision | Why | Rejected |
|---|---|---|
| Native `<dialog>` opened with `showModal()`; no custom focus trap, `role` or `aria-modal` | Per the `modern-web-guidance` `dialog` guide: the browser supplies inert page, focus containment, top layer and focus handling | A hand-built overlay |
| Required = `closedby="none"` plus a `cancel` handler that blocks Esc, plus re-opening on `close` | The guide warns Esc can still close a modal that is prevented repeatedly without user activation, so the dialog re-opens | Relying on `preventDefault()` alone |
| One `ResponsiveDialog` component: CSS turns it into a bottom drawer below 768px | One code path, native semantics on both layouts | Separate dialog and drawer components |
| Entry animation uses `@starting-style`; transforms only under `prefers-reduced-motion: no-preference` | Per the `animate-to-from-top-layer` guide | JavaScript animation |
| Completion is stored in `profiles.settings` (JSON) as `onboardedAt`, not a new column | No schema change | A new `onboardedAt` column |
| Onboarding is "complete" when the name is confirmed **and** the vault is unlocked. Returning users only see the vault step, every session, unless the device remembers the vault key | Matches the owner's request that it be required until completed | Showing the modal only once |
| Forgot passphrase reuses `vault.reset()` (deletes the vault and all connections) behind an explicit confirmation | Zero-knowledge: nothing can be recovered (spec 06) | Any recovery flow |
| The vault forms move from `features/settings` to a new `features/vault`, and generic form controls move to `components/form-controls` | Onboarding and Settings both need them, and features must not import each other's internals | Duplicating the forms |
| The sidebar initial now uses `profiles.displayName`, falling back to the Google name | The name the user confirmed should be the one shown | Always the Google name |

## Design
```
AppFrame (inside CurrentUser + Vault providers)
  OnboardingDialog
    needs name?        -> NameStep  (profile not onboarded and name not yet confirmed)
    vault 'no-vault'   -> VaultSetupForm
    vault 'locked'     -> VaultUnlockForm  (+ "Forgot passphrase?" -> ForgotPassphrase)
    otherwise          -> nothing (and, once name confirmed + unlocked, write onboardedAt)
```
While the profile or vault is still loading, nothing is shown.

## How it was built
- **`src/components/responsive-dialog.tsx`:** `ResponsiveDialog` (`title`, optional `onClose`). Native `<dialog>` opened in an effect with `showModal()`; `closedby="none"` and a `cancel` handler when required, plus a `close` handler that reopens it. Styles live in `src/styles.css` under `.app-dialog` (desktop card, drawer below 768px, `@starting-style` entry animation, reduced-motion aware).
- **`src/components/form-controls.tsx`:** the shared input and button styles, `Field` and `ErrorText`, moved out of Settings.
- **`src/features/vault/`:** `VaultSetupForm`, `VaultUnlockForm` (optional `onForgot`), `ForgotPassphrase`. Settings and onboarding both use them; `features/settings` keeps the vault, connections and profile pages (spec 09).
- **`src/features/onboarding/`:** `OnboardingDialog` (picks the step and records completion) and `NameStep`.
- **`src/data/profile/`:** `Profile` gains `settings` and `onboardedAt`; `parseProfileSettings`, `updateProfile`, `useUpdateProfile`. Unit tests in `profile.test.ts`.
- **`src/routes/app.tsx`:** `AppFrame` inside the providers renders the sidebar (with the confirmed display name), the outlet and `OnboardingDialog`.
- **`VaultProvider`:** reports `loading` until the device-remembered-key lookup finishes, so a remembered vault never flashes the unlock modal on reload.

## Acceptance
Verified 2026-11-28 in the owner's real Chrome with their account:
- New profile: Welcome step prefilled with the Google name, then Create your key vault; the modal closed on creation, and the profile stored `displayName` and `settings.onboardedAt`.
- Esc pressed twice did not close it; a hit-test at a sidebar link landed on the dialog (`modal` true, `closedby="none"`), so the page behind is inert.
- After a reload the name step was skipped and "Unlock your key vault" appeared; a wrong passphrase was refused.
- Forgot passphrase: confirmation, "Go back" returned to unlock, "Delete keys and start over" led to creating a new passphrase.
- "Keep unlocked on this device": no modal after a reload.
- At 390px (the app in a 390px frame) the same dialog is a bottom drawer, full width with rounded top corners.
- `npx tsc --noEmit`, `pnpm lint`, `pnpm test` (15 tests) and `npx vite build` pass.
- The profile was reset afterwards (name, settings and vault cleared) so the owner experiences onboarding first-hand. No personas, chats, messages or connections were left behind.

**Not verified:** a real phone (iOS Safari) and keyboard behavior inside the drawer; Firefox and Safari (which lack `closedby` and `overlay`, so they rely on the `cancel`/`close` handlers and skip the exit animation, which we do not use anyway).

## Follow-ups
A first-provider step after the vault; "change passphrase"; unlock-on-demand instead of unlock-at-session-start if the required modal proves too heavy for users who never use keys.
