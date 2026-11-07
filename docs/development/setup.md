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
Open `/events` to browse published events, then select a card for `/events/:slug`.
The UI fetches the public Worker APIs and displays an error with retry if the
request fails. An empty database with migrations applied shows the empty state;
a database without the `events` table returns an API error. Follow the
[smoke procedure](../testing/strategy.md#local-browser-smoke-procedure) for details.
The existing `GET /api/` health endpoint remains available for terminal checks.

New frontend copy/save/open actions keep ticket links on the origin currently
open in the browser, including a LAN address or Vite port 5174. The backend still
builds email links from `APP_URL`; existing saved/email links with the wrong host
or port are not repaired automatically. Choose a stable reachable local address,
start Vite with `pnpm dev --host 0.0.0.0` for a trusted LAN, and keep intended
`APP_URL`/auth origins consistent when configuring the environment. A phone's
`localhost` refers to the phone, not the development machine. Follow the explicit
[local auth origin setup](#admin-login-over-local-wi-fi) for Admin login; never
share a live ticket URL in issues, screenshots, or logs.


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
| `pnpm deploy`           | Deploy the last build; staging must be selected at build time              |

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
token; the example contains placeholders, not working credentials. An empty
`BREVO_API_KEY` uses simulated email delivery and is the example's default.
For real delivery, follow [ticket email setup](#ticket-email-with-brevo).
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

The required names in `wrangler.json` are also the local secret allowlist. Keep
all three keys present, including an empty local `BREVO_API_KEY` when simulating.
The installed Wrangler also allows `.dev.vars` to override declared `vars`, which
is how `BREVO_FROM_EMAIL` is set locally.
An environment-specific `.dev.vars.staging` replaces `.dev.vars` completely;
it must contain every required key. Staging secrets are configured separately on
the deployed Worker and are never uploaded from the local file automatically.

The top-level configuration is for local development: its URLs use localhost and
its D1 ID is a placeholder. Staging has its own URLs and D1 binding under
`env.staging`; no production environment is configured. With the Cloudflare Vite
plugin, select staging at **build time**, then check the resulting artifact:

```bash
CLOUDFLARE_ENV=staging pnpm build
pnpm exec wrangler deploy --dry-run
```

Inspect `dist/edge_event_platform/wrangler.json` and the dry-run output: Worker
`edge-event-platform-staging`, database `edge-event-platform-staging`, and both
URLs must target staging. `CLOUDFLARE_ENV` at preview/deploy time cannot retarget
an existing build. These commands only build/package; they do not apply remote
migrations or verify remote secrets. See
[Vite Cloudflare environments](https://developers.cloudflare.com/workers/vite-plugin/reference/cloudflare-environments/).

For an authorized staging release, use **migrate → deploy → initialize data**.
Review pending migrations for compatibility with the running Worker before applying
them. Additive schema changes can precede the code that consumes them; destructive
changes need a coordinated migration plan.

```bash
pnpm exec wrangler d1 migrations list edge-event-platform-staging --config wrangler.json --env staging --remote
pnpm exec wrangler d1 migrations apply edge-event-platform-staging --config wrangler.json --env staging --remote
```

Prepare an ignored `.env.staging.secrets.json` deployment file. For a new Worker,
include staging-specific `BETTER_AUTH_SECRET`, `BREVO_API_KEY`, and
`INITIAL_ADMIN_BOOTSTRAP_TOKEN`. **Every deployment file, including repeat
releases, must include the verified `BREVO_FROM_EMAIL`** to override the empty
sender in staging `vars`. Omitting it leaves that empty binding in the deployment;
continuing Wrangler's secret-replacement warning would replace the remote sender
and break email delivery. For an existing Worker, other unchanged secrets can be
omitted: remote secrets without a same-name configured variable are preserved.
Keep existing auth and bootstrap secrets when only updating email configuration.
Never print or commit the populated file.

```bash
CLOUDFLARE_ENV=staging pnpm build
pnpm run deploy --dry-run --secrets-file .env.staging.secrets.json
pnpm run deploy --secrets-file .env.staging.secrets.json
```

The first deployment must upload required secrets together with the code using
[`--secrets-file`](https://developers.cloudflare.com/workers/configuration/secrets/#upload-secrets-alongside-code).
Local `.dev.vars` values are not automatically uploaded. If the build reports
`edge-event-platform`, localhost URLs, or the placeholder D1 ID, it is the local
configuration: rebuild with `CLOUDFLARE_ENV=staging` before deploying.

After deployment, use [staging bootstrap](#api-documentation-and-staging-bootstrap)
if no admin exists, then create staff/events through the admin APIs. Local SQL
fixtures are not staging seed data. The generic `db:migrate:remote` script targets
the top-level configuration; use the explicit staging commands above. After
packaging staging, rebuild normally before returning to local preview/default
packaging. Real release operations require task authorization.

### Ticket email with Brevo

The Worker sends ticket confirmations through Brevo's HTTPS API using native
`fetch`; no SMTP client or SDK is needed. To enable real delivery:

1. In Brevo, add a sender under **Settings → Senders, Domains, IPs → Senders**
   and verify its email address with the code sent to that inbox.
2. Under **Settings → SMTP & API → API Keys & MCP**, create an API key with
   permission to send transactional emails. Store it as `BREVO_API_KEY` in the
   ignored `.dev.vars`. An SMTP key cannot authenticate this HTTP API.
3. Set `BREVO_FROM_EMAIL` in the same file to the verified sender's plain email
   address, for example `tickets@example.com`, without a display name or angle
   brackets. The application sets the display name to `Edge Event`.
4. Ensure transactional sending is activated in Brevo. If it is disabled, request
   activation from Brevo support. Restart the local dev server after configuration.

For staging, include `BREVO_API_KEY` and the verified `BREVO_FROM_EMAIL` in the
ignored deployment secrets file described above. The sender is uploaded as a
secret binding, overriding the empty committed default. Personal sender addresses
and API keys stay out of `wrangler.json` and client code. Keep `BREVO_API_KEY=""`
for simulated local development.

The Free plan currently includes 300 email sends per day. Without a custom domain,
Brevo temporarily rewrites a free sender address to a domain it controls; this
can support a course demo, but a verified sender alone does not guarantee inbox
delivery. Use an authenticated custom domain for long-term delivery.

Registration persists the ticket before attempting email delivery and still
returns `201` if email fails. Brevo's `messageId` means the API accepted the email,
not that it reached the inbox. For an intentional delivery check, register with a
real recipient address, inspect Brevo's transactional logs and the recipient's
Inbox/Spam, then open the ticket link. The ticket page remains planned; the
implemented claim endpoint is documented in [backend design](../architecture/backend-design.md).
Failures log only a non-sensitive event and optional HTTP status; keys, recipient
details and ticket tokens must stay out of logs.

References: [Brevo send API](https://developers.brevo.com/reference/send-transac-email),
[verified senders](https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-From-name-and-From-email),
[API keys](https://help.brevo.com/hc/en-us/articles/40159485019794-Create-and-manage-your-API-keys),
[sending activation](https://help.brevo.com/hc/en-us/articles/115000188150-Troubleshooting-Issues-with-Brevo-SMTP),
[free-plan limits](https://help.brevo.com/hc/en-us/articles/8292912279954-Add-or-remove-emails-from-your-plan),
and [sender address rewriting](https://help.brevo.com/hc/en-us/articles/14925263522578-Comply-with-Gmail-Yahoo-and-Microsoft-s-requirements-for-email-senders).

## Local demo accounts

Prepare local data without resetting an existing database:

```bash
pnpm install --frozen-lockfile
# On first setup only: copy .dev.vars.example to .dev.vars and configure local secrets.
pnpm db:migrate:local
pnpm db:seed:local
pnpm dev
```

The public frontend supports event browsing and attendee registration. Use the
event detail action to open `/events/:slug/register`; it requires no attendee
account. After registration, open the QR ticket or save the private link for
`/ticket/:ticketCode?token=...`; reload and a new tab fetch the ticket again.
Staff/Admin sign in at `/staff`, choose an assigned published event and open its
check-in desk. `/staff/check-in` remains a picker entry. An event can have many
Staff, and one Staff can be assigned to many events. Existing Staff accounts need
Admin assignment before scanning; apply migration 0003 before using this UI. The
local seed grants only its fixture events. Never reset an existing DB for this
upgrade. See
[the QR check-in demo](qr-checkin-demo.md).

Open `/login` for the shared internal login form: Admin opens Dashboard and Staff
opens assigned events. Authorized internal destinations survive login; old
`/admin/login` links redirect here. There is no separate Staff login form. `/admin` requires an Admin
session; Staff sees an access-denied screen and may sign out to switch accounts.
The shell provides the aggregate Dashboard, event management with assignment tabs,
attendance analytics, public-event navigation
and logout through the footer account menu. Internal links retain the shell; regional
skeletons cover new queries and refresh indicators retain current data. `/admin/analytics` selects an event; the event detail page also links
directly to its report. See the [analytics smoke procedure](../testing/strategy.md#attendance-analytics-smoke-procedure)
for local verification using existing data without seeding/resetting D1.
`/api/docs` remains available for backend
flows. Frontend auth uses the browser-managed HttpOnly session cookie, not the
Swagger bearer credential.

Use `pnpm dev --host localhost --port 5173 --strictPort`, then open
`http://localhost:5173/login`, matching the checked-in `BETTER_AUTH_URL`.
A different port, `127.0.0.1`, or LAN IP is a different origin and can fail Better
Auth's origin checks unless explicitly allowed below. Use an existing local account. If no Admin exists, follow
the separately authorized bootstrap procedure below (the endpoint also works
locally); the UI never seeds or creates accounts. Do not reset/seed an existing
database merely to test login, and do not overwrite existing local secrets.

### Admin login over local Wi-Fi

Vite development explicitly trusts `http://localhost:5173` and
`http://192.168.1.13:5173` in `src/worker/auth.ts`. This is an exact allowlist,
enabled only when Vite's `import.meta.env.DEV === true`. A production build and
non-Vite runtimes retain the configured Better Auth base origin alone. No
wildcard, CSRF bypass, cookie domain override or Admin role bypass is enabled.
See [Better Auth trustedOrigins](https://better-auth.com/docs/reference/options#trustedorigins)
and [Vite environment flags](https://vite.dev/guide/env-and-mode#built-in-constants).

For the current laptop IP, start (or restart the existing server with):

```bash
pnpm dev --host 0.0.0.0 --port 5173 --strictPort
```

On the same trusted Wi-Fi, open `http://192.168.1.13:5173/login` on iPhone.
Use the existing Admin, then check `/admin`, F5, analytics, logout and Back.
Laptop login at `http://localhost:5173/login` continues to work. The auth
client stays same-origin at `/api/auth`, with `credentials: include`; it must not
point the phone at `localhost`. Cookies are host-only, HttpOnly and SameSite=Lax;
the existing HTTP baseURL produces non-Secure cookies locally, while an HTTPS
production baseURL retains Secure cookies. Each host has its own browser cookie;
logging in on the laptop does not sign the phone in.

No `.dev.vars` change, account bootstrap or D1 migration/seed/reset is needed.
If DHCP changes the laptop IP, update the exact development LAN origin in auth
and its regression test; do not broaden the allowlist. Keep port 5173 fixed.

Troubleshoot in order: HTTP 403 `INVALID_ORIGIN` is an origin rejection before
credentials; HTTP 401 `INVALID_EMAIL_OR_PASSWORD` is a credential rejection.
If sign-in is 200 but get-session is null, inspect cookie storage/sending for the
same scheme/host: HttpOnly cookies are not visible through `document.cookie`.
Never paste session tokens or credentials into logs or reports.

After login, open `/admin/events`. Use **Tạo sự kiện** for a draft, then its detail
page to edit/publish or view registrations. List filters and pagination are in
the URL. Event forms always use Vietnam time (UTC+7), regardless of the machine
timezone. Use a dedicated event you own for smoke tests: changing an event to
completed/cancelled cannot be undone through the API. Existing attendee rows are
read-only in this UI. See the [Admin Event smoke procedure](../testing/strategy.md#admin-event-management-smoke-procedure)
for negative scenarios and browser checks. Do not seed/reset a local DB to test it.

| Email               | Password         | Role  |
| ------------------- | ---------------- | ----- |
| `admin@example.com` | `LocalDemo!2026` | admin |
| `staff@example.com` | `LocalDemo!2026` | staff |

These deliberately public credentials belong only to the local fixture. Never
use them on staging/production. The fixture stores Better Auth password hashes,
not plaintext passwords or fixed bearer sessions.

In Swagger, expand **Auth → POST /api/auth/sign-in/email**, select **Try it out**,
and submit the selected account's email/password. Equivalent HTTP request:

```bash
curl -i http://localhost:5173/api/auth/sign-in/email \
  -H 'Content-Type: application/json' \
  -H 'Origin: http://localhost:5173' \
  --data '{"email":"admin@example.com","password":"LocalDemo!2026"}'
```

The HTTP response follows Better Auth, with `redirect`, `token`, `user` and a
`Set-Cookie` header. A shortened example is:

```json
{
  "redirect": false,
  "token": "example-session-token",
  "user": { "id": "usr_admin_01", "role": "admin" }
}
```

Copy your returned `token` into **Authorize → bearerAuth**, without a `Bearer `
prefix. Admin can call `GET /api/admin/events` and create staff; staff receives
`403` with `error.code = FORBIDDEN` on admin routes. Both roles may call check-in
with a valid event/ticket. Sign-in failures retain Better Auth's `{ code, message }`
format. App-owned route errors use the
[business API contract](../architecture/backend-design.md#contract-requestresponse-và-lỗi).

Fresh seed data has five events and no registrations/check-in logs:

| Event ID             | State     | Capacity / purpose                             |
| -------------------- | --------- | ---------------------------------------------- |
| `evt_cloud_2026`     | published | 200; normal registration/demo                  |
| `evt_capacity_demo`  | published | 1; register once, then verify `409 EVENT_FULL` |
| `evt_draft_demo`     | draft     | 10; admin-only visibility                      |
| `evt_cancelled_demo` | cancelled | 10; terminal-state checks                      |
| `evt_completed_demo` | completed | 10; terminal-state checks                      |

New published/draft events start tomorrow and last two hours; terminal examples
start yesterday. Create tickets through the registration API, then use returned
opaque tokens for ticket claims and staff check-in. With simulated email, the
registration response provides the token directly. `pnpm test:demo` checks public
registration/ticket lookup against the running local server and consumes one
place in an event with at least two free places. Keep `BREVO_API_KEY` empty for
this smoke check unless real delivery is intentional.

Re-running `pnpm db:seed:local` restores the two fixture accounts' credentials/roles
and invalidates their sessions, so sign in again. Existing events (including edits,
dates and counters), registrations and audit logs are preserved; missing fixture
events are inserted. Legacy auth timestamps are corrected for the two fixture
accounts. Other local users are untouched. `pnpm db:prepare:local`
instead resets **all** local D1 data before migrating/seeding; use it only when
you intend to discard that data. Local fixtures must never be applied remotely.
Staging uses the separate bootstrap procedure below.

## API documentation and staging bootstrap

Run `pnpm dev`, then open `/api/docs` for Swagger UI; the raw OpenAPI 3.0.3 document
is available at `/api/openapi.json`. The document describes public, staff, admin, and
Better Auth endpoints, including cookie and bearer-token security schemes.
Operations are grouped as Health, Auth, Events, Registrations, Tickets, Check-in,
Admin Events, Admin Staff, and Bootstrap. Groups start expanded with operation
details collapsed; the filter
matches group names or paths. Open **Authorize**, choose `bootstrapToken`, and enter the
bootstrap token to send `X-Bootstrap-Token` for the bootstrap operation. Bearer
and session credentials are separate from the bootstrap credential.
Open a request's **Schema** tab to see required/optional fields, types, length/
pattern/enum constraints and field descriptions. App-owned input schemas are
generated from the same Zod validators used by the routes; cross-field rules such
as `endTime > startTime` are explained in the schema/operation descriptions.
The **Responses** section describes the success DTO (including nullable fields,
arrays/pagination and timestamp units), then only the errors relevant to that
operation. Select a named error example to inspect its code and JSON shape.
Cancellation success is `204` without JSON. Auth success/error schemas remain
separate from the app contract.

For Swagger testing, use **bearerAuth**. A same-origin sign-in can also set a
browser-managed HttpOnly cookie, but Swagger cannot set the forbidden `Cookie`
request header from an Authorize value. The served spec selects the cookie name
from the configured auth URL (`better-auth.session_token` for HTTP, `__Secure-`
prefix for HTTPS). `get-session` allows anonymous calls and returns `200 null`
without a valid session. When switching accounts, sign out and select **Logout**
in bearerAuth before entering the new token; an old bearer may override a newer
browser cookie. Operation descriptions state whether admin, staff, public access
or the separate bootstrap credential is required.
Registration and ticket-claim response DTOs are defined in
[shared API types](../../src/shared/types/api.ts) and described in
[backend design](../architecture/backend-design.md#45-danh-sách-endpoints-nghiệp-vụ-sự-kiện--đăng-ký).

To create the first staging admin, set a unique `INITIAL_ADMIN_BOOTSTRAP_TOKEN` as a
Cloudflare staging secret. Send it in `X-Bootstrap-Token` to
`POST /api/internal/bootstrap-admin` with `name`, `email`, and `password`. The endpoint
uses Better Auth password hashing and returns `409` after an admin exists. Remove the
old token by rotating the bootstrap secret after setup; keep the secret configured
because deployment validation requires its name. Secret changes are remote release
operations and need task authorization. Never place the token or password in Git,
Swagger examples, or shell history. Failed promotion removes the newly created
staff account and its dependent credentials/sessions; a cleanup failure is logged
as `bootstrap_admin_cleanup_failed` for operator follow-up.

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
