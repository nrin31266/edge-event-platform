# Testing and verification strategy

## Current state

The current foundation provides Biome formatting/lint, strict TypeScript checks, Vite builds for
client and Worker, and Wrangler deployment packaging with `--dry-run`.
The GitHub workflow installs from the frozen lockfile and runs the same `pnpm check`.
It also checks the production build/target/dry-run on PRs. Push main can deploy
only after that SHA passes, using a dedicated production environment credential;
see [release flow](../development/setup.md#release-flow). The [first actual main release](../architecture/cloud-computing.md#production-delivery-2026-11-11)
passed; verify each subsequent release separately from PR CI.

Worker/D1 integration tests cover authentication, event visibility and pagination,
registration atomicity, ticket claims, check-in, and cancellation. They run through
`pnpm check` in GitHub Actions. Playwright E2E testing remains planned.

Unit tests cover registration input normalization, HTML/plain-text confirmation-email safety, and
event browsing API response validation, URL parsing, and Vietnam date formatting.
React DOM tests run with `pnpm test:react` in Happy DOM, separately from the
Workers/D1 runtime. They mount the real Staff page and scanner with deferred
HTTP responses to verify that an unmounted scanner cannot expire a later login,
while an active scanner still handles `401`. These tests also run in `pnpm check`.
Analytics DOM tests use the real client, schema and charts with controlled HTTP
responses and a measured chart container (Happy DOM has no layout engine). They
cover percentages/zeroes, Vietnam labels, accessible tables, selection/pagination,
loading/refresh, empty states, network retry and API 401/403. Visual responsiveness
still requires the Chrome smoke procedure below.
Node tooling tests check local D1 reset, mismatched production targets, pending/unknown
migrations, and bounded smoke retries/body failures.
There is no automated E2E suite yet. A one-time browser smoke check is runtime
evidence, not an automated regression suite or a production test.
A successful local command does not establish a hosted CI run.

The separate 2026-11-11 staging browser/API verification exercised the main
lifecycle, negative guards, small read workloads and two concurrent races.
Its version, measured results and limits belong to
[Cloud Computing Alignment](../architecture/cloud-computing.md#hosted-verification-2026-11-11).
It is one-time hosted evidence, not a committed browser suite or production test.

The later [production conversion run](../architecture/cloud-computing.md#production-verification-2026-11-11)
verified the renamed Worker/new D1 separately, including data reconciliation,
workload cleanup and retirement of the old database. Historical staging numbers
are not production measurements. The separate main CD run established automatic
delivery and postdeploy availability; it did not repeat the lifecycle/load workload.

## Verification interface

Use `pnpm check` for the complete local quality gate. Installation, individual
commands, and CI setup are explained in [development setup](../development/setup.md).
Use the task scope in [AGENTS.md](../../AGENTS.md) to choose targeted checks for
small changes. Keep the PR quality gate non-mutating; formatting fixes belong in development.
Only the main deployment job may mutate the hosted Worker.
A major foundation review also verifies the frozen install, symlinks, ignored
secrets/generated output, and final git diff.

## Local browser smoke procedure

1. Run `pnpm dev` and open its printed URL at `/events`. Use an already migrated
   local D1 database; setup and optional local fixtures are documented in
   [development setup](../development/setup.md). Do not reset an existing DB for UI checks.
2. Confirm the Edge Event header, Vietnamese hero, event cards, Luma/Stone/Blue
   theme, and loaded Raleway font. Check 375px, tablet, and desktop widths for overflow.
3. Open a card, reload `/events/:slug`, then use Back/Forward. Confirm the
   selected list page survives in `?page=` and the back link.
4. Verify nullable descriptions, long titles/locations, Vietnam date/time,
   capacity, registrations, remaining spots, and full badges. Full events block
   registration; available events link to `/events/:slug/register`.
5. Check loading with network throttling, offline/API errors and retry, an empty
   list, a missing event (API 404), an unknown UI path, and pagination boundaries.
   Controlled API fixtures may exercise these states during a smoke check; product
   code must always fetch the real API. Distinguish fixture evidence from real API evidence.
6. Tab through navigation, card links, pagination, and retry; check visible focus,
   headings, Vietnamese labels, and the skip link. Inspect console/network for
   unexpected errors and failed assets. Check reduced-motion loading placeholders.
7. Stop the dev server after verification.

For a terminal connectivity check while the server runs (adjust the printed port):

```bash
curl --fail http://localhost:5173/api/
```

When browser tooling is unavailable, report that limitation explicitly and ask for
manual browser verification. Do not infer rendered styling from a successful build.
Record actual output and limitations in the PR or handoff. Do not fabricate test
counts, screenshots, throughput, or security claims.

## Attendee registration smoke procedure

Use local D1 and simulated email (`BREVO_API_KEY` empty); never run a real email
smoke test as part of frontend work. Preserve existing data and use a dedicated
demo event plus an `@example.test` address. A registration consumes a real local
place; use the integration suite for isolated destructive/negative scenarios.

1. Open an available event, choose **Đăng ký ngay**, reload the registration URL,
   and verify Back/Forward and the event backlink preserve list page context.
2. Submit empty values, malformed email, and an invalid optional phone. Confirm
   field errors, accessible labels/descriptions, and focus on the first error.
   An empty phone is omitted; name/email use the shared schema normalization.
3. Submit valid values and double-click/press Enter repeatedly while pending.
   Confirm a single POST, disabled inputs/button, and a `201` success view with
   attendee/event/ticket code. Reload must never repeat the POST automatically.
4. Verify duplicate email, a newly full/closed event, server validation, and
   network/server errors. These are covered against isolated D1 and controlled
   network responses; manual checks must not tamper with other contributors' data.
5. Save the private claim URL using copy or the text download. Check clipboard
   failure fallback and file content privately, without attaching a live link to
   screenshots or logs. **Mở vé QR** opens a separate tab; it must not
   create another registration or claim email delivery. The success view warns before leaving an unsaved receipt; it stores
   no receipt/token in localStorage or sessionStorage.
6. Check mobile/tablet/desktop layout, focus, status announcements, browser console,
   and the existing event list/detail states. These require actual browser evidence.

## Ticket QR smoke procedure

Use only local D1, simulated email, and a dedicated demo attendee. Do not print
an issued claim URL or token in test reports or browser screenshots.

1. Register once, save/copy the link, and open **Mở vé QR**. The original receipt
   remains in its tab. Confirm attendee/event/ticket code, Vietnam times/location,
   and confirmed status. F5 and a fresh tab must fetch the existing ticket without
   sending another registration POST.
2. Decode the displayed QR locally with the Staff scanner: its text must be exactly
   the opaque `qrToken`/`rawToken`, not a claim URL, JSON, ticket code or PII. The
   scanner adds the selected event ID when calling the existing check-in API.
3. Choose **Tải QR PNG** and privately inspect the downloaded PNG. It must match
   the displayed QR, have an opaque white quiet zone and a square size of at least
   768px. No download starts automatically. Verify scanning on a real phone.
4. Check a missing token (no API request), invalid token/missing ticket, offline
   errors and retry. Never log native fetch errors: they may include a secret URL.
5. Use isolated integration fixtures for checked-in/cancelled states. They must
   clearly state used/cancelled and hide usable QR/download. A non-published event
   also blocks QR presentation. Do not edit contributors' live local tickets to
   force these states. Refresh confirms current server state; no live polling is claimed.
6. Verify 375px/tablet/desktop layout, keyboard focus, download/new-tab behavior,
   and existing event browsing/registration. Inspect request metadata privately:
   no referrer, no browser storage/telemetry of tokens, no third-party QR requests.
   Secret URLs can still appear in browser history; do not claim otherwise.
7. Test the frontend-generated link from 5174 and a trusted LAN address. Copy/save
   and open should retain that current origin. Backend email links still depend
   on `APP_URL`; report mismatches without changing backend configuration.

Ticket UI unit tests round-trip the actual QR raster through a decoder, check
private fetch options and error classes, and test 5174/LAN link normalization.
Integration tests issue a ticket through real Hono/D1 with simulated email, reopen
it repeatedly, and verify only one registration plus used/cancelled presentation.
These are not browser tests of PNG canvas/downloads, F5, or mobile layout.

## Unit tests

Vitest runs `test/unit/` together with Worker integration tests. Current tests cover
trim-before-validation and email HTML escaping/safe error handling. Extend these
with focused tests as deterministic rules and analytics calculations grow.
Email regressions also verify the Brevo request and `messageId` response, reject
malformed success responses or a missing live sender, and confirm simulation
does not call the network. The registration integration test uses test-only
credentials and a mocked Brevo response; these checks do not prove real delivery.

## Integration tests

The Cloudflare Vitest plugin applies migrations to isolated local D1 test databases
and exercises the Hono Worker. Tests cover event visibility, registration capacity
under concurrent requests, duplicate active emails, cancellation concurrency,
ticket claims, staff authentication, terminal event guards, and rollback when a
success audit log cannot be written. They also check OpenAPI path parameters and
the registration/ticket response contracts. Run them through `pnpm test:integration`
or the full gate. Avoid assuming a plain Node test proves Workers compatibility.

Event-update regressions pause the real D1 write while a competing request
commits, then verify stale publish conflicts for both terminal states and correct
time-constraint handling. Bootstrap fault injection verifies failed promotion
removes the new user/credentials and permits retry. OpenAPI checks cover functional
tags, bootstrap header security, admin list queries, and creation status codes.
Email and analytics tests use a fixed UTC timestamp to verify Vietnam time output.

Event browsing client integration tests bridge relative browser fetches to the
real Worker and isolated D1. They verify list/detail DTO compatibility, nullable
descriptions, millisecond timestamps, full capacity, empty lists, and detail 404s.
Registration client tests exercise the actual Hono/D1 flow with simulated email,
including duplicate email and event availability changes. Unit tests cover shared
schema validation, optional phone omission, response validation, secret field
redaction, network errors, and the per-form submission lock. These tests do not
render the UI or verify browser history and responsive layout.

An Admin route-composition regression exercises all twelve endpoints across
Dashboard, events, registrations, analytics, assignments and Staff management.
It requires `401 UNAUTHENTICATED` without a session and `403 FORBIDDEN` for Staff,
so moving handlers into child routers must retain the parent Admin guard.

API contract tests check direct resource/list responses, cancellation `204` with
an empty body, compact error codes/details, malformed JSON, auth guards, API 404,
and safe unexpected failures. Fault injection distinguishes real duplicate email/
slug constraints from unrelated DB failures. Both demo scripts consume the same
direct responses; Better Auth retains its native response/cookie/header behavior.

The local-seed and Admin auth client tests apply the development fixture to isolated D1
databases. The local-seed test verifies both demo passwords through real Better Auth sign-in, role
checks, session invalidation and reseeding without destroying edited events,
registrations or counters. The shared migration setup does not seed accounts, so
bootstrap tests still start without an admin. No local/remote user database is reset.

Admin auth UI unit tests exercise shared form validation, duplicate submission,
native Better Auth errors/network failures, session-null handling, expiry,
Admin/Staff access and public-route isolation. Client integration tests use the
installed Better Auth React client against the Worker with an isolated fixture
database and a test cookie jar. They cover sign-in, a fresh client restoring the
cookie, Staff denial, server-side expiry and logout. A separate controlled HTTP
transport verifies that the real client preserves `401` and
`INVALID_EMAIL_OR_PASSWORD`, the frontend displays its Vietnamese credential error,
and `200 null` remains anonymous. These tests do not render React components or
automate browser history/mobile layout.

### Mounted Admin session revalidation regression

`test/react/admin-session-refresh.test.tsx` mounts the real Admin area, shell,
create/edit form and submitter in Strict Mode. Each case uses the installed Better
Auth React client with controlled HTTP responses; neither the session hook nor
the form is replaced with a mock. Fake timers exercise the actual 60-second
polling and delayed responses without waiting a real minute. The original blocker
was reproduced as a disconnected form DOM node and discarded pending-save state
during an otherwise valid same-Admin refresh.

Transient-failure regressions use real Better Auth HTTP/session transitions:
503 → Retry → delayed same-Admin success must retain the exact create/edit form
DOM node, title, description, date and validation state. During failure/retry,
hidden/inert controls and the mutation context block even programmatic submits.
Pending POST/PATCH tests retain their original submitter/result and duplicate
lock; writes completing during uncertainty remain hidden until verification,
failed writes require an explicit retry, and no write is automatically replayed.
Network rejection, initial 503 without an owner, verified expiry during outage,
401/403 followed by 503, malformed/revoked/Staff/different-Admin recovery and
confirmed logout followed by 503 exercise the discard boundary. Only transport
is mocked; the auth hook and session atom remain real. Unit tests cover retryable
status classification and rejection of unverified/expired/mismatched owners.

Coverage includes dirty create/edit inputs, a delayed 450ms refresh, hidden/inert
content and blocked programmatic submits, pending create/PATCH ownership, duplicate
submission locks, saves completing during refresh, failed saves/retry, local expiry
while a refresh is pending, revoked sessions, Staff denial, identity changes with
late save results, real visibility refresh, logout and dirty-state cleanup after
save. The mobile sidebar test also checks that its portal disappears while the
protected form remains mounted. Existing backend/Staff scanner tests are retained.

BFCache tests dispatch pagehide/pageshow with explicit persisted metadata because
Happy DOM aliases PageTransitionEvent to Event and drops that constructor option.
They verify retained hidden state, successful restoration and revoked-session
denial, but do not replace a real Chrome back/forward-cache check. The beforeunload
test checks conditional cancellation; browser warning text/eligibility remains
browser-controlled. Assertions wait for Better Auth's actual 10ms logout signal.

Chrome regression procedure (use an existing Admin and a dedicated local event;
no seed/reset, role edits or changes to another member's event):

1. Open `/admin/events/new`, enter an unsaved title and description. In DevTools,
   use a custom throttling profile with about 450ms latency. Wait at least 60
   seconds for get-session polling, or switch to another browser tab and return.
   While session access is being checked, protected controls must be hidden and
   unavailable. Afterwards the original values must remain, with no POST.
2. Repeat on `/admin/events/:id/edit`, changing title/description. Verify the
   draft survives repeated refreshes and that the event detail is not refetched
   simply because the auth query refreshed.
3. Start a save with throttling enabled, switch tabs and return while POST/PATCH
   is pending. After both requests settle, verify the success/error belongs to
   the same form. Repeated clicks/Enter must not create another mutation. A failed
   save retains input and permits an explicit retry only after access is confirmed.
4. Try leaving a dirty page and cancel the browser warning. After a successful
   save, navigation must no longer warn. Accepting a reload intentionally discards
   an in-memory draft; this fix does not persist drafts across document reloads.
5. With a dirty form in tab A, sign out in tab B, then return to A. Confirm its
   private form disappears and Admin operations are unavailable. A subsequent
   login, including another Admin identity, must not inherit the old draft.
   Staff/role-loss cases are covered by controlled tests; do not modify local DB
   roles merely to reproduce them.
6. Navigate away from a dirty page deliberately, then Back/Forward. If Chrome
   restores from BFCache, content must stay hidden until a fresh session check;
   same-Admin state survives while invalid access is denied. A cache miss is a
   full document load and cannot preserve an in-memory draft. Check an open mobile
   sidebar at 375px too: it must disappear during revalidation.
7. Recheck Admin login/logout, event list/detail, create/edit, registrations,
   public browsing/registration/tickets and `/staff/check-in`. Session polling,
   CSRF and backend authorization must remain enabled. No real secrets or cookie
   values should be copied into screenshots, logs or reports.
8. With a dirty create/edit form, temporarily make only get-session return 503
   (for example a local DevTools response override), or use Offline. Trigger tab
   visibility refresh. The draft must stay mounted but hidden/inert, with a Retry
   notice. Restore the original response/network, then Retry: every draft field
   and validation state must return. Repeat with a pending save and verify only
   one POST/PATCH, and a result only after that request actually settles. A lost
   write response has unknown outcome; inspect existing data before explicit retry.
   Use isolated automated cases for 401/403/revocation/role changes rather than
   modifying local accounts, cookies or database roles just to test denial.

Wrong-password coverage is split at the HTTP boundary. The `auth-http` Vitest
project runs `test/runtime/admin-auth-http.test.ts` in a Node test runner, but the
actual backend runs as a bundled Cloudflare Worker via the installed Wrangler
`createTestHarness`. It uses the real Hono routes, Better Auth and D1 adapter,
existing migrations and development fixture in ephemeral D1. It asserts HTTP
`401`, native error code, no session cookie, `get-session` returning `200 null`,
and zero session records. A correct-password control prevents a broken fixture
or an always-401 endpoint from passing. Teardown closes the Worker, checks captured
runtime error logs and removes only the test's temporary directory. The temporary
root has no developer secret files; only test credentials are configured. No
developer database is seeded or reset. `pnpm test:integration` and `pnpm check`
automatically run both Vitest projects.

This separation addresses a demonstrated test-environment difference: the original
same-context Workers test passes its HTTP assertions but reports an additional
unhandled `APIError` with Better Auth 1.7.15; the bundled Worker returns the same
native error without a runtime error. Earlier direct API calls, including
`asResponse: true` and awaited `.rejects`, also reproduced the extra rejection,
while minimal timer/scrypt/AsyncLocalStorage diagnostics did not. The exact internal
Promise remains unidentified. Cloudflare documents that
[`exports.default.fetch()` shares the test runner context and Vite module resolution](https://developers.cloudflare.com/workers/testing/vitest-integration/write-your-first-test/#integration-tests),
whereas a separately bundled Worker uses normal Workers resolution. The regression
now runs in that separate environment; no global rejection handler, ignored errors,
skips, dependency upgrade or backend auth change is used. All other Worker/D1
integration tests retain the existing Workers test runner.

For Chrome smoke testing, use the matching local origin from
[development setup](../development/setup.md). Open `/admin` while signed out and
confirm it reaches `/login` without dashboard content. Try blank fields,
invalid email, a short password and wrong credentials, toggle password visibility,
then sign in with an existing Admin. Check the displayed identity, F5, direct
navigation, Back/Forward, opening login while authenticated and logout followed
by Back. Repeat with Staff and confirm denial, not dashboard content. Use DevTools
offline/request blocking to check session and login errors/retry, and slow the
sign-in request to verify repeated clicks/Enter create one POST. Check mobile
menu/keyboard focus at 375px and desktop layout. Confirm `/events`, registration
and saved ticket URLs still work. Do not seed/bootstrap/reset a contributor's DB
to perform this smoke test; unavailable local credentials remain a manual gap.

## Admin login over LAN regression

`test/runtime/admin-auth-lan.test.ts` bundles the real Worker with Vite's DEV flag
set to true/false in separate development and production fixtures. Both use
ephemeral D1 and test-only credentials; no developer secrets or persistent local
database are loaded. The regression first failed because LAN requests returned
403 instead of a successful sign-in / wrong-password 401.

It verifies localhost and the exact LAN origin can sign in, receive HTTP-compatible
host-only HttpOnly/SameSite=Lax cookies, restore a session, access Admin events and
sign out. Unknown hosts, another IP, port, scheme and suffix lookalikes remain
403 `INVALID_ORIGIN`, including cookie-authenticated CSRF attempts. Staff remains
403 on Admin APIs. With DEV false, both local HTTP origins remain rejected and
the configured HTTPS origin receives Secure cookies. The original wrong-password
runtime test remains unchanged. Test types include `vite/client` because Worker
auth now reads Vite's typed development flag.

For physical iPhone verification, follow
[Admin login over local Wi-Fi](../development/setup.md#admin-login-over-local-wi-fi).
These HTTP tests prove response/session behavior, not Safari's actual cookie jar.
Check login, F5, protected Analytics, logout and Back on the phone, then repeat
laptop login. Do not recreate an Admin or reset/seed D1 for this smoke test.

## Attendance Analytics smoke procedure

Use the existing local Admin account and D1 data. This frontend is read-only: do
not seed/reset the developer database or create scan logs just to populate charts.
Run `pnpm dev --host localhost --port 5173 --strictPort` and sign in at
`http://localhost:5173/login` using the already configured local origin.

1. Open **Thống kê tham dự** in the sidebar (`/admin/analytics`), choose an event,
   then **Xem thống kê**. Also follow the analytics link in Admin event detail.
   Verify the title, status, location, Vietnam schedule and detail backlink.
2. In Network, compare the six KPI values with the direct response from
   `GET /api/admin/events/:id/analytics`. `attendanceRate` and `occupancyRate`
   already contain percentage values (66.7 means 66.7%, not 0.667%). The current
   registration counter is active registrations, not every historical row.
3. For an existing event with data, verify the successful-scan bars by 15-minute
   bucket and the scan-result bars. Expand both data tables. Scan results count
   attempts, not unique attendees; an unsuccessful attempt is not proof of fraud.
   All dates/times are UTC+7, including tooltips and the full dates in tables.
4. For an existing empty event, verify zero KPI values and empty chart messages
   with no fake points, NaN or Infinity. If no suitable local event exists,
   rely on isolated automated fixtures for this case; do not alter shared data.
5. Use **Làm mới dữ liệu**, F5, direct URLs, and Back/Forward. Selection and selector
   page survive in the query string. Use pagination if there are more than 50
   events; the selected event remains selected even on another selector page.
6. Throttle Network: same-query refresh retains KPIs and marks the button busy; changing the event shows a regional skeleton; block the analytics
   request/use Offline to check error and **Thử lại**. Sign out, then visit the
   report URL in an incognito tab: login redirect and no report. Staff is denied.
   Expired API cookies follow the existing 401 login flow; 403 shows denial.
7. At 375px, tablet and desktop widths, check the mobile sidebar, selector,
   stacked KPI/chart cards, table scrolling, long titles/labels and no page
   overflow. Tab through controls and expand tables with the keyboard. Inspect
   Console for chart sizing/errors. Confirm Admin events, logout, `/events`,
   registration and saved QR tickets still work.

`test/unit/admin-analytics.test.ts` checks the client contract, invalid/missing
required fields, safe formatting, routes, unknown codes, network and HTTP errors.
`test/integration/admin-analytics-client.test.ts` uses real Hono, Better Auth
cookies and ephemeral test D1 to verify zero metrics, aggregate counts, 66.7%
attendance, 15-minute buckets, all scan outcomes, 404, Staff 403 and expired 401.
Fixtures never enter the production bundle or the developer's persistent D1.

The backend returns only buckets with data, with no period filter, real-time
stream, generated timestamp, demographic breakdown or historical registration
series. The frontend provides manual refresh and does not invent those metrics.
Summary and scan series are separate backend queries; concurrent activity may
produce temporarily different totals. See the owning
[analytics contract](../architecture/backend-design.md#admin-get-apiadmineventsidanalytics).

## Admin Staff Management smoke procedure

Run `pnpm dev --host localhost --port 5173 --strictPort` with the existing migrated
local D1 and Admin account. Do not reset/seed, bootstrap another Admin or change
secrets. These manual steps intentionally create one local Staff account; the
automated tests create accounts only in the ephemeral test database.

1. Sign in at `http://localhost:5173/login`, then open **Quản lý nhân viên**
   (`/admin/staff`). Compare names, emails, Staff roles and UTC+7 dates against
   GET `/api/admin/staff` in Network. The API has no pagination. Check the empty
   state with isolated automated fixtures rather than deleting local accounts.
2. Submit blank fields, an invalid email, a one-character name and a password
   shorter than 8 characters. Check field messages, focus and no POST request.
3. Create one dedicated local Staff account using a unique `@example.test` email
   and a password you keep privately. Expect HTTP 201, success notice, cleared
   password and a refreshed list containing the account. No email is sent by
   this Staff endpoint. Do not paste credentials or request bodies into reports,
   logs, screenshots or Git. Reuse its email to verify 409 duplicate handling.
4. In a separate incognito window, open `http://localhost:5173/staff/check-in` and
   sign in with that Staff account. Verify Staff identity and scanner entry UI;
   no ticket scan is needed for this test. Then visit `/admin/staff`: Admin access
   must be denied. The original Admin window should remain signed in. This UI
   does not implement account deletion; retain the test account deliberately.
5. Throttle requests to check loading, pending/duplicate-submit locking, then
   Offline/block requests for error and Retry. If a POST response is lost, refresh
   the list before retrying because the server might already have created it.
   Initial/list failure disables creation until the list loads successfully.
6. With unsaved fields or a pending POST, wait 60 seconds or switch tabs and return
   under 450ms latency. Same-Admin refresh must preserve the form and the pending
   save; no new POST while access is unconfirmed. Logout/identity loss must discard
   the form. Confirm 401 redirects and 403 denial via controlled tests; no local
   role/database edits are necessary.
7. Check 375px, tablet and desktop: stacked form, mobile Staff rows/desktop table,
   long names/emails, no horizontal page overflow, keyboard labels/focus and live
   success/errors. Open the URL directly, F5, Back/Forward and check the active
   sidebar entry. Native document navigation intentionally discards unsaved Staff
   input; there is no credential draft persistence.
8. Smoke existing Admin login/logout, Event Management, Analytics and public
   browsing/registration/tickets and assigned-event selection/scanner.

`test/react/admin-staff.test.tsx` mounts the real Admin area, auth client and Staff
form/list with only HTTP responses controlled. It covers field validation/focus,
loading/empty/retry, success/list refresh, duplicate submission, 400/409/network,
401/403, password clearing/no storage or logging, same-Admin revalidation and
pending ownership, identity changes and revoked sessions. Unit tests validate
Staff DTO parsing, safe errors, schema normalization, routes and network/abort
handling. `test/integration/admin-staff-client.test.ts` uses actual Worker routes,
Better Auth cookies and ephemeral D1 for list/create/duplicate, newly created
Staff login, continued Admin access and rejected Staff/expired-session mutations.
The full project gate retains Event, Analytics and session revalidation tests.
Mounted DOM tests do not prove physical browser layout, F5 or BFCache behavior;
use the Chrome steps above for those checks.

## Admin Event Management smoke procedure

Use the existing local Admin and already migrated D1. Do not seed/reset data or
change secrets. Keep all mutations confined to a dedicated event created for
this smoke test; never close another contributor's event.

1. Open `/admin/events` after login. Check all-status and status-filtered lists,
   pagination, empty/out-of-range pages, detail links and edit links. Open direct
   detail/edit/registrations URLs, F5, then Back/Forward. Check 375px, tablet and
   desktop widths, sidebar, table scrolling, keyboard focus and field labels.
2. Fill the compact create form without a slug field. Use the combined date/time
   picker with minutes only, preview the public detail layout, return to editing,
   and confirm either a draft or immediate publication. Preview must send no POST;
   confirmation sends one POST, and a published event appears in the public catalog.
   Confirm the backend supplies a stable link. Verify required fields, invalid HTTPS cover URLs,
   non-integer/zero capacity and an end time before start. Set a known Vietnam
   date/time and verify it in the detail and edit views, including on a device
   using another timezone. Double-click/press Enter while throttled: one POST.
3. Edit the title/location and save. Confirm the updated detail opens immediately,
   without an extra confirmation link; reopen edit and reload to check the saved data.
   In DevTools, verify PATCH contains
   only changed supported fields. Create should be `201`, update `200`, with no
   client-supplied creator, ID or registration counter. Optional imageUrl can be cleared with null. Saving an
   unchanged form should issue no PATCH. Reload must never automatically resubmit.
4. Test invalid cover input and failed saves with input retained. Legacy explicit-slug conflicts are covered by isolated integration tests.
   Existing terminal events may update ordinary details but cannot reopen.
   Capacity below active registrations is rejected. Use isolated integration
   tests for concurrent/terminal mutations instead of altering shared local data.
5. Open registrations for an existing event. Verify name/email/optional phone,
   ticket code, status, creation and check-in time, empty state and pagination.
   No claim token, QR credential, cancellation or export action is offered.
6. Use DevTools offline/request blocking for errors and retry on GET requests;
   verify inputs survive a failed save. A lost mutation response can have an
   unknown outcome: inspect the list/detail before resubmitting. A missing event
   shows 404 even though its registrations endpoint alone returns an empty list.
7. In an anonymous tab, visit `/admin/events/new` and verify login redirect.
   Repeat with Staff for denial; expire the local browser session for API 401.
   API 403 shows denial, with logout available. Confirm `/admin`, login, logout,
   public events, attendee registration and saved QR tickets still work.

`test/unit/admin-events.test.ts` covers route parsing, UTC+7 conversion, precision,
shared-schema validation, supported/changed payloads, submission locks, safe API
errors, request loading/retry/empty states and ignoring cancelled requests.
`test/integration/admin-events-client.test.ts` uses real Hono/Better Auth cookies
and isolated test D1 for list/filter/pagination, create/detail/PATCH, registrations,
validation/conflicts, Staff denial and expired sessions. Fixture cleanup touches
only test-owned rows in the ephemeral binding. These are not rendered browser or
automated F5/responsive tests; Chrome smoke results must be recorded separately.

## Backend explorer smoke procedure

For a local Swagger smoke check, open `/api/docs` and confirm nine expanded groups
with operation details collapsed,
no `default` group, filtering by group name/path, and working expand/collapse controls.
In **Authorize**, use a dummy bootstrap credential and verify a bootstrap request
sends `X-Bootstrap-Token` and receives `403`; never capture real credentials in
screenshots or request logs. Verify the admin list query inputs and `201` creation
responses are visible. This checks explorer behavior without creating a local admin.

For a seeded, isolated local DB, also exercise Swagger sign-in with the public demo
credentials, Authorize with the returned bearer token, and verify admin list access
versus staff `403 FORBIDDEN`. Remove only the test browser's local cookies to check
bearer authentication independently. Register a ticket, check it in as staff,
verify duplicate scan `409 TICKET_ALREADY_USED`, and cancel a separate confirmed
ticket with empty `204`. Try malformed JSON and invalid fields to verify error
codes/details render; sign out and confirm `get-session` is `200 null`. Keep real
tokens out of screenshots/logs. Use simulated email and temporary persistence,
not the contributor's existing DB. This remains a manual smoke procedure.

OpenAPI regression tests require JSON schemas for request bodies and every JSON
success/error response, generated request constraints, native auth errors, and the
correct session cookie name for HTTP/HTTPS auth environments.

## Event workspace regression and smoke

`workspace-contracts` verifies optional/generated/legacy slugs, image removal and
invalid schemes, many-to-many assignments, literal substring filters (including
long ASCII, Vietnamese and wildcard characters) and pagination,
Dashboard totals across more than a page without join multiplication, end-time
registration denial, and assignment revocation just before the real D1 check-in
batch. Existing lifecycle tests retain concurrency and audit rollback coverage.
`workspace-ui` mounts Dashboard, assignments, terminal-name confirmation, lost
check-in responses and ticket cancellation; Staff lifecycle tests retain expiry
and late-request ownership. Admin revalidation tests retain dirty/pending form
ownership through temporary session errors.

`event-form` covers validation before preview, the entered cover date, public-detail
preview reuse, draft/publish confirmation, failed saves, duplicate protection,
midnight/noon Vietnam conversion and preserving existing timestamp precision.
`admin-session-refresh` also keeps forms, sidebar and preview visible through
polling, tab visibility changes, BFCache and retryable session failures while
blocking writes; logout, identity/role loss and expiry still discard private state.
`workspace-contracts` verifies published creation is a single insert and rejects
terminal/invalid initial statuses without inserting data.

`workspace-navigation` exercises save/view/reedit with fresh event data,
registration filter reset and Back/Forward controls, and retrying an empty public
catalog through actual components and client navigation.

For a complete local smoke, use temporary D1 persistence and test-only auth vars
with an empty BREVO_API_KEY. Never reset a contributor DB or send live email for
UI evidence. Apply old migrations, seed synthetic events, apply the additive
migration and compare old IDs/slugs/counters before proceeding.

1. Admin creates a draft without entering slug, checks cover fallback, adds two
   Staff independently, removes/re-adds one and publishes. Reload detail and verify
   name, both dates/location, tabs and client navigation. Verify that internal navigation makes no document request.
2. Attendee finds the event by name/location/time filter, registers and saves or
   opens the private link. Claim loads QR locally. Create a separate ticket for
   cancellation; confirm, reload and verify the QR disappears.
3. Staff logs in, chooses the assigned event and scans the opaque token manually.
   Verify success, duplicate, camera-denied recovery, and an unassigned event
   denial. Revoking one Staff must leave the other operational. No screenshot or
   report may include usable ticket URLs, cookies or tokens.
4. Admin checks Dashboard and analytics against authoritative API counts,
   registration filters/reset and successful-load timestamps. Verify mobile menu,
   direct URLs, F5, Back/Forward, Tab/Escape/focus, desktop/768px/390px, and 200% zoom.
5. Inspect loading, empty, 404 and retry states. Controlled integration/DOM tests
   own 401/403/5xx/offline and concurrent-write cases; a smoke result must say which
   were exercised in a real browser. Physical camera, email-client/provider,
   hosted performance and production require separate evidence.

The email renderer can be previewed locally with synthetic data. Browser rendering
checks layout at mobile/desktop widths; it does not prove Outlook/Gmail rendering
or provider delivery. Keep template safety tests (escaping, full UTC+7 schedule,
plain text and unsafe URL rejection) separate from the visual review.

## Cloud Evaluation

### Authorized hosted procedure

1. Run `pnpm check`; record Node/pnpm/Wrangler versions and source commit. Inspect
   deployment/version metadata, bindings, compatibility settings and applied
   migrations using [setup](../development/setup.md#hosted-inspection).
   A release annotation maps the operator's stated source revision; label it as
   such if no binary/source attestation exists. Do not redeploy merely to collect
   evidence when the existing version is the intended application revision.
2. Confirm the named production Worker/D1 and use dedicated test accounts/events.
   Never reset/seed a shared remote database with local fixtures. Prefer an
   existing authorized test Admin; if creating a scoped D1 auth fixture, record
   that bootstrap/account provisioning was bypassed and remove it afterward.
   Keep generated credentials and sessions private. Budget successful registrations
   separately because each can call Brevo. Use a controlled recipient or reserved
   test domain, a very small count, and do not claim inbox delivery without evidence.
3. Exercise Admin draft creation/publication → attendee registration → private
   ticket reload and actual QR decoding → assigned Staff check-in → duplicate
   rejection → refreshed analytics. Record whether the scanner used real camera
   input or manual token input. Hide the QR/claim URL in retained screenshots.
   Verify the used-ticket UI removes QR/download. Check errors and retry with an
   explicitly labelled browser request failure, rather than corrupting shared data.
4. Test anonymous access, Staff-to-Admin denial, unassigned/revoked Staff,
   invalid/missing/wrong-event tickets, malformed input, duplicate registration
   and closed/draft/full events. Expected 4xx responses are successful guard
   checks, not system failures. Record actual status and application error code.
5. Use a separate capacity-one event for a small concurrent last-seat race.
   Launch five distinct registrations together; require one `201`, four
   `409 EVENT_FULL`, one active DB row and counter one. Then concurrently submit
   the accepted ticket five times through assigned Staff: require one `200`, four
   `409 TICKET_ALREADY_USED`, one checked-in row and one success audit row.
   Query only test IDs. Compare aggregate analytics with stored registration/audit
   rows. Repeat only when investigating a failure; a single run is not a proof of
   every interleaving or load level.
6. Retrieve current Workers/D1 limits and inspect available usage before choosing
   a bounded load. The 2026-11-11 reference run used three read workloads, each
   40 requests at concurrency four, plus one excluded warmup. Record raw durations,
   endpoint/payload, start time, client/runtime, version, cache conditions, timeout,
   retries, sample size and percentile definition. Consume complete response bodies.
   Report transport/5xx errors, unexpected statuses and expected business rejections
   separately. Never extrapolate this into a saturation, cold-start or global benchmark.
7. Correlate own requests with header-filtered hosted invocation records. Keep
   client-observed latency, Worker CPU/wall time and D1 SQL timings distinct.
   A tail capture can omit requests and is not a durable trace/metrics archive;
   report its observed scope. Follow the redaction precautions in setup.
8. Save sanitized evidence outside the repo. Remove only exact disposable fixture
   IDs after reconciliation, including their sessions/credentials; verify no test
   rows remain and compare unrelated row counts before/after cleanup. These count
   checks cover cleanup, not every field of existing data. Recheck the deployed
   version to detect changes during the run. Retain SQL scope and cleanup results.

### Evidence and gaps

The [dated hosted results](../architecture/cloud-computing.md#hosted-verification-2026-11-11)
own measurements and conclusions; do not copy their numbers into each smoke
procedure. Local runtime tests, historical CI, current PR CI, hosted observations
and proposed evaluation must remain separately identified. Actual command output
and the run handoff establish completion, not this procedure alone.

Remaining work includes real-phone camera/PNG-download interaction, repeated and
multi-location benchmarks, persisted trace inspection, alert validation, billing
evidence and recovery drills. Historical staging results are separate from the
[manual production lifecycle/load run](../architecture/cloud-computing.md#production-verification-2026-11-11)
and [later CD deployment/smoke evidence](../architecture/cloud-computing.md#production-delivery-2026-11-11);
the latter does not rerun the former workload.

## Planned end-to-end tests

Introduce Playwright with real product flows:

```text
Admin creates event → attendee registers → QR ticket generated
→ staff scans → check-in succeeds → duplicate scan rejected
→ analytics reflects attendance
```

The product UI is available; a committed automated browser suite remains planned. Include negative authorization,
invalid tickets, mobile interactions, and accessibility for implemented workflows.
Keep test data isolated from remote/production resources.

## Evidence and proportional verification

Use the matrix in `AGENTS.md` to choose checks. Full verification is required for
foundation/infrastructure work and major PRs. Expand testing when behavior changes,
not to inflate counts. Preserve real command output, PR reviews, CI runs,
migration history, and measurements as they become available.

Event workspace regressions cover persistent heading/navigation while tab data is
pending, automatic filter/search URL updates with focus retention and Back/Forward,
direct detail navigation after creation and editing, and typed deletion confirmation.
In the deletion dialog, drag-select and copy the title into the confirmation input;
only the exact title enables deletion. Worker
integration verifies soft-delete authorization, discovery/write exclusion,
idempotence, and retained registrations/ticket history.

Staff regressions keep search controls mounted through slow or failed filtering
and Back/Forward. Session checks retain manual QR input and pending scan outcomes
for the same user, block new scans until verified, and discard the old workspace
on logout, identity/role change, malformed sessions or denial. Offline recovery
does not replay writes. Event-detail regressions refresh counts/status after a tab
return, retain the shell on failure, and reject reads older than a completed write.
Assignment removal tests delete the event immediately before the atomic operation
and require 409 with its history retained; active-event repeats remain 204.
