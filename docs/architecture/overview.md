# Architecture overview

## Source organization

The application is a **modular monolith** with one deployment boundary.
The React frontend is organized by feature. The Hono backend uses route modules,
shared authentication middleware, database access, and focused services.
Route handlers currently own validation, use-case orchestration, and SQL access.

```text
src/
  react-app/
    main.tsx                  Browser entry and router setup
    App.tsx                   Public, ticket, Staff and Admin route selection
    components/               Shared UI and navigation primitives
      ui/                     Installed shadcn collection
    features/
      events/                 Public event browsing
      registration/           Registration form and private receipt
      tickets/                Ticket claim, QR and cancellation
      checkin/                Staff workspace and camera scanner
      admin/                  Internal shell, Admin access and shared request UI
        api.ts                Cookie/no-store HTTP transport and error class
        use-admin-request.ts  Abortable reads, retry and refresh state
        admin-ui.tsx          Shared headings, loading, empty/error and pagination
        events/               Event forms, lists, registrations and assignments
        staff/                Staff account management
        analytics/            Attendance reports
    hooks/                    Browser/UI hooks shared outside features
    lib/                      UI utilities
  worker/
    index.ts                  Hono entry, common errors and route composition
    auth.ts                   Request-scoped Better Auth factory
    openapi.ts                API documentation and security schemes
    openapi-schemas.ts        OpenAPI response/request schema definitions
    middlewares/              Server authentication and role checks
    routes/
      admin/
        index.ts              Admin guard, then child route composition
        events.ts             Event list, create, detail and update
        registrations.ts      Admin registration listing
        analytics.ts          Per-event attendance queries
        staff.ts              Staff account creation and listing
        assignments.ts        Event/Staff assignment management
        dashboard.ts          Aggregate dashboard queries
      events.ts               Public event discovery
      registrations.ts        Public registration and cancellation
      tickets.ts              Token-protected ticket claims
      staff.ts                Authorized Staff event discovery
      checkin.ts              Check-in and atomic audit writes
      bootstrap.ts            First-Admin bootstrap
    db/                       Drizzle schema and D1 adapter
    services/                 Brevo integration and ticket email rendering
    utils/                    HTTP errors, pagination, search and crypto helpers
  shared/                     Browser-safe schemas and API contracts
```

Start with a feature's page, then its `api.ts`, the matching Worker route, and
the schema it uses. Keep feature-specific state and presentation together.
Admin's request hook and UI also serve the internal Staff workspace; they live
at the Admin root rather than inside event management. Event-specific badges
remain in `admin/events/event-ui.tsx`.

`worker/routes/admin/index.ts` installs authentication and the Admin-role guard
before mounting every child router. Child modules must remain behind that entry
point. `routes/staff.ts` serves Staff event access; `routes/admin/staff.ts` manages
Staff accounts. These are separate capabilities with different permissions.

Dependencies flow from browser code to shared contracts and HTTP APIs, and from
Worker routes to shared schemas, middleware, database and services. React never
imports Worker/database modules; shared code imports neither application.
Registration, cancellation and check-in keep their conditional D1 statements
and batch order together because those operations enforce atomic invariants.
The ticket page is owned only by `features/tickets/`.

## Implemented foundation

```mermaid
flowchart LR
    Browser["Browser: React SPA<br/>Admin / attendee / Staff<br/>QR rendered locally"]
    subgraph Cloudflare["Cloudflare: one application deployment"]
        Assets["Workers Static Assets<br/>Vite client build / SPA fallback"]
        Worker["Workers edge compute<br/>Hono API + Better Auth<br/>validation / authorization"]
    end
    D1[("D1 primary: managed SQL<br/>DB binding / Drizzle + prepared SQL<br/>APAC primary; replication disabled")]
    Brevo["Brevo HTTPS API<br/>ticket confirmation email"]
    Browser -->|"static routes / assets"| Assets
    Browser -->|"same-origin /api/*; Worker first"| Worker
    Worker -->|"typed DB binding; atomic batches"| D1
    Worker -->|"HTTPS; server-side credentials"| Brevo
```

React is the client application running in the browser; Vite supplies its build
and development tooling. Hono executes inside Cloudflare Workers, the serverless
compute platform used by this application. Local Workers/D1 tests and the separate
historical staging and production browser/API runs on 2026-11-11 verify the
implemented flow. The diagram's
D1 location describes a dated observation, not a promise that SQL executes at every edge.
Read replication was disabled. See the scoped results and remaining gaps in
[Cloud Computing Alignment](cloud-computing.md#production-verification-2026-11-11).

| Environment     | Compute and data boundary                                  | Status                                                                  |
| --------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------- |
| Local/test      | Vite/workerd and local D1; isolated test databases         | Local quality gate                                                      |
| Production demo | `env.production`: renamed production Worker, production D1 | Manual lifecycle/load evidence; later main CD deployment/smoke evidence |

The Worker was renamed in place to `edge-event-platform-production`, preserving
its secrets and DB binding. The official hostname uses the same production name.
D1 was copied into `edge-event-platform-production` in the same account under
maintenance, with schema/data reconciliation before retiring the old database.
There is no separate staging pipeline.
Old ticket paths/tokens can be used on the new hostname; sessions require login
again. Historical tests on the old hostname are not evidence for the renamed URL.
Delivery and rollback belong to [setup](../development/setup.md#release-flow).
The [first verified main CD run](cloud-computing.md#production-delivery-2026-11-11)
passed deployment and smoke; each release retains its own SHA/version evidence.

`src/react-app/main.tsx` mounts the public event browsing UI. `/` and `/events`
show a paginated list; `/events/:slug` shows event details. React Router 7 handles internal links and GET filters without reloading the
document. Direct URLs, reload, new tabs, search/page context and Back/Forward
remain available through the SPA asset fallback;
`/api/*` continues to run the Worker before static assets.

`src/react-app/features/events/` owns the local public DTO validation, same-origin
API client, abortable request state, cards, feedback states, and pages. It consumes
`{ events, pagination }` and direct event detail responses without changing shared
contracts. Server-side `q`/`time` filters paginate the full result set. Optional HTTPS
cover URLs use no-referrer image loading and a calendar fallback. Event dates use
Unix milliseconds and display in `Asia/Ho_Chi_Minh`.
The detail action opens `/events/:slug/register`. The registration module uses
`registerEventSchema` and `POST /api/events/:id/register`, with a per-form
synchronous submission lock. It maps validation and availability errors without
changing backend rules. A `201` shows the attendee, event, ticket code, and private
claim URL copy/download actions. Receipts stay only in component memory; the
separate `rawToken` field is discarded, with no URL navigation, console logging,
or browser storage of the receipt. Reloading requires the attendee to have saved
the link. The success view can open a ticket in a separate tab, preserving the
receipt; copy/save/open use the current application origin so local LAN access or
Vite port fallback does not send the attendee back to a different host.
The registration response has no delivery status, so UI does not claim email delivery.

`/ticket/:ticketCode?token=...` loads the ticket page on demand and fetches
`GET /api/tickets/:ticketCode?token=...` independently of registration memory.
The local DTO validates the direct response and matching ticket code/token.
Requests use no-store, no-referrer, omit credentials, and manual redirects;
redirect responses fail rather than forwarding secrets to another location.
An early HTML referrer policy protects asset requests and outbound navigation.
This does not remove the secret URL from browser history or change server cache
headers; no client analytics, token logging, browser storage, or external QR
service is introduced.

`/staff` and `/staff/events` open the Staff workspace with the shared sidebar shell.
The legacy `/staff/check-in` is an event picker entry. Staff sees only published
assigned events; Admin can operate all published events. The selected route
`/staff/events/:id/check-in` loads server-authorized metadata before mounting the
scanner, with no manual event ID input. Many Staff can share an event and one Staff
can handle many events. Session checks on entry, visibility/BFCache restore and
expiry fail closed. Same-user revalidation retains the workspace, search focus,
manual QR input and in-flight result, while a synchronous gate blocks new scans.
Hiding unmounts the camera; logout, identity/role changes or denial discard the
old workspace. A 403 removes the
scanner; old-event/unmounted responses cannot update a new scanner. Network/5xx or
malformed write responses show an unknown outcome and are never replayed automatically.
The backend rechecks assignment in the atomic check-in UPDATE. See the
[QR check-in demo](../development/qr-checkin-demo.md).

`features/tickets/ticket-qr.ts` encodes exactly `qrToken` (the check-in `rawToken`)
using `qr`, without PII, event ID, ticket code, or URL. A medium ECC matrix with a
four-module quiet zone is rasterized at integer module sizes, at least 768px
square. The browser canvas produces a PNG; display and download share that exact
data URL. Cancelled/used tickets and non-published events do not offer a usable
QR or download. Staff check-in remains the authoritative status check; attendees
can refresh the displayed status. Confirmed tickets offer cancellation using the
existing email/ticket-code API after claim. QR is hidden while cancellation runs,
then the authoritative claim state is reloaded even after a lost response. No
external image is loaded on the private claim page.

`features/admin/` owns the shared lazy-loaded `/login` and guarded `/admin` frontend.
There is one login form for both internal roles. Verified Admin defaults to
`/admin`, Staff to `/staff`; a permitted internal `next` destination is retained.
External URLs, login loops and destinations outside the role are discarded.
`/admin/login` remains a compatibility redirect to `/login`. The Staff workspace
redirects anonymous/expired sessions to this shared form, with no separate login UI.
The existing Better Auth React client calls same-origin `/api/auth` with cookies:
`signIn.email`, `useSession`/`get-session`, and `signOut`. No browser token or
credential persistence is added. Native auth errors are mapped separately from
the business API error envelope. `200 null` is anonymous; only a validated,
unexpired Admin session renders the shell. Initial loading and errors fail closed;
Staff sees a denial with logout and a link back to the Staff workspace. Background
revalidation of an unexpired cached Admin keeps the protected subtree mounted,
visible without replacing the shell or sidebar with a loading screen, preserving
dirty event forms and ownership of pending saves. Event fields remain editable;
only mutation actions wait for verification.
The mutation context denies new submits until access is confirmed, including
programmatic submits and expiry checked at dispatch time. A user-ID key resets
all protected state on identity changes; anonymous, expired, malformed or denied
access removes it, including any preview portal. The sidebar and open mobile
navigation remain mounted during routine background checks.
Retryable background session failures (network/timeout, HTTP 408/429/5xx) retain
only an already verified, matching and unexpired Admin owner in React memory.
`use-admin-access.ts` tracks that verification separately from Better Auth's cached
data: HTTP 503 enters a visible `interrupted` state with an inline Retry notice,
never mutation permission. Same-Admin verification restores the original component and
pending save; it does not remount/rehydrate fields or replay writes. Initial errors,
401/403, malformed data, role/identity loss or expiry discard ownership. Clearing
an error at the start of a retry is not proof of authorization; after denial,
cached data cannot revive the prior owner. Confirmed logout invalidates ownership
immediately even if the subsequent get-session call fails. Unknown errors also
discard ownership. Error text/response bodies are never displayed or logged.
Sessions still revalidate on focus, every minute and at expiration. Visibility
and pagehide lock mutations synchronously; visible/pageshow revalidate through the
same Better Auth client, and only the latest restore can release that lock.
Once the anonymous login form is visible, background verification preserves its
fields and focus in memory. A verified session redirects to the matching workspace.
Document navigation preserves reload/history; a back/forward-cache restore
rechecks the session before allowing new mutations; cached content remains visible
only while its previously verified owner is unexpired. Dirty forms register a
beforeunload warning only until save success or unmount; drafts are never stored
in browser storage. Already dispatched saves are not automatically cancelled or
repeated; their late results cannot update another identity's form. Frontend
guards serve UX; server middleware
remains authoritative. The responsive sidebar links to Dashboard, event management,
attendance analytics, Staff management and public events.

`features/admin/events/` owns `/admin/events`, `/admin/events/new`,
`/admin/events/:id`, `/admin/events/:id/edit` and
`/admin/events/:id/registrations`, plus `/admin/events/:id/staff`. They share the
Admin session guard and shell. Event navigation links information, registrations,
analytics and assignments; list filters, reset, refresh and successful-load times
are visible. Assignment writes are idempotent by pair and require the same mutation
gate as event forms; confirmation portals disappear during blocked revalidation.
The client uses the Admin Event APIs with same-origin cookies and
validates their direct event, `{ events, pagination }` and
`{ registrations, pagination }` responses. Create defaults to draft; Admin may
select immediate publication. Shared validation runs before a preview dialog and
again at confirmation. Preview reuses the public event detail component, including
the cover derived from the entered start date; its registration action is disabled.
One POST creates the chosen draft/published state without a follow-up PATCH. Only
supported, changed fields enter PATCH requests. The UI omits slug; the backend
generates it on create and keeps it when the title changes. Optional cover URLs
can be cleared with null. Terminal transitions require the saved event name.
Forms reuse the shared Zod
schemas and use combined native date/time inputs with minute precision (no seconds
or milliseconds controls). Inputs mean Vietnam time (UTC+7) and send Unix
milliseconds. Existing sub-minute timestamps remain untouched on unrelated edits. Terminal statuses cannot reopen; capacity cannot fall
below known active registrations. The server rechecks concurrent changes.
Client navigation retains the workspace shell and uses a blocker dialog for unsaved
event forms and private receipts; beforeunload still protects real document exits.
ScrollRestoration restores per-entry positions without storing private URLs.
The sidebar footer account menu contains logout. API 401
redirects to login; 403 shows denial. No token storage or registration cancellation/export is introduced.

`features/admin/analytics/` owns `/admin/analytics?eventId=...&page=...` under
the same Admin guard. The selector pages through the real Admin event list (50
per page); router GET forms preserve selection on reload and Back/Forward.
The existing Admin client validates the direct analytics DTO at runtime and
fetches event detail for location and schedule. Six KPI cards use backend counts
and percentage values, with no client-side division. Recharts/shadcn render
successful scans in 15-minute buckets and all scan results, with accessible data
tables and explicit empty states. Dates use Vietnam time; unknown scan result
codes retain a text label. A refresh of the same query retains the last successful data and marks the
refresh button busy. A changed query shows a regional skeleton; errors hide
stale data. Cancelled requests cannot publish data. API errors reuse the existing 401 login
redirect, 403 denial and retry flow. The report is loaded only after Admin access
is verified; Recharts is lazy-loaded with this route. The successful-load time is displayed after manual refresh. Metric semantics and limitations are
described in the [analytics API contract](backend-design.md#admin-get-apiadmineventsidanalytics).

`features/admin/staff/` owns `/admin/staff`, under the same Admin guard, identity
key and mutation gate. It lists real Staff accounts and creates them via the
existing GET/POST `/api/admin/staff` endpoints. GET returns a direct array (no
pagination); POST returns a direct account with HTTP 201. Both DTOs contain
`id`, `name`, `email`, `role: "staff"` and ISO datetime `createdAt`. The form reuses
`createStaffSchema`: trimmed name (2–50), trimmed/lowercase email and an initial
password of at least 8 characters. The POST body contains only name/email/password.
The server assigns the Staff role; event access is granted separately in the event
assignment panel. No public signup or role selector is introduced.

`admin/api.ts` shares the existing cookie/no-store HTTP transport and error class
with Event/Analytics clients (the old Event error export remains an alias).
Staff-specific response parsing strips extra fields and replaces raw API error
messages/details with safe Vietnamese text. The form retains drafts and pending
request ownership during same-Admin revalidation, denies new submits until access
is confirmed and ignores results after identity loss/unmount. A successful create
clears all fields, including the password, then reloads the list. A list or create
401/403 removes the Staff form; 401 redirects to login and 403 shows denial.
Credentials are never logged or stored in browser storage. The password exists
only in the form/request until success or unmount; the browser's password manager
remains user-controlled. No account editing/deletion, password reset, email
invitation or server-side pagination is supported by this UI.

`features/admin/dashboard-page.tsx` consumes Admin-only `/api/admin/dashboard`.
The server counts all events, non-cancelled registrations, checked-in attendees and
Staff, then returns status counts and bounded upcoming/draft lists. Counts use
independent aggregates rather than joins or per-event analytics calls. Data reflects
the last load, with manual refresh; no realtime/trend metric is fabricated.

`vite.config.ts` combines React, Tailwind v4, and the Cloudflare plugin. Development
uses Vite with the local Workers runtime; production builds emit `dist/client/`
and `dist/edge_event_platform/`. Wrangler consumes the build-generated config.
`wrangler.json` remains the editable source, with `nodejs_compat`, the existing
compatibility date, observability, source maps, and SPA asset fallback preserved.
Do not edit generated config or declaration files manually.

The Worker now implements public event discovery, atomic registration and
cancellation, token-protected ticket claims, staff/admin authentication, admin
event/staff management, check-in with atomic success audit logs, and attendance
analytics queries. Better Auth uses the D1/Drizzle schema; public sign-up is blocked.
Secrets remain server-side. The QR payload is an opaque token; only its SHA-256
hash is stored in registrations.

Ticket confirmations use Brevo's HTTPS API through the Worker's native `fetch`.
The shared HTML/plain-text renderer uses inline table layouts, full Vietnam schedule,
location, private ticket link and a manual-link fallback; user content is escaped
and no remote image/font/QR service is loaded. An empty API key simulates delivery locally. Sender verification, configuration,
and delivery checks are covered in [ticket email setup](../development/setup.md#ticket-email-with-brevo).

See [backend design](backend-design.md) for API behavior and response contracts,
[database schema](database-schema.md) for constraints and transaction rules, and
[development setup](../development/setup.md) for Swagger and first-admin setup.
The accepted product workflows are listed in [requirements](../product/requirements.md);
actual verification results remain separate from this architecture description.

## Frontend foundation

Frontend `@/*` resolves to `src/react-app/*` in TypeScript and Vite, without
`baseUrl`. Keep shadcn components in `src/react-app/components/ui/`; the complete
installed collection and its dependencies are intentional, including Recharts for
the attendance charts.

Preset `b1aIuQ2XC` provides the Luma shadcn components, Raleway and Remix Icon.
`index.css` owns the surface, text, focus and chart tokens. The public calendar
uses light surfaces with a navy introduction and photo-led event cards. Admin
and Staff share a navy navigation rail, white working surfaces and visible focus
states. Receipt, ticket and scanner use the same navy accents. `components.json`
owns shadcn configuration and `index.css` supplies both light and dark tokens.

The bundled, resized Cầu Rồng photograph is by
[Supanut Arunoprayote](https://commons.wikimedia.org/wiki/File:Da_Nang_Dragon_Bridge_(II).jpg),
licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Tailwind source detection is scoped to `src/react-app/` through the stylesheet's
`source(".")` import. Documentation and vendored skills must not generate application
utilities. Update this source scope if actual frontend templates move outside it.

## Application boundary and data placement

The implemented style is a **modular monolith deployed on Cloudflare Workers**:
one deployment boundary, straightforward team integration, and domain separation
without distributed-system overhead. Business routes are modules within the same
Worker; they do not create separate services or deployment boundaries.

D1 is accessed through `env.DB`, with Drizzle schema/query support and prepared SQL
for conditional writes and transactions. Migrations live in `drizzle/`. The browser
calls Worker APIs rather than connecting directly to the database. Local bindings
and production configuration are defined in `wrangler.json`.

Worker execution at Cloudflare's edge does **not** imply that every D1 operation
executes at the same edge location. Compute placement and database data location
are separate considerations; database access can add network latency. Record the
actual database placement and query behavior for each evaluation. See
[Cloudflare's D1 data-location documentation](https://developers.cloudflare.com/d1/configuration/data-location/).

The frontend serves event browsing, attendee registration, QR ticket claims,
the Staff/Admin scanner, Admin login, Admin event management and attendance analytics using the
documented API contracts and shared types.
See the [QR check-in demo](../development/qr-checkin-demo.md).
Team approval of schema and shared contracts is a human review step; implementation and passing local tests do not
imply approval.

## Decisions and evidence

See [ADR 0001](decisions/0001-foundation-stack.md) for accepted choices and
[testing strategy](../testing/strategy.md) for verification. Keep ADRs focused on
real decisions. Preserve actual PR, CI, test, migration, and measurement evidence
as it becomes available; do not infer performance from the platform choice.
The canonical course concepts, evaluation plan, and trade-offs are in
[Cloud Computing Alignment](cloud-computing.md).

Event workspaces keep the event heading and tab navigation mounted across
information, registrations, analytics and staffing routes. Each tab loads only
its content; analytics uses the current event directly. Creation opens a public
layout preview and navigates to the event detail after confirmation succeeds.
Saving edits also returns directly to the detail with the updated event data.
Returning to Information refreshes the event in the background without replacing
its heading or navigation. Successful reads and writes update the same snapshot;
reads started before a write cannot overwrite that result. Failed refreshes retain
the shell with a retry error; authorization failures remove the private content.
Search filters debounce typing for 300 ms (including IME composition); selects
apply immediately. URLs own filter state, including Back/Forward and reset links.
Soft deletion requires a name confirmation; its displayed title is selectable for
copying. Deletion preserves history. The UI omits a
deleted-events filter; the Admin API retains `status=deleted` for direct history
queries. The [backend contract](backend-design.md) owns access rules.
