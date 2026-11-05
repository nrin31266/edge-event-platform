# Development setup

## Runtime and installation

Use Node **24.19.0**, the working version declared in the sole Node version file,
`.node-version`. Select it through your preferred version manager; for example,
`fnm use` reads this file when fnm is installed. Do not add competing version files.
Use pnpm **11.22.0**, pinned by `package.json#packageManager`.
If pnpm is missing, follow its [official installation guide](https://pnpm.io/installation)
and select the pinned version. Do not create npm/Yarn lockfiles.

```bash
node --version
pnpm --version
```

Expect `v24.19.0` and `11.22.0`. Accept the project lead's GitHub collaborator
invitation before cloning this private repository. GitHub access is separate from
Cloudflare access.

```bash
git clone https://github.com/nrin31266/edge-event-platform.git
cd edge-event-platform
pnpm install --frozen-lockfile
pnpm check
pnpm dev
```

Before `pnpm dev`, follow [environment setup](#environment-and-secrets) and prepare
local D1 when business data is needed. Open the Vite URL printed in the terminal,
normally [localhost:5173](http://localhost:5173). Local development and verification
do not require Cloudflare login or remote resources.
Select “Check Worker” in the shell; expect “Worker connected”. The browser fetches
`GET /api/` and verifies `{"name":"Cloudflare"}`. On failure, it displays “Worker
connection failed”; check the dev terminal and browser console. See the
[smoke procedure](../testing/strategy.md#local-browser-smoke-procedure) for details.

## Editor

VS Code-compatible editors should install the workspace-recommended
`bradlc.vscode-tailwindcss` extension. Workspace settings associate CSS files with
its Tailwind CSS language mode so v4 syntax such as `source()`, `@theme`, and
`@custom-variant` is understood. Install the recommended extension and reload the
editor window if these directives are flagged by the standard CSS language service.

## Commands and quality gate

| Command                 | Behavior                                                                   |
| ----------------------- | -------------------------------------------------------------------------- |
| `pnpm format`           | Apply Biome formatting to supported source/config/docs                     |
| `pnpm format:check`     | Non-mutating formatting check                                              |
| `pnpm lint`             | Non-mutating Biome lint; warnings fail                                     |
| `pnpm typecheck`        | Check frontend, Vite config, and Worker projects with `tsc -b`             |
| `pnpm build`            | Vite production client and Worker builds, without another typecheck        |
| `pnpm check`            | Format → lint → typecheck → tooling tests → Worker tests → build → dry run |
| `pnpm cf-typegen`       | Regenerate `worker-configuration.d.ts` from Wrangler config                |
| `pnpm db:prepare:local` | Reset local D1 state, apply migrations, and load development seed data     |
| `pnpm test:integration` | Run Worker/D1 integration tests locally                                    |
| `pnpm test:tooling`     | Verify the local D1 reset helper against temporary test directories        |
| `pnpm test:demo`        | Run the local API smoke test; requires `pnpm dev` and seeded D1            |
| `pnpm preview`          | Build and start the local production preview                               |
| `pnpm deploy`           | Real deployment; outside the current foundation workflow                   |

TypeScript build mode may update ignored incremental caches in `node_modules/.tmp`;
it does not emit application JavaScript. All three projects retain strict checks.
Run the full gate before a major PR. Use affected checks for routine edits as
specified in `AGENTS.md`. `pnpm build` alone is not a typecheck or full quality gate.

Build output lives in `dist/client/` and `dist/edge_event_platform/`. The Cloudflare
plugin writes a redirected Wrangler config for the built Worker. Change source
`wrangler.json`, never `dist/` config. Preserve existing compatibility settings
unless a separate task justifies and verifies a change.

After adding/renaming bindings, run `pnpm cf-typegen`, inspect the generated diff,
and run `pnpm typecheck`. Do not hand-edit generated types for linting.
The current Worker uses a `DB` D1 binding. Its schema and migrations are described
in [database schema](../architecture/database-schema.md).

## Biome compatibility

Biome 2.6.4 is pinned and replaces ESLint. Formatting uses two spaces and LF.
Tailwind v4 directives and comments in Wrangler/TypeScript JSON configs are
supported explicitly. Markdown and YAML formatting are enabled. The formatter
excludes dependencies, builds, Wrangler local state, generated Worker declarations,
the package-manager lockfile, vendored skills, and duplicate symlink paths.
The editor config handles plain text conventions; no second formatter is installed.

The initial migration formats the existing UI collection and converts type-only
imports. These scoped lint exceptions preserve upstream primitive contracts:

| Scope / rule                                               | Reason                                                                                                                                                                                                                 |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI collection / `useSemanticElements`                      | Polymorphic/composable wrappers intentionally use ARIA roles on div/span elements; replacing them changes element/ref contracts                                                                                        |
| Breadcrumb / `useFocusableInteractive`                     | The current-page link is explicitly disabled, not an actionable navigation target                                                                                                                                      |
| Label / `noLabelWithoutControl`                            | The wrapper forwards children and `htmlFor`; association is supplied by its caller                                                                                                                                     |
| Input group / `useKeyWithClickEvents`                      | Addon clicks only focus the associated input; keyboard users can already Tab to the input                                                                                                                              |
| Code block / `noNoninteractiveTabindex`                    | Focus enables keyboard scrolling of the overflow container                                                                                                                                                             |
| Calendar / `noComponentHookFactories`                      | Preserve the existing DayPicker component adapter rather than redesign the unused primitive during tooling migration; inline component identities may remount on rerender and must be reviewed before product adoption |
| Chart, slider, code block, highlighter / `noArrayIndexKey` | Existing positional presentation slots have no persisted row state; reassess if interactive/reorderable state is added                                                                                                 |
| Sidebar / `noDocumentCookie`                               | Existing non-sensitive sidebar preference uses the broadly supported cookie API, not authentication                                                                                                                    |

Other recommended rules remain active, including hook dependency and security
rules. The root element assertion is justified locally by `index.html`.
Small migration cleanups remove redundant roles/dependencies, use stable field-error
message keys, and render chart CSS as style text rather than injected HTML.
Do not pass untrusted values into chart style configuration.
These exceptions are compatibility decisions, not proof that every unused primitive
has undergone a behavioral/accessibility audit. Review touched primitives in feature work.

## Environment and secrets

Copy `.dev.vars.example` to the ignored `.dev.vars` for local development. Use a
local-only Better Auth secret of at least 32 characters and a local bootstrap
token; the example contains placeholders, not working credentials. Email delivery
needs an intentional Resend key configuration. An empty `RESEND_API_KEY` uses
simulated delivery; a placeholder key cannot send real confirmation emails.
`pnpm check` supplies test-only values for Worker tests. No Cloudflare login is
required. `.dev.vars*` and `.env*` are ignored except safe examples.

`pnpm db:prepare:local` resets the local D1 state, applies migrations, and loads
development fixtures. It removes existing local D1 data, so use it only when a
reset is intended. For an existing database, `pnpm db:migrate:local` applies
migrations without resetting data. Never apply local fixtures to remote D1.

Worker secrets stay server-side. Never put secrets in `VITE_*`, which Vite embeds
in the browser bundle. Do not commit credentials, personal account identifiers,
local database state, or populated environment files. Real deployed secrets must
be configured through a separately authorized Cloudflare workflow.

Cloudflare recommends choosing `.dev.vars` or `.env` for local Worker secrets;
when `.dev.vars` exists, `.env` values are not loaded into the Worker environment.
See [local secrets](https://developers.cloudflare.com/workers/configuration/secrets/#local-development-with-secrets).
Do not confuse Worker environment loading with Vite's public frontend variables.

## API documentation and staging bootstrap

Run `pnpm dev`, then open `/api/docs` for Swagger UI; the raw OpenAPI 3.0.3 document
is available at `/api/openapi.json`. The document describes public, staff, admin, and
Better Auth endpoints, including cookie and bearer-token security schemes.
Registration and ticket-claim response DTOs are defined in
[shared API types](../../src/shared/types/api.ts) and described in
[backend design](../architecture/backend-design.md#45-danh-sách-endpoints-nghiệp-vụ-sự-kiện--đăng-ký).

To create the first staging admin, set a unique `INITIAL_ADMIN_BOOTSTRAP_TOKEN` as a
Cloudflare staging secret. Send it in `X-Bootstrap-Token` to
`POST /api/internal/bootstrap-admin` with `name`, `email`, and `password`. The endpoint
uses Better Auth password hashing and returns `409` after an admin exists. Remove the
bootstrap secret and redeploy once setup succeeds; never place the token or password in
Git, Swagger examples, or shell history.

## Cloudflare work

Local development and `pnpm check` use the local Workers runtime and deployment
dry run. Contributors do not need a Cloudflare account or production resources
for these commands. Cloudflare login/account permissions are needed only when an
explicit task uses remote resources, staging, or deployment. The project lead
will coordinate shared access then; do not provision personal resources during
onboarding. `pnpm deploy` is a real remote operation, not an onboarding step.

Use the Local Explorer URL advertised by the dev server to inspect local bindings,
storage, traces, or logs when debugging. Its API prefix is
`/cdn-cgi/local/explorer/api/`:

| Relative endpoint                        | Purpose                                               |
| ---------------------------------------- | ----------------------------------------------------- |
| `GET local/workers`                      | Workers and bindings                                  |
| `GET storage/kv/namespaces`              | KV namespaces                                         |
| `GET d1/database`                        | D1 databases                                          |
| `GET r2/buckets`                         | R2 buckets                                            |
| `GET workers/durable_objects/namespaces` | Durable Object namespaces                             |
| `GET workflows`                          | Workflows                                             |
| `POST local/observability/query`         | Read-only SELECT/WITH queries over `spans` and `logs` |

For example, send `{"sql":"SELECT service, name, outcome, duration_ms FROM spans WHERE parent_id IS NULL LIMIT 20"}`
to the query endpoint. Read log attributes through `json(attributes)`.
`POST local/observability/clear` removes captured evidence; use it deliberately.
Fetch the full schema at the API prefix only when the listed routes are insufficient.

Do not assume Node APIs work in Workers without checking compatibility.
Retrieve limits from the affected product's current `/platform/limits/` page.

- [Workers docs](https://developers.cloudflare.com/workers/) and [docs MCP](https://docs.mcp.cloudflare.com/mcp)
- [Cloudflare Vite plugin](https://developers.cloudflare.com/workers/vite-plugin/)
- [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/)
- [Generated types](https://developers.cloudflare.com/workers/wrangler/commands/#types)
- [Node.js compatibility](https://developers.cloudflare.com/workers/runtime-apis/nodejs/)
- [Worker errors](https://developers.cloudflare.com/workers/observability/errors/) — for error 1102, also retrieve current Workers limits
- Product references: `/kv/`, `/r2/`, `/d1/`, `/durable-objects/`, `/queues/`, `/vectorize/`, `/workers-ai/`, `/agents/` on developers.cloudflare.com
- If introduced: [Durable Objects rules](https://developers.cloudflare.com/durable-objects/best-practices/rules-of-durable-objects/) and [Workflows rules](https://developers.cloudflare.com/workflows/build/rules-of-workflows/)
- [Biome configuration](https://biomejs.dev/reference/configuration/)

## Team workflow

1. Start with a clean working tree. Run `git switch main`, then
   `git pull --ff-only origin main` to update it.
2. Create a task branch, for example `git switch -c docs/contributor-notes`.
   Use a short descriptive name; `feat/`, `fix/`, `chore/`, and `docs/` are useful prefixes.
3. Make scoped changes, stage the intended files, and commit them. Coordinate
   shared-file changes with the lead.
4. Run relevant checks during development and `pnpm check` before opening the PR.
5. Push the task branch with `git push -u origin HEAD`.
6. Open a pull request against `main` using the
   [PR template](../../.github/pull_request_template.md). Include the purpose,
   verification results, and any documentation impact.
7. Request review from the lead or a teammate and address their feedback.
8. Merge only after CI passes and the review is approved. Keep changes to `main`
   in reviewed PRs.

Each developer owns and understands their modules. AI agents assist implementation
and must follow [AGENTS.md](../../AGENTS.md); their code still needs human review
and verification. A task is not complete merely because an agent says it is.
See [agent tooling](agents.md) for the existing skills and usage guidance.

CI uses `.node-version`, the pinned package manager, a frozen lockfile, and
`pnpm check`. It never deploys and needs no Cloudflare credentials.
The quality gate includes tooling and Worker/D1 integration tests.
Check the actual GitHub Actions run for hosted verification; local checks alone
do not establish a hosted CI result. Deployments and remote resource changes need
separate task authorization.
