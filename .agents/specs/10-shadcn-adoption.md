# 10 · Adopt shadcn/ui components

> Status: done · Depends on: 01, 03, 07, 09 · Last updated: 2026-11-29

## Goal
Stop hand-building UI primitives. The owner asked that the app use shadcn/ui components. Replace the custom buttons, inputs, dialog, cards, form layout, avatars, badges, empty states, loading states and the chat thread with the shadcn equivalents, **restyled so the app keeps the Cirrune design the owner chose** (mint wallpaper, teal brand, near-black ink, the larger type scale and pill shapes). The stock shadcn "nova" look (small, dense, grey) is explicitly not wanted.

## Scope
**In:**
- Initialise shadcn (Radix, style `nova`, Lucide icons, CSS variables) in the existing project.
- Map the app's colors onto the shadcn theme variables so shadcn components look native to the app.
- Replace custom primitives with shadcn components (see the table below).
- Chat thread on the shadcn chat primitives: `MessageScroller`, `Message`, `Bubble`, `Marker`.
- Replace the custom icon set with Lucide (keeping the brand mark and the Google logo).

**Out (deliberately):** dark mode (variables exist but no theme switch), the shadcn `Sidebar` component (the app's three-column drill-down layout stays custom), a model `Combobox` (a text input with suggestions stays), toasts, attachments and `Trace` (no feature needs them yet).

## Decisions
| Decision | Why | Rejected |
|---|---|---|
| **Radix** as the primitive library, style **nova** | Most widely used and documented; neutral base that we theme | Base UI; aria |
| Lucide as the icon library | shadcn components use it internally; one icon style | Keeping the custom SVG set beside it |
| Rename the app's `accent` color tokens to **`brand`** (`bg-brand`, `text-brand-ink`, `bg-brand-soft`, ...) | shadcn uses `accent` for a subtle hover surface; a teal `accent` would turn every hovered shadcn item teal | Overriding shadcn's `accent` to teal |
| Map shadcn variables onto the existing palette in `src/styles.css` (`--primary` = brand teal, `--background` = surface, `--muted` = field, `--border` = line, `--accent` = hover surface, ...) | The look stays; components stay unmodified | Editing every component's colors |
| `--muted-foreground` is darker than the old `ink-3` | The old value (#7c8a89) is below 4.5:1 contrast for small text | Keeping the low-contrast gray |
| Keep the system font stack and Bricolage Grotesque; do not take the preset's font | Native feel in chat; brand headings | Geist |
| shadcn files live in `src/components/ui/` with an `index.ts` barrel; imports between them are relative; the `#/` alias is used in `components.json` | Matches `.agents/conventions.md` (barrels, named exports, kebab-case, `#/` alias) | The default `@/` alias |
| **Restyle the shadcn components themselves** by editing their `cva` variants and class strings (sizes, radii, type) to the Cirrune spec, so call sites need no overrides | The owner rejected the default nova look; shadcn's own design-system guidance says to restyle components through their variants and change control heights together | Overriding sizes and shapes at every call site; applying another preset |
| Upgrading a component with `shadcn add --diff` means re-applying the restyle | The cost of owning the look; the edits are listed below | Staying on stock styles |
| The required onboarding dialog uses shadcn `Dialog` on desktop and `Drawer` on mobile, not dismissible (no close button, Esc and outside clicks ignored) | The owner asked for modal on desktop and drawer on mobile; this is shadcn's own responsive pattern | The native `<dialog>` built in spec 07 (superseded) |
| Settings and persona forms use `FieldGroup` + `Field`; loading uses `Skeleton`; empty and notice states use `Empty` and `Alert`; list rows use `Item`; filters use `ToggleGroup` | The skill's rules: compose existing components first | Custom markup |

## Replacement map
| Was | Becomes |
|---|---|
| `primaryButton` / `secondaryButton` / `dangerButton` class strings | `Button` (`default`, `outline`, `destructive`, `ghost`, `link`) with `Spinner` for pending |
| `Field`, `fieldClass`, `ErrorText` | `FieldGroup`, `Field`, `FieldLabel`, `FieldDescription`, `FieldError`, `Input`, `Textarea`, `Checkbox`, `Select` |
| `ResponsiveDialog` (native `<dialog>`) | `Dialog` / `Drawer` chosen by a mobile hook |
| `SettingsCard` | `Card` with its header, title, description and content parts |
| `Avatar` (custom initials) | `Avatar` + `AvatarFallback`, tint classes in a small app wrapper |
| Unread count spans | `Badge` |
| `EmptyPane`, `StatusPane`, "Loading…" text | `Empty`, `Skeleton` |
| Error/notice boxes | `Alert` |
| Search and composer pills | `InputGroup` |
| Filter chips | `ToggleGroup` |
| Dividers, rail separators | `Separator` |
| Icon buttons with `title` | `Button size="icon"` + `Tooltip` |
| Custom message bubbles, day dividers and the scrolling thread | `Bubble`, `Marker`, `MessageScroller`, `Message` |
| `src/components/icons.tsx` | `lucide-react` (brand mark and Google logo stay) |

## How it was built
- **Setup:** the CLI's `init` needs an interactive terminal, so `components.json` was written by hand (Radix, `radix-nova` style, Lucide, `#/` aliases, Tailwind CSS in `src/styles.css`) and components were added with `npx shadcn@latest add`. Dependencies installed: `radix-ui`, `class-variance-authority`, `cn` (a package from the shadcn-ui organization, used instead of a local `cn` helper), `lucide-react`, `tw-animate-css`, `shadcn` (for `shadcn/tailwind.css` utilities such as `scroll-fade` and `shimmer`), `vaul`, `@shadcn/react`.
- **Components added** (`src/components/ui/`, barrel `index.ts`): alert, avatar, badge, bubble, button, card, checkbox, dialog, drawer, empty, field, input, input-group, item, label, marker, message, message-scroller, select, separator, skeleton, spinner, textarea, toggle, toggle-group, tooltip. Imports between them were made relative. ESLint ignores this folder.
- **Theme (`src/styles.css`):** shadcn variables mapped onto the palette (`--primary` teal, `--background` white, `--muted` mint-grey, `--border` line, `--accent` hover surface, `--radius` 10px). The app's own tokens (`brand`, `brand-ink`, `brand-soft`, `bubble-out`, `read`, `rail`, `wallpaper`, `shadow-soft`, `ease-pop`) remain. The old teal `accent` tokens were renamed `brand`.
- **Cirrune restyle of the components** (the edits to re-apply after any `shadcn add --overwrite`):
  - Button: pill shape, 15.5px semibold, hover `brand-ink`, sizes xs 28px, sm 36px, default 44px, lg 48px; icon buttons 36px (rail 40px); destructive is an outlined rose button.
  - Input, Textarea, Select, InputGroup: 44px, 16px type, white fill, 10px radius; Checkbox 20px.
  - Label 15px, field description 13.5px, field error 14.5px.
  - Card: 18px radius, 1px border, 20 to 24px padding, 19px semibold title.
  - Alert 12px radius, Badge 21px pill, Item rows 16.5px title / 15px description with `muted` as the active row, Toggle as the 29px filter chips with a `brand-soft` selected state.
  - Dialog 22px radius with display-font title, Drawer 22px top radius with display-font title, overlay `foreground/45`.
  - Bubble: 16.5px text, 10px radius, `tinted` = `bubble-out` teal tint, `outline` = white with no border, soft shadow. Message 16.5px, Marker 13.5px, Empty 20px title.
- **Restyle script:** `.agents/scripts/restyle-shadcn-ui.py` applies every edit above and can be re-run safely.
- **App code:** all features were rewritten on these components. Shared pieces: `PersonaAvatar` (shadcn `Avatar` with tint), `ResponsiveDialog` (`Dialog` on desktop, `Drawer` below 768px, via `useIsMobile` in `src/hooks`), `EmptyPane` and `StatusPane` on `Empty`. The chat thread uses `MessageScroller`, `Message`, `Bubble`, `Marker`. `src/components/icons.tsx` became `brand-icons.tsx` (the mark and the Google logo); everything else uses Lucide. `form-controls.tsx` and the native-dialog CSS were removed. The typing indicator uses the `shimmer` utility.
- `ScrollArea` was added and then removed: its Radix inner `display: table` wrapper stops text truncating in list rows, so lists and pages keep native scrolling.

## Known trap: re-running shadcn setup wipes the look
On 2026-11-29 `shadcn init` (with overwrite) was re-run. It replaced the generated components with stock versions, reset the theme variables in `src/styles.css` to grey values (primary near-black), added the Geist font, and extended `components.json` with `rtl`, `menuColor`, `menuAccent` and `registries`. The app still compiled and passed every check, but the design was lost. It was restored the same day.

**Recovery, in this order:**
1. Re-apply the component restyle: `python3 .agents/scripts/restyle-shadcn-ui.py` (idempotent; it also makes the generated imports relative and reports any pattern the upstream component no longer contains).
2. Restore the theme in `src/styles.css`: the Cirrune hex values in `:root` (primary `#0f7d76`, background `#fcfdfd`, foreground `#12201f`, muted `#f2f5f5`, muted-foreground `#5f6f6e`, border `#e0e6e6`, input `#d3dbdb`, destructive `#b0334f`, ring `#0f7d76`), the system `--font-sans`, and no Geist import.
3. `pnpm remove @fontsource-variable/geist` if it was added.
4. Run `npx tsc --noEmit`, `pnpm lint`, `pnpm test`, `npx vite build`, then look at the app. Passing checks do not prove the design survived.

**Do not** run `shadcn init`, `shadcn apply` or `shadcn add --overwrite` without being ready to do the above. Add new components with plain `shadcn add <name>` and then run the restyle script.

## Acceptance
Verified 2026-11-29:
- **Owner's real Chrome:** the chat (tinted outgoing and white incoming bubbles, day marker, notice card, pill composer), the sessions column, the rail, and the settings pages (cards, 44px fields, pill buttons) look like the earlier Cirrune design, not stock shadcn.
- **Separate browser, temporary user (deleted afterwards):** the onboarding Dialog on desktop (no close button; Esc and an outside click did not dismiss it); the same modal as a bottom Drawer at 390px with the grab handle; name step, create-vault step, the drawer closing on completion, the unlock drawer after a reload, and the forgot-passphrase confirmation.
- `npx tsc --noEmit`, `pnpm lint`, `pnpm test` (28) and `npx vite build` pass.
- Temporary data added to the owner's account for the visual check was removed.

**Not verified:** a real phone; keyboard behavior inside the drawer; the chat primitives' jump-to-latest button with a long thread; dark mode (not built).

## Follow-ups
Dark theme; model `Combobox`; `Sidebar` for the persona rail; toasts; attachments.
