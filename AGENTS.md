# Edge Event Platform — working contract

A four-person academic project. Keep changes understandable, reviewable, and
supported by real evidence. The current application is a foundation; future
product scope is not implemented behavior.

## Read for the task

| Task                                                                                              | Read and verify                                                                                                                           |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Routine: copy, CSS, isolated edits                                                                | Applicable instructions and affected files; check the diff and affected lint/types as needed                                              |
| Feature-local: shared logic, multi-file changes, unclear bugs                                     | [Docs map](docs/README.md), relevant owners and callers; a brief plan and targeted regression checks                                      |
| High-impact: schema, auth, security, concurrency, API contracts, CI, Wrangler, major dependencies | Relevant requirements/architecture, consumers, and current official docs; state risks and run integration checks or the full project gate |

Use targeted `rg` searches and read on demand. Do not load all docs or skills for
every task. Context7 is optional for unfamiliar or version-sensitive library APIs;
use official documentation when it is unavailable.

## Respect the owner

[docs/README.md](docs/README.md) maps questions to canonical sources. Code describes
current behavior; accepted requirements define intended behavior; configuration
owns versions and commands. Draft requirements describe future scope, not completed
features. Investigate disagreements instead of assuming code or prose always wins.
Update the owning document when intentionally changing its contract; link to it
from other docs rather than copying the rules.

## Keep the foundation intact

- Preserve Workers, Hono, React/Vite, Tailwind/shadcn, pnpm, and the D1/Drizzle
  direction. Explain a concrete reason before changing the stack. Keep this one
  deployable application; create modules only when real code needs them.
- Frontend alias: `@/* -> ./src/react-app/*`; retain the complete local UI collection.
  Reuse its components and existing theme tokens. Design details belong in
  [architecture](docs/architecture/overview.md#frontend-foundation).
- Use pnpm and its lockfile. Keep TypeScript strict; avoid `any`, speculative
  wrappers, unrelated refactors, and dependencies without a concrete need.
- Validate external input, preserve error handling, and enforce authorization on
  the server. Keep secrets out of git, logs, and client code, including `VITE_*`.
  Do not call the database from React or expose personal information in QR tickets.
- Preserve user work, history, and `baseline-cloudflare-template`. Pushes,
  deployments, and remote resource changes require task authorization.

## Cloudflare work

Before Workers, bindings, Wrangler, or other Cloudflare product work, retrieve
relevant [current official documentation](https://developers.cloudflare.com/workers/).
Read quotas from the affected product's `/platform/limits/` page. Check installed
versions and compatibility settings; do not assume generic Node APIs work in Workers.
After binding changes, run `pnpm cf-typegen` and typecheck. Never hand-edit generated
`worker-configuration.d.ts` to silence tooling. Local Explorer and operational
references are in [development setup](docs/development/setup.md#cloudflare-work).

## Use skills selectively

Repository skills live in `.agents/skills/`; `CLAUDE.md` and `.claude/skills` link to
the canonical instructions and skills. Choose the skill for the actual task from
[the skill guide](docs/development/agents.md); do not load the whole collection.
Keep the project's design, runtime, and dependency choices when applying generic
advice. Skills do not authorize unrelated work or remote actions.

## Finish with evidence

Run the affected checks; use `pnpm check` for infrastructure and major changes.
The [testing strategy](docs/testing/strategy.md) owns test scope and smoke procedures.
Use `verification-before-completion` before claiming success. Report what changed,
commands actually run, remaining gaps, and risks. Never invent test results,
screenshots, CI runs, deployments, or performance claims.
