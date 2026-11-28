# Specs

Spec-driven development: each feature has a spec that records **what** we build, **why**, the **decisions** taken and what was rejected, and **how** it was built. A later contributor, human or AI, should be able to take over from the spec alone.

## Workflow
1. **Before coding:** copy `_template.md` to `NN-feature-name.md` (next number), fill Goal, Scope and Decisions, set status `in-progress`.
2. **While building:** update decisions as they change. Do not let code and spec disagree.
3. **After:** set status `done`, fill "How it was built" (files, flows) and "Follow-ups".
4. Architecture-level changes go in `00-architecture.md`.

## Index

| Spec | Feature | Status |
|---|---|---|
| [00](00-architecture.md) | Overall architecture and roadmap | accepted |
| [01](01-ui-design-system.md) | UI design system and chat UI | done |
| [02](02-landing-auth-legal.md) | Landing, sign-in and legal pages | done (UI only) |
| [03](03-project-structure.md) | Modular structure and conventions | done |
| [04](04-appwrite-foundation.md) | Appwrite project, schema, Google auth | done |
| [05](05-personas-chats-data.md) | Personas and chats on real data | done |
| [06](06-key-vault-and-providers.md) | Key vault and provider connections | done |
| [07](07-onboarding.md) | Required onboarding modal (name, vault) | done |

Statuses: `planned` -> `in-progress` -> `done`.
