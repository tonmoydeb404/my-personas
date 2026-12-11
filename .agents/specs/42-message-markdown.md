# 42 · Message markdown (render the drift instead of showing asterisks)

> Status: done · Depends on: 00 (§10, §14), 01, 08, 21, 38 · Last updated: 2026-12-11

## Goal

Personas are told not to use markdown (§10 texting rules), but models drift, and when a reply arrives as `**glad**` or `*looks up and smiles*` the bubble shows the raw asterisks. This is a user-facing chat, WhatsApp-style: small markdown must *render* (bold, italic, strikethrough, code, links) the way chat apps do, never show raw markup, and never let document-style output (headings, tables, images, raw HTML) break the bubble.

## Scope

**In:** a chat-safe markdown renderer for the message bubbles in the conversation pane (both user and assistant text); blank-line flattening so a bubble stays one visual flow; unit tests for the flattening.

**Out (deliberately):** stripping markdown at send/store time (spec 08's plain-text storage stays — the model must keep seeing its own format, spec 38); markdown in the quoted preview, reply-to composer notice and other previews (muted truncated one-liners, spec 21's quote redesign); memory text, summaries and persona-creator drafts; per-persona toggle to disable rendering; a prompt change (cards still say "no markdown" — rendering is graceful degradation for drift, and the voice evals stay unchanged).

## Decisions

| Decision | Why | Rejected alternatives |
|---|---|---|
| Render markdown, don't strip it | Owner ask: small markdown should show as formatting, like every chat app; stripping would rewrite visible text and lose emphasis | Strip markdown/asterisks into plain text before render |
| `react-markdown` + `remark-gfm` + `remark-breaks` | Safe by default: builds React elements (no `dangerouslySetInnerHTML`), raw HTML is escaped to plain text, `javascript:` hrefs are neutralised by the default URL transform — this satisfies architecture §14's "render markdown through a sanitising renderer" with no extra sanitiser; remark-breaks keeps single newlines as line breaks (chat behavior); GFM adds `~~strike~~` and bare-URL autolinks | `marked`/`markdown-it` + DOMPurify into `innerHTML` (needs a sanitiser and `dangerouslySetInnerHTML`, both against §14); `markdown-to-jsx` (less standard, non-CommonMark edge cases) |
| Chat-appropriate element map, not document rendering | A bubble is a text message, not a page: paragraphs render inline so the WhatsApp-style timestamp rides the last line; headings flatten to a bold line; lists, quotes and code render compactly; images and tables are disallowed (children kept as text; disallowing `img` also stops model output from loading remote images/tracking pixels) | Full GFM document styling inside bubbles; stripping block constructs at parse time |
| Flatten blank lines outside fenced code before parsing (`flattenChatMarkdown`) | react-markdown emits one inline node per paragraph, so a blank line inside a bubble (users write multi-paragraph messages) would visually merge the paragraphs; flattening keeps one flow with `<br>` breaks and the timestamp inline. Fenced code content is preserved verbatim (unit-tested) | `p` → block `<p>` (pushes the timestamp under every message); CSS float/absolute tricks for the timestamp |
| Both user and assistant bubbles render | WhatsApp renders `*bold*`/`_italic_` on outgoing too, and personas echo the user's formatting | Render assistant text only |
| Roleplay single asterisks become italic | Spec 38 kept literal asterisks for storage and model history — that stays; only the user-facing look changes, and `*narration*` is CommonMark emphasis, the standard roleplay visual convention | Special-casing roleplay personas to skip rendering |
| Previews stay literal text | The quoted preview and reply-to notice are one-line muted truncations (spec 21); markdown there adds noise for no gain | Rendering markdown in previews |

## Design

Render path (per bubble, no send/store changes — spec 08 storage stays plain text):

```
msg.text → flattenChatMarkdown (collapse blank lines outside ``` fences to nothing)
         → ReactMarkdown(remarkGfm, remarkBreaks, chatComponents)
         → inline flow inside BubbleContent, timestamp unchanged
```

`chatComponents` (in `features/chat/message-text.tsx`):

- `p` → inline `<span>` (keeps the trailing timestamp on the last line)
- `h1–h6` → bold line (`block font-semibold`)
- `ul`/`ol`/`li` → compact lists (`list-disc`/`list-decimal`, small padding)
- `blockquote` → left border + padding
- `pre` → compact monospace block; `code` → inline monospace chip (block code inside `pre` loses the chip styling via `[&_code]` overrides)
- `a` → `target="_blank" rel="noopener noreferrer"`, brand-ink underline
- `hr` → thin divider span; `del`/`strong`/`em` → default semantics
- `disallowedElements: ['img', 'table']` (children kept as text; raw HTML never becomes elements — react-markdown escapes it)

Safety notes verified against react-markdown 10: raw HTML renders as escaped text (no element creation, no CSP conflict); `defaultUrlTransform` blanks `javascript:` hrefs; GFM bare URLs autolink safely; disallowed elements keep their text content.

## How it was built

- **`src/lib/chat/message-markdown.ts`**: `flattenChatMarkdown()` — pure text helper (blank lines outside ``` / ~~~ fences dropped), unit-tested in `message-markdown.test.ts`.
- **`src/features/chat/message-text.tsx`**: `MessageText` — memoised ReactMarkdown wrapper with the chat component map; exported from the chat barrel.
- **`src/features/chat/conversation.tsx`**: the bubble body renders `<MessageText>` (slash-command prefix stays a styled span ahead of it); the wrapper span keeps `break-words` and drops `whitespace-pre-wrap` (newlines now come from remark-breaks' `<br>`).
- Dependencies: `react-markdown@10`, `remark-gfm@4`, `remark-breaks@4`.

## Acceptance

Verified 2026-12-11:

- `npx tsc --noEmit`, `pnpm lint`, `pnpm test` (206) and `npx vite build` pass; the chat chunk grows ~10 kB gzip (react-markdown stack).
- Browser check on a temporary `/dev/markdown` fixture (real bubbles, both themes, since removed): `**bold**`, `*italic*`, `~~strike~~`, inline code, links and multi-paragraph text render as formatting with the timestamp still riding the last line; roleplay `*narration*` shows as italic; list/heading/quote drift degrades to compact bubble shapes; raw HTML shows as literal text (no element created, no alert fired); `![img](…)` renders nothing and creates no `<img>` in the DOM; links carry `target="_blank" rel="noopener noreferrer"`.

## Open questions / follow-ups

- Muted/styled narration (a dedicated look for roleplay asterisks) if the owner wants it later.
- Markdown in unread previews/notifications when spec 41 lands.
