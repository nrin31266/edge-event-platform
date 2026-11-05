# Agent tooling

This guide owns the installed skill inventory, selection, and update process.
Project working rules live in [AGENTS.md](../../AGENTS.md).

## Shared installation

Skills are checked into `.agents/skills/`, with references shipped alongside each
`SKILL.md`. `CLAUDE.md -> AGENTS.md` and `.claude/skills -> ../.agents/skills` keep
Codex and Claude on the same instructions without copied content. New skills are
available for discovery on the next agent turn; if the client does not discover
them, restart its session. No global skill installation is needed for this repo.

## Choose by task

| Task                                           | Installed skill                  | Scope in this project                                                                        |
| ---------------------------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------- |
| Design a new screen or reshape a UI            | `frontend-design`                | Layout, hierarchy, and interaction within the existing theme                                 |
| Implement or refactor React behavior           | `vercel-react-best-practices`    | Relevant React/client rules; Next.js and RSC-specific advice does not apply to this Vite app |
| Review usability, accessibility, or UI quality | `web-design-guidelines`          | Review affected screens; fetch its current official guidelines when invoked                  |
| Review or re-review a pull request             | `pr-review`                      | Full Lyreo workflow; project context lives in `references/project-profile.md`                 |
| Compose, debug, or modify shadcn components    | `shadcn`                         | Use the correct Base UI APIs and existing local primitives                                   |
| Write/review Workers code                      | `workers-best-practices`         | Runtime compatibility, bindings, lifecycle, and security                                     |
| Use/configure Wrangler                         | `wrangler`                       | Installed CLI/config behavior and local/remote targets                                       |
| Investigate an unclear bug or failed check     | `systematic-debugging`           | Reproduce, trace the root cause, then fix it                                                 |
| Add testable feature logic or fix behavior     | `test-driven-development`        | A focused regression test; no new test framework for a text-only edit                        |
| Report a meaningful change complete            | `verification-before-completion` | Execute and inspect relevant checks before claiming success                                  |

Skills are complementary, not a checklist to load on every task. Read the relevant
reference/rule rather than an entire reference collection. Keep this project's
preset and local APIs when generic advice suggests different visual choices or
framework features. Skill examples do not justify mock product data, speculative
optimizations, extra dependencies, or unrequested deployments.

For shadcn, use the installed CLI through `pnpm exec shadcn` for project inspection;
verify an upgrade separately before applying instructions requiring a newer CLI.
Do not reinstall the UI collection or switch the preset as a side effect of using
the skill. Installing these files does not add application dependencies.

Context7 may help with unfamiliar/version-sensitive APIs if available. Direct
official docs are the fallback; no developer-specific MCP configuration is committed.
Tool availability is an environment fact, not a permanent project promise.

## Provenance

Sources were inspected before installation. These revisions identify the vendored
files; upstream instructions and references are retained. Upstream license files
are included where supplied, including the shared license notices at the skills root.

| Installed skill                  | Source revision                                                                                                                                              |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `frontend-design`                | [anthropics/skills @ ca45fc4](https://github.com/anthropics/skills/tree/ca45fc496a3436251f191354091d557da31c15b5/skills/frontend-design)                     |
| `vercel-react-best-practices`    | [vercel-labs/agent-skills @ 1a2c79d](https://github.com/vercel-labs/agent-skills/tree/1a2c79d4e6c4a2283dc2c614b6538cbe1ed5ca62/skills/react-best-practices)  |
| `web-design-guidelines`          | [vercel-labs/agent-skills @ 1a2c79d](https://github.com/vercel-labs/agent-skills/tree/1a2c79d4e6c4a2283dc2c614b6538cbe1ed5ca62/skills/web-design-guidelines) |
| `shadcn`                         | [shadcn-ui/ui @ b8d7baa](https://github.com/shadcn-ui/ui/tree/b8d7baa15b1dca5716f13153e63795fc3d741f6b/skills/shadcn)                                        |
| `workers-best-practices`         | [cloudflare/skills @ ed2d6ba](https://github.com/cloudflare/skills/tree/ed2d6ba89033ba8015591005ed9382cef550417f/skills/workers-best-practices)              |
| `wrangler`                       | [cloudflare/skills @ ed2d6ba](https://github.com/cloudflare/skills/tree/ed2d6ba89033ba8015591005ed9382cef550417f/skills/wrangler)                            |
| `systematic-debugging`           | [obra/superpowers @ 2ce8aa1](https://github.com/obra/superpowers/tree/2ce8aa15d05bd57213e6f746f953aafb7ded7a8b/skills/systematic-debugging)                  |
| `test-driven-development`        | [obra/superpowers @ 2ce8aa1](https://github.com/obra/superpowers/tree/2ce8aa15d05bd57213e6f746f953aafb7ded7a8b/skills/test-driven-development)               |
| `verification-before-completion` | [obra/superpowers @ 2ce8aa1](https://github.com/obra/superpowers/tree/2ce8aa15d05bd57213e6f746f953aafb7ded7a8b/skills/verification-before-completion)        |

The initial skills and the additions were installed using Codex's supported
skill-installer helper with explicit repository, revision, path, and repo-local
destination. The React source folder is `react-best-practices`; its installed
folder matches its declared name, `vercel-react-best-practices`.

To update, choose a specific upstream revision, inspect the skill and affected
references, use an available supported installer for this repo-local destination,
and review the resulting diff. Update this table in the same change. Do not
replace the entire pack, duplicate Claude copies, or infer installation from a name
mentioned in a document.

See [official skill discovery guidance](https://learn.chatgpt.com/docs/build-skills)
for client behavior. Skills unrelated to this application's stack are intentionally
excluded.
