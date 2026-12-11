# Specs

Spec-driven development: each feature has a spec that records **what** we build, **why**, the **decisions** taken and what was rejected, and **how** it was built. A later contributor, human or AI, should be able to take over from the spec alone.

## Workflow

1. **Before coding:** copy `_template.md` to `NN-feature-name.md` (next number), fill Goal, Scope and Decisions, set status `in-progress`.
2. **While building:** update decisions as they change. Do not let code and spec disagree.
3. **After:** set status `done`, fill "How it was built" (files, flows) and "Follow-ups".
4. Architecture-level changes go in `00-architecture.md`.

## Index

| Spec                                        | Feature                                                   | Status                             |
| ------------------------------------------- | --------------------------------------------------------- | ---------------------------------- |
| [00](00-architecture.md)                    | Overall architecture and roadmap                          | accepted                           |
| [01](01-ui-design-system.md)                | UI design system and chat UI                              | done                               |
| [02](02-landing-auth-legal.md)              | Landing, sign-in and legal pages                          | done (UI only)                     |
| [03](03-project-structure.md)               | Modular structure and conventions                         | done                               |
| [04](04-appwrite-foundation.md)             | Appwrite project, schema, Google auth                     | done                               |
| [05](05-personas-chats-data.md)             | Personas and chats on real data                           | done                               |
| [06](06-key-vault-and-providers.md)         | Key vault and provider connections                        | done                               |
| [07](07-onboarding.md)                      | Required onboarding modal (name, vault)                   | done                               |
| [08](08-streaming-chat.md)                  | Streaming chat with real model replies                    | done (live-provider check pending) |
| [09](09-settings-pages.md)                  | Settings as multiple pages                                | done                               |
| [10](10-shadcn-adoption.md)                 | Adopt shadcn/ui components, restyled to Cirrune           | done                               |
| [11](11-context-management.md)              | Context management (budget, window, summaries)            | done                               |
| [12](12-groq-provider.md)                   | Groq provider (official `@ai-sdk/groq`)                   | done                               |
| [13](13-chat-thread-actions-and-theming.md) | Chat thread actions and dark theme                        | done                               |
| [14](14-memory.md)                          | Memory (extraction, tiers, what-I-remember)               | done                               |
| [15](15-adaptation.md)                      | Adaptation (style card, relationship, toggle)             | done                               |
| [18](18-embeddings.md)                      | Embeddings (in-browser default, hybrid retrieval)         | done                               |
| [19](19-polish.md)                          | Polish (cost, lazy proactivity, reply-to)                 | done                               |
| [21](21-hardening.md)                       | Hardening (CSP, legal, evals, error sink)                 | done                               |
| [20](20-persona-creator.md)                 | Persona creator (draft a persona from a prompt)           | done (browser check pending)       |
| [22](22-persona-avatars.md)                 | Persona avatars (user-uploaded images)                    | done                               |
| [16](16-mobile-polish.md)                   | Mobile polish (safe areas, touch, composer, PWA manifest) | done                               |
| [17](17-pwa-install.md)                     | PWA service worker and install prompt                     | done                               |
| [18](18-mobile-app-bar.md)                  | Mobile app bar (bottom navigation on phones)              | done                               |
| [23](23-launch-readiness.md)                | Launch readiness (branding, SEO, icons, README)           | done (live checks pending)         |
| [24](24-model-selector.md)                  | Model selector (searchable, drawer on phones)             | done (browser check pending)       |
| [26](26-draft-revisions-and-model-memory.md) | Draft revisions (reference existing draft) + remembered models | done (browser check pending)  |
| [28](28-persona-archive-delete.md)          | Persona archive and delete                                | in-progress                        |
| [29](29-vault-gate-and-mobile-polish.md)    | Vault-gated loading, pull-to-refresh, mobile persona-list polish | done (browser check pending) |
| [30](30-chat-scroll-and-input-zoom.md)      | Chat stick-to-bottom and mobile input zoom                 | done (phone check pending) |
| [31](31-no-recap-prompting.md)              | No-recap prompting (replies stop describing the situation) | done                               |
| [33](33-human-feel-prompt-audit.md)         | Human-feel prompt audit (repeat-yourself fix, gaps, plan)  | done (live check pending)          |
| [34](34-persona-temperature.md)             | Persona temperature (variety knob)                         | done (browser check pending)       |
| [35](35-presence-beats.md)                  | Presence beats (read delay, read ticks, double-texting)    | done (browser check pending)       |
| [36](36-person-not-ai-copy.md)              | Person, not AI: in-app copy                                | done (browser check pending)       |
| [32](32-voice-samples.md)                    | Voice samples (3–5 example exchanges anchor the voice)    | done (browser check pending)       |
| [37](37-reply-style.md)                      | Reply style (asked-for detail beats the texting default)   | done (browser check pending)       |
| [38](38-roleplay-style.md)                   | Roleplay reply style (narration in asterisks)              | done (browser check pending)       |
| [39](39-mood-matched-emoji.md)               | Mood-matched emoji (no favourite on repeat)                | done (browser check pending)       |
| [40](40-background-replies.md)              | Background replies (the reply runner)                      | done (browser check pending)       |
| [41](41-unread-and-notifications.md)        | Unread counts and notifications                            | planned                            |
| [42](42-message-markdown.md)                | Message markdown (render drift instead of raw asterisks)   | done                               |

Statuses: `planned` -> `in-progress` -> `done`.
