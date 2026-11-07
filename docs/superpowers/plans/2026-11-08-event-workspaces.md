# Event workspaces implementation plan

> Execute task by task in this session. The user approved the canvas and PROPOSAL.md and explicitly requested implementation on 08/11/2026.

**Goal:** Complete the approved Public, Admin and Staff experience with matching server contracts.

**Architecture:** Extend the existing Hono routes, shared Zod inputs and additive D1 schema. Reuse React feature clients, React Router client navigation, shadcn components and existing authentication lifecycle.

**Tech stack:** Workers / Hono / D1 / Drizzle / React / Vite / Tailwind / shadcn / pnpm; React Router 7.18.5 added to preserve the shell, block dirty navigation and restore scroll.

**Spec:** [Approved proposal](../../../designs/edge-event-workspace/project/PROPOSAL.md).

## Global constraints

- Preserve existing URLs, private ticket tokens, atomic writes and same-Admin draft retention.
- Staff assignments are many-to-many; enforce on the server including the check-in write.
- Optional HTTPS image URL only; no R2, proxy fetching, payment or realtime.
- No remote migration, deployment, push, data reset or external messages.

## Review focus

- Revoked assignment while scanner is open: reject before ticket lookup and at write; test revocation and unchanged ticket.
- Duplicate assignment: adding twice keeps both other Staff and returns idempotent success.
- Expired published event: registration conditional write rejects without changing counters.
- Search punctuation: `%`, `_` and backslash are literal; invalid filters fail explicitly.
- Lost check-in response: show unknown result, never automatically replay the POST.

## 1. Event contracts and discovery

Files: shared event schema; Worker events/admin/registrations routes; Drizzle schema/migration; Public/Admin event clients; form-model/form; event cards/detail/list; ticket API/page; relevant integration/unit tests.

- [x] Add failing integration assertions for create without slug, Vietnamese normalization, stable slug after rename, image URL validation/removal and expired registration.
- [x] Run targeted Vitest and confirm failures represent missing behavior.
- [x] Implement optional slug with bounded unique-conflict retry; nullable HTTPS image; server search/time filters and expired-event conditional write.
- [x] Update clients/form, Public discovery/detail/registration/receipt/ticket presentation and cancellation confirmation with authoritative refresh.
- [x] Run affected event, registration, ticket and form tests.

## 2. Assignments and Staff workspace

Files: `event_staff` schema/migration; new `routes/staff.ts`, `routes/assignments.ts`; checkin route; StaffPage/StaffScanner/feedback; Admin event assignment panel; App routing; fixtures/tests.

Interfaces: Admin GET/POST `/api/admin/events/:id/staff`, DELETE `/:staffId`; Staff GET `/api/staff/events`, GET `/:id`; existing POST `/api/check-in` retains `{eventId,rawToken}`.

- [x] Add failing tests for many Staff per event, many events per Staff, idempotence, remove-one, unauthorized/nonstaff IDs, published-only reads and revocation.
- [x] Implement unique pair plus reverse index; server authorization and atomic assignment condition in check-in UPDATE.
- [x] Build event picker, contextual scanner, Staff navigation, session recovery and truthful unknown-result feedback.
- [x] Update existing Staff fixtures to grant explicit assignments; keep unassigned cases negative.
- [x] Run Staff/check-in integration and React lifecycle tests.

## 3. Admin operations

Files: new dashboard route/page, Admin event workspace/navigation/list/registrations, analytics freshness, dashboard shell and clients, OpenAPI schemas/routes.

Interface: Admin-only GET `/api/admin/dashboard` returns server-wide counts, status breakdown, bounded next/draft lists and generatedAt; no per-event fanout.

- [x] Test empty and multi-event totals without join multiplication; filters across pages.
- [x] Implement aggregation, real Dashboard and contextual event navigation including assignments.
- [x] Add registration search/status/reset, refresh and fresh-data timestamps; preserve auth guards.
- [x] Document every added endpoint and parameter in OpenAPI; update canonical requirements/architecture/database owners.

## 4. Verification

- [x] Run affected integration, React and test type checks; fix regressions at their owning code.
- [x] Run `pnpm check` (format, lint, types, tooling, React, integration, build, Wrangler dry-run).
- [x] Exercise local Admin create/assign/publish, attendee register/claim/cancel, Staff select/scan/duplicate; inspect desktop/mobile, keyboard and error recovery where available.
- [x] Report actual checks and remaining hardware/environment limits; no claim of deployment or real-camera verification without evidence.

## Accepted follow-up

- Redesign ticket email HTML/plain text and verify with synthetic local preview.
- One `/login` form for Admin/Staff; route by verified role and retain safe internal next destinations. Keep `/admin/login` as a compatibility redirect; Staff has no separate form. Preserve auth ownership/expiry checks.

## Accepted UI refinements

- Retain the team’s original “Gặp gỡ ý tưởng. Kết nối trải nghiệm.” hero.
- Public grid/list modes preserve URL context; event detail shows each fact once.
- Public navigation exposes one login entry; verified role chooses the workspace.
- Account menu at the sidebar footer owns logout; regional skeletons and refresh indicators preserve shell geometry.
- Apply additive migration 0003 to existing local D1 to fix missing image_url; retain existing rows. No remote migration or reset.

## Verification evidence

See [actual local verification](2026-11-08-workspace-verification.md) for commands, browser coverage, migration status and remaining environment limits.
