# Local verification — 08/11/2026

Scope: the approved [workspace plan](2026-11-08-event-workspaces.md), including the later UI corrections. This records local evidence; it is not deployment evidence.

## Automated checks

Final `pnpm check` exited 0 after the last source changes: formatting, lint with warnings treated as errors, application types, 1 tooling test, 82 React tests, 276 Worker/API tests, production build and Wrangler deploy dry-run. Output: `/tmp/edge-event-final-ui-gate.log`. The sandbox cannot open the Workers test listener; the successful run used local execution outside that restriction with `WRANGLER_LOG_PATH` under `/tmp`. No remote deployment occurred.

`pnpm exec tsc -p test/tsconfig.json --noEmit` exited 0. Output: `/tmp/edge-event-final-ui-testtypes.log`. `git diff --check` also passed.

Meaningful regressions cover generated slug retries/exhaustion, Vietnamese normalization and stable rename, image validation/removal, literal search, expired registration, many-to-many assignments/revocation and the atomic check-in condition, dashboard aggregate counts, Staff check-in totals, overnight/cancelled analytics, email escaping/minute formatting, shared role login, dirty navigation, retained refresh data and auth/session ownership.

The build still reports the existing large-client-chunk advisory; a successful local build does not establish hosted performance.

## Browser and visual checks

Playwright used isolated local Workers/D1 at `http://localhost:5174`. Its test event was created through the Admin UI, assigned to two Staff and published. Browser flows exercised:

- Admin creates without a slug; creates a second Staff; adds/removes one assignment while retaining the other; publishes.
- Public search/context, grid/list switching, detail and registration; opens a locally generated QR and saves the receipt link.
- One shared login: Staff reaches its assigned-event workspace; Admin reaches Dashboard. Legacy login redirect, invalid credentials and intended-event destinations were checked.
- Staff selects its event, checks in a new ticket successfully, sees updated counts, and receives a duplicate-scan error. Revocation while the desk is open removes the scanner after server denial; session expiry returns to shared login.
- A separate confirmed ticket was cancelled after confirmation. Keeping it preserves the QR; confirmed cancellation hides it and reloads authoritative server state. Used tickets hide QR.
- Actual client navigation retains the sidebar and makes **zero document requests**. Unsaved form navigation can stay with values preserved or leave after confirmation.
- Delayed Dashboard refresh retains loaded cards and the account DOM, shows no content skeleton, and disables/animates the refresh button. Delayed new-route loading is confined to the body. Injected HTTP 500 shows recovery and succeeds after retry.
- Account menu contains logout and closes with Escape. Mobile navigation closes after selecting a destination. Skip-link keyboard focus and camera-unavailable/manual fallback were checked.

There are **46 local screenshots** in the ignored `.playwright-mcp/` folder, indexed by [the local gallery](../../../.playwright-mcp/review-index.html). Main screens have desktop (1440px) and mobile (390px) images: Public grid/list/detail, login, registration/receipt/ticket, Dashboard, Admin events/create/detail/edit/registrations/assignments/analytics/Staff, and Staff picker/scanner/success. Additional images show duplicate feedback, loading, refresh, error, account menu and email. Ticket QR is masked. Images were inspected; fixes included compact KPI grids, readable mobile event/registration cards, full-width Staff selection/search, aligned event tabs, and unclipped list cover dates.

Main pages were checked for document overflow at 390/1440px; representative pages also at 768px in the earlier pass and at 720px for reflow equivalent to a 1440px desktop at 200%. This is viewport reflow evidence, not a physical browser-zoom test. Email preview at 390/900px has no overflow and uses synthetic data. Screenshot data can differ because images were captured at different stages of registration/check-in.

## Existing local database

The user app at `http://localhost:5173` returned a literal `image_url` string when migration 0003 was missing, causing client DTO validation to reject the event list. Applied `pnpm db:migrate:local`: the additive migration succeeded, retained the two original events and added nullable cover URLs plus Staff assignments. No reset or seed was run against this database. The real 5173 app was reloaded and verified to show two events, the original team hero and the list-view switch.

A separate scratch migration rehearsal preserved five existing event rows/slugs/counters. Existing Staff must be assigned explicitly after this upgrade. Remote databases still need migration 0003 before the new Worker is deployed.

## Limits

No physical camera/lighting calibration, real email send/provider delivery, Outlook/Gmail rendering, hosted load/performance, remote migration, deployment, push or CI run was performed. Camera lifecycle/manual fallback and email renderer/provider contracts have local tests; these do not replace hardware and provider verification. Browser automation remains an executed local smoke review, not a committed reusable Playwright suite.

## Follow-up: header, icon sidebar, filters and Dashboard charts

Fresh `pnpm check` exited 0 after the follow-up source changes: 1 tooling test,
82 React tests in 7 files, 277 Worker/API tests in 32 files, format, lint,
application types, build and Wrangler dry-run. Log: `/tmp/edge-followup-gate.log`.
Test types also exited 0 (`/tmp/edge-followup-testtypes.log`). No deployment.
The new daily-activity regression failed before implementation, then passed with
all 11 workspace contract tests; it checks Vietnam day boundaries, zero-filled
days, cancelled signups, check-in dates and exclusion of future timestamps.

Playwright follow-up observations:

- Public filter controls share exactly the same bottom coordinate at 768, 1024,
  1440 and 1920px. At 768/1024/1440px the reset link also stays on the same row.
  Mobile uses two rows for search/time/submit, with reset below when active.
- Desktop sidebar remains a 48px rail with navigation icons. Hover labels,
  navigation to Events and the account/logout dropdown work while collapsed.
  Header trigger and vertical separator both have center Y = 31.5px.
  Mobile drawer closes after navigation (verified hidden after its animation).
- Dashboard returns 14 daily rows and renders three charts from local D1 data.
  Hover showed the date, series and value; charts accept keyboard focus/arrows.
  The accessible daily table has 14 data rows. At 390px chart widths are 300px
  with explicit heights 176/176/208px. A browser-intercepted zero response
  displayed both empty-state messages; removing the interception restored real
  data. The database was not changed for this check.
- Document overflow checks passed at 390/768/1440px for Public grid/list/detail,
  Dashboard, Admin events/create/detail/edit/registrations/assignments/analytics
  and Staff accounts. These checks concern document overflow, not a full
  accessibility audit. The logged-in `/login` visit redirects to Dashboard;
  unauthenticated login behavior was covered in the earlier smoke and React tests.
- The user's actual app at 5173 still returns HTTP 200 and its original two
  events. The original team hero remains in place.
- Email preview was recaptured at 900px and 390px, inspected and has no horizontal
  overflow. It uses synthetic data and was not sent through an email provider.

New images are named `.playwright-mcp/followup-*.png` and appear first in the
local gallery: public desktop, Dashboard desktop/mobile/empty, collapsed sidebar
and desktop/mobile email. Earlier gallery images remain as historical evidence.

## Email visual revision

The ticket email now uses a dark brand header, flat white content, a separate
ticket-code strip, a single primary action and a quieter privacy/footer section.
The delivery service, claim URL validation, HTML escaping and plain text fallback
are unchanged. The preview is generated directly from `renderTicketEmail`, using
synthetic attendee/event data and a nonfunctional preview token.

Fresh checks: application typecheck, lint and `git diff --check` exited 0;
`vitest run test/unit/email.test.ts` passed all 12 email tests
(`/tmp/edge-email-enterprise-tests.log`). Playwright screenshots at 1000/390/320px
have no document overflow. A 320px stress fixture with long attendee, event,
location and ticket-code strings also has no document overflow. Primary link
height is 52px; on mobile it spans the content width. Desktop/mobile images were
visually inspected and are `.playwright-mcp/email-enterprise-*.png`.
This was a template-only revision; no real email or full project gate was run
again. Browser rendering does not establish Gmail/Outlook compatibility.

### Superseding revision: match the app UI

The user rejected the dark email direction. The current template instead uses
the app's primary `#1447e6`, Stone surfaces/borders, calendar brand mark, rounded
hero/card and Raleway typography. Two licensed font subsets are served under
`public/fonts`; clients that block web fonts use Arial/Helvetica. The font URLs
are derived from the claim URL's origin with no credentials, query or ticket
token. This contract has a red/green regression test. No third-party font host.

Fresh verification: all 13 email tests passed
(`/tmp/edge-email-app-style-final-tests.log`); format, lint, application/test
types, build and `git diff --check` passed. Build output includes both font files
and license. The existing large-JS-chunk advisory remains.
Playwright loaded the preview under the local app origin, confirmed both font
subsets loaded and captured `.playwright-mcp/email-app-style-{1000,390,320}.png`.
All three sizes have no document overflow. Long-content and no-style/font
fallback checks also passed at 320px. Screenshots were visually inspected.
No real email, Gmail/Outlook rendering, deployment or full project gate rerun.

## PR preparation gate

After the final email revision, a fresh `pnpm check` exited 0: formatting, lint,
application types, 1 tooling test, 82 React tests / 7 files, 278 Worker/API tests /
32 files, production build and Wrangler deploy dry-run. Test TypeScript compilation
also exited 0. Logs: `/tmp/edge-pr-check.log`, `/tmp/edge-pr-testtypes.log`.
No remote migration or deployment occurred.

Representative synthetic-data screenshots are committed for remote review:
[Public events](../../testing/screenshots/workspaces/public-events.png),
[Dashboard](../../testing/screenshots/workspaces/dashboard-desktop.png),
[collapsed sidebar](../../testing/screenshots/workspaces/sidebar-collapsed.png),
[email desktop](../../testing/screenshots/workspaces/ticket-email-desktop.png) and
[email mobile](../../testing/screenshots/workspaces/ticket-email-mobile.png).
The ignored local gallery remains the larger historical screenshot set.
