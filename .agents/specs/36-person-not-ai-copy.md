# 36 · Person, not AI: in-app copy

> Status: done (browser check pending) · Depends on: 08, 19, 20, 33 · Last updated: 2026-11-29

## Goal

The app kept reminding the user that they were talking to software: "an AI persona running on your own API key" at the top of every chat, token counts and dollar costs under every reply, "Which AI answers for this persona", "Draft with AI". The owner's call (2026-11-29): everyone who signs in already knows what this is, so the chat should read like messaging a person. Technical words (model, key, service) stay only where the user is operating the machinery (Settings, the persona editor's Model card, failure notices), and the word "AI" leaves the product surfaces entirely. Legal pages keep their honest wording.

This supersedes architecture principle 6 ("honest in label"), the section 10 bullet "keep the visible AI persona notice in each chat", and the section 15 per-response cost caption. Architecture is amended.

## Scope

**In:** every user-facing string in the chat thread, composer, notices, session details, persona editor and drafter, connections page and landing page that mentions AI or frames a reply as a model/key operation.

**Out (deliberately):** the privacy policy and terms (they must stay accurate; "AI providers", "AI-generated replies" remain); model-facing prompt text ("their AI persona" in the summary and extraction prompts is addressed to the model, not the user); the repository README; model and service names themselves ("Azure AI Foundry").

## Decisions

| Decision | Why | Rejected alternatives |
|---|---|---|
| The chat-top marker becomes "This is the beginning of your chat with {name}." | A quiet start-of-conversation marker is what messaging apps show; nothing about generation or keys | Removing the marker (the empty top looked unfinished); a privacy line (still talks about services) |
| Per-reply token/cost caption removed from bubbles; session details keeps the running total and cost | Numbers under every message are the loudest "this is a machine" tell. The cost stays one tap away for anyone who cares (architecture section 15's intent) | Hiding it behind a toggle (more UI for a signal the owner does not want in the thread) |
| Failure notices stay plain and actionable but name the persona, not the machinery, where possible; the fix buttons say where to go ("Open Settings", "Persona settings") | A failed reply is the one moment where the user must act on keys or models; hiding that would strand them | Fully in-fiction errors ("Kai is unreachable") — cute, but unhelpful |
| Session details relabels "Model" → "Answers with", "Tokens used" → "Usage" | The panel is the contact-info sheet; the facts stay, the jargon softens | Dropping the rows (the only place left to see cost) |
| Drafter says "Draft it for me" and talks about "the fields below", never "the model" | The user cares that the card gets written, not by what | Keeping "Draft with AI" (the biggest AI label in the app) |
| Landing keeps "Bring your own API key" but drops "AI provider" → "the service" | Newcomers need to know they pay a service directly; the word AI adds nothing | Scrubbing the landing of key talk (misleading for a BYOK product) |

## Design

Vocabulary on product surfaces: *persona* (the character), *service* (a provider connection), *model* (only inside Settings and the Model card). Never *AI*, *generated*, *API* outside Settings and the landing's key line.

## How it was built

- `src/features/chat/conversation.tsx`: start-of-chat marker; cost caption removed (and its unused imports); empty-reply message and disabled placeholder name the persona.
- `src/features/chat/setup-notice.tsx`, `reply-notice.tsx`, `src/lib/chat/errors.ts`: persona-first wording, "Finish setup" / "Open Settings" / "Persona settings" actions.
- `src/features/chat/session-details.tsx`: row labels and the summary row's empty state.
- `src/features/personas/persona-form.tsx`, `persona-generator.tsx`: Model card description, drafter title and descriptions, no-connection hints, parse-failure message.
- `src/features/settings/connections-page.tsx`, `src/features/landing/landing-page.tsx`: "service" instead of "AI service" / "AI provider".
- `.agents/specs/00-architecture.md`: principle 6, section 10 notice bullet and section 15 cost bullet amended with this decision.

## Acceptance

- `npx tsc --noEmit`, `pnpm lint`, `pnpm test`, `npx vite build` pass.
- `grep -rn "\bAI\b" src/features src/routes` returns only the legal pages and provider names.
- Browser (pending): the chat shows the start marker, no numbers under replies, and the session details still show usage and cost.

## Open questions / follow-ups

- Legal pages mention "AI" by necessity; if the owner wants a softer tone there too, that is a legal-copy pass, not a product one.
