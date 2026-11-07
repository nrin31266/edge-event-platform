# Documentation map and ownership

Read only the owners relevant to your task. Routine edits usually need only the
affected code and applicable `AGENTS.md`.

## Where information belongs

| Question                                                      | Canonical owner                                                                                                                                                                                |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What is this project and how do I start?                      | [Root README](../README.md) — human entry point and short quickstart                                                                                                                           |
| How should an agent work here?                                | [AGENTS.md](../AGENTS.md) — durable engineering constraints and task-sized verification                                                                                                        |
| What should the product do, and for whom?                     | [Product requirements](product/requirements.md) — draft scope, actors, workflows, non-goals                                                                                                    |
| What exists, and how does it fit together?                    | [Architecture overview](architecture/overview.md) — implemented boundaries, frontend conventions, planned direction                                                                            |
| What are the backend API and ticket contracts?                | [Backend design](architecture/backend-design.md) — route behavior, auth, and shared response DTOs                                                                                              |
| What owns the database model and data integrity?              | [Database schema](architecture/database-schema.md) — ERD, constraints, indexes, and transaction rules                                                                                          |
| How does the architecture address the Cloud Computing course? | [Cloud Computing Alignment](architecture/cloud-computing.md) — cloud concepts, planned evaluation, trade-offs, and academic evidence                                                           |
| Why was a technical choice accepted?                          | [Architecture decisions](architecture/decisions/0001-foundation-stack.md) — rationale and tradeoffs                                                                                            |
| How do I run, configure, or debug locally?                    | [Development setup](development/setup.md) — commands, environment handling, tooling exceptions, contribution loop                                                                              |
| Which skills exist and when should I use them?                | [Agent tooling](development/agents.md) — triggers, provenance, compatibility, updates                                                                                                          |
| What should be tested and how do I verify it?                 | [Testing strategy](testing/strategy.md) — current coverage, smoke procedure, future test layers                                                                                                |
| How do I demo ticket claim and check-in?                      | [QR check-in demo](development/qr-checkin-demo.md) — audit, local walkthrough, and mobile checks                                                                                               |
| What does the implementation currently do?                    | [Frontend](../src/react-app/App.tsx), [Worker](../src/worker/index.ts), and relevant callers                                                                                                   |
| Which commands, versions, bindings, and checks exist?         | [package.json](../package.json), [lockfile](../pnpm-lock.yaml), [.node-version](../.node-version), [Wrangler](../wrangler.json), [Biome](../biome.json), and [CI](../.github/workflows/ci.yml) |
| Did verification actually pass?                               | Fresh command output and hosted CI runs; a strategy document is not evidence                                                                                                                   |

## Keeping owners useful

Keep each rule, contract, or reference table in one owner. Elsewhere, a short
introduction and link are enough. The README quickstart is an intentional shortcut
to setup, not a second command reference. AGENTS governs conduct; skills provide
task-specific techniques; neither should become the project manual.

Code describes current behavior, not automatic product authority. When code breaks
an accepted requirement, fix the implementation and tests. When the requested
behavior changes, update its requirement, implementation, and tests together.
Treat drafts as proposals. If an important decision is unresolved, explain the
conflict to the lead; do not silently convert an assumption into a requirement.

Whoever changes behavior, configuration, or architecture updates the relevant
owner in the same PR. Internal refactors need no ceremonial documentation edits.
Add a document only when it has a distinct purpose and real content; route it here.
Reports and slides stay outside this repository.

## Basis for this organization

[Diátaxis](https://diataxis.fr/compass/) helps separate instructions, references,
and explanations; it does not require a larger folder tree.
[OpenAI's AGENTS guidance](https://learn.chatgpt.com/docs/agent-configuration/agents-md)
and [skills guidance](https://learn.chatgpt.com/docs/build-skills) support scoped
instructions and task-specific context. These are references, not project contracts.
