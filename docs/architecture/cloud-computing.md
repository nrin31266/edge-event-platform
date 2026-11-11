# Cloud Computing Alignment

## Course Context

This Cloud Computing course project uses event registration and attendance as a
workload for studying edge/serverless architecture. Its technical contribution
should be explained through compute, managed data, deployment, operations,
security, and measured trade-offs, alongside the application demo.

This document owns course alignment, scoped cloud results, and remaining evaluation.
[Architecture overview](overview.md) describes the actual system boundaries;
[product requirements](../product/requirements.md) describe the planned workflows.
Keep code, configuration, and observed behavior separate. The local quality gate
and the hosted run below are evidence for their respective environments; neither
establishes production readiness or every workflow in the draft requirements.

## Cloud Concepts Applied

| Concept                | Implemented/configured                                                                                               | Observed scope / remaining evaluation                                                                                                                           |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Serverless compute     | Hono and Better Auth run in Workers; React runs in the browser.                                                      | Dated staging and production requests exercised real Worker/D1 routes; no VM was provisioned.                                                                   |
| Edge computing         | Workers serves API requests; Static Assets serves the SPA.                                                           | Client latency was measured from one workstation. No multi-region or edge-placement comparison was run.                                                         |
| Managed SQL            | D1 schema, Drizzle queries, migrations and atomic prepared-SQL batches.                                              | Hosted D1 reported APAC, with NRT serving the reconciliation query; read replication disabled.                                                                  |
| Resource bindings      | Typed `env.DB`, URL vars and server-side secrets in Wrangler.                                                        | Production metadata matched the new database ID and HTTPS URLs; only secret names/types were inspected.                                                         |
| Managed infrastructure | Cloudflare operates compute, storage and TLS; the team manages application releases and access.                      | Recovery drills, alerting and operational service objectives remain unverified.                                                                                 |
| Deployment             | Vite packages frontend/Worker; Wrangler deploys a selected environment.                                              | Historical staging release is recorded below; production conversion is recorded separately.                                                                     |
| Observability          | Logs, query-string redaction, traces and source-map upload enabled in config.                                        | Real-time invocation records with status, outcome, CPU/wall time and version were collected. Persisted traces/dashboard retention and alerts were not verified. |
| CI and delivery        | PR quality gate; main release job after same-SHA verification, with migration/freshness guards and postdeploy smoke. | Main run 42991067017 deployed successfully after merge, including migration guard and smoke. See [delivery evidence](#production-delivery-2026-11-11).          |
| Security               | Better Auth, server role/assignment checks, validation, token hashes and private ticket retrieval.                   | Hosted negative tests exercised anonymous/Staff access, invalid tickets and revoked assignment. This is not a full security audit.                              |

Cloudflare provides the [Workers compute platform](https://developers.cloudflare.com/workers/),
[D1 serverless SQL](https://developers.cloudflare.com/d1/), and
[resource bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/).
Platform capabilities alone do not establish application behavior or performance;
use the dated evidence below and preserve its limitations.

<a id="production-verification-2026-11-11"></a>

## Production demo conversion and verification — 2026-11-11

The official demo is now
[production](https://edge-event-platform-production.nrin31266.workers.dev).
Worker `edge-event-platform-production` was renamed in place, preserving its
secrets. D1 does not expose a rename operation: a new database with the same
production name (`a1dca68b-ccc3-4f9f-88bf-b4612ae45014`) received the original
schema/data in the same account while a temporary maintenance Worker returned
`503 Retry-After`. Import required schema first and parent-before-child data
ordering; failed imports rolled back, and the source remained unchanged.

Before release and again after the disposable workload was cleaned up, comparison
of schema and all ten table datasets (including migration ledger and sequence)
found identical SHA-256 digests/counts and zero foreign-key violations. The five
existing migrations were preserved; no new schema migration was introduced.
The old D1 `be7117ae-c4e1-429b-b302-d90cf4385b6c` was then deleted at the owner's
explicit request. Existing rows were retained, not replaced with demo fixtures.
The former hostname returned `404` without redirect; old ticket paths/tokens
require the new hostname, and users must sign in again for host-bound cookies.

The tested app release is source commit
`f55d50cbcf12eaff353ebce980b814349b072628`, Worker version
`97af852d-2f72-4f8f-aea9-dcd91df6a435`, deployment
`8ef721af-e60a-467e-84cd-f753a1e57015` at 100%. This was a **manual** production
release, with a source annotation rather than a binary/source attestation.
Metadata matched the new D1 ID and production URL vars, compatibility date
`2025-10-08`, `nodejs_compat`, SPA assets and Worker-first `/api/*` routing.
Only secret names/types were inspected. Smoke status/body checks passed for the
API, D1 `SELECT 1`, and frontend, including after deleting the old DB.

### Manual version 97af852d: lifecycle and read workload

- Disposable Admin authenticated via Better Auth; Admin draft creation/publication
  and attendee registration used the hosted API. Staff was created by Admin API.
  The Admin fixture was inserted in D1, so first-admin bootstrap was not tested.
- Hosted UI: Staff login, ticket display/reload, QR decoding to the issued opaque
  token (777 × 777 PNG), manual scanner input (`200`), duplicate input
  (`409 TICKET_ALREADY_USED`), Admin login/analytics (one attendee, one check-in,
  100%) and used-ticket QR removal passed. Camera/inbox delivery were not tested.
- API negatives covered anonymous/Staff authorization, unassigned Staff, disabled
  signup, malformed JSON/email, duplicate registration, missing/invalid ticket
  credentials, malformed/unknown scan tokens and wrong-event scanning.
- Capacity-one race: five distinct concurrent registrations accepted one and
  rejected four with `EVENT_FULL`. Five concurrent scans accepted one and rejected
  four with `TICKET_ALREADY_USED`. D1 counters, active/checked-in rows and success
  audit rows matched one per test event. This is one bounded run, not a general
  concurrency proof. Two accepted registrations used reserved `example.test`
  addresses; no bulk email or inbox claim. Exact fixture IDs/accounts/sessions
  were removed; unrelated counts and original dataset hashes were preserved.

The read workload used Node 24.19.0 `fetch` from one workstation, full JSON bodies,
40 requests per endpoint at concurrency four, one excluded warmup per endpoint,
no retries, 20-second timeout, and nearest-rank percentiles:

| Production workload        | Requests | Concurrency | p50 ms | p95 ms | System errors |
| -------------------------- | -------: | ----------: | -----: | -----: | ------------: |
| D1 health                  |       40 |           4 | 124.36 | 393.23 |          0/40 |
| Test-title event discovery |       40 |           4 | 152.10 | 237.71 |          0/40 |
| Authorized event analytics |       40 |           4 | 233.19 | 497.50 |          0/40 |

All 120 measured responses were `200` (0% system/unexpected errors). Expected 4xx
business rejections above are separate. Client latency includes network; this is
not a saturation, cold-start, geographic, billing or before/after performance
experiment. Header-filtered tail retained 64 records, all `ok`, zero exceptions,
with the tested version. This is a partial invocation sample, not a request census
or persisted trace/alert verification. Account plan/remaining quota remain
unverified; the same published quota caveats as the historical run below apply.

CI/CD is configured as PR verification only → reviewed main → same-SHA quality
gate → serialized production deploy with migration/freshness guards → bounded
smoke and release summary. Two dedicated CI secrets were configured: a token
scoped to this Worker, and account D1 Read for the ledger check. The Worker token
was rotated by the owner after a tool snapshot exposed its first value; the
replacement was stored without retaining the value in evidence. The later [main delivery run](#production-delivery-2026-11-11) verified both
credentials in the actual release path; neither PR CI nor this manual release
alone proves CD executed.
See [release and rollback procedures](../development/setup.md#release-flow).
Pre-cutover Worker versions reference a deleted database and cannot be rolled
back directly; rebuild old code against current production bindings if needed.

The external handoff and `evidence-production-final-2026-11-11/` own raw sanitized
observations, screenshots, methods, hashes, cleanup and deletion confirmation.
Intermediate production tests on the old hostname are separate conversion evidence;
the following older staging results have not been relabelled.

<a id="production-delivery-2026-11-11"></a>

## Verified production delivery — 2026-11-11

PR #7 was reviewed and merged with owner authorization. The push to main commit
`36dfd6158a46fcb6c1ab4cbed8b1df97170f293c` triggered
[Actions run 42991067017](https://github.com/nrin31266/edge-event-platform/actions/runs/42991067017).
Both `verify` and `deploy` succeeded. The gate ran 423 tests and production
build/target/dry-run. In the deploy job, the dedicated D1 Read credential read the
migration ledger with no pending migrations, the freshness guard passed, and the
Worker-scoped credential uploaded the verified commit. No migration was applied.

Cloudflare deployment `00270e01-e173-49a7-a66d-0d6abdc356b2` served version
`6cf72703-8793-4326-a2c5-dfa473fb406c` at 100%. Its tag and annotation identify
the main SHA and Actions run. Production DB/URL bindings and runtime matched the
intended configuration. The workflow's API, D1 and frontend status/body smoke
checks all passed on their first attempt. The rendered job summary was inspected
and included SHA, URL, version and successful deploy/smoke outcomes.

This establishes one actual automatic release using GitHub-held CI credentials.
It does not demonstrate a failure/rollback drill, alerts, or production capacity.
The lifecycle/load measurements above still belong to the earlier manual version;
they were not rerun or relabelled as measurements of this CD version. The external
handoff and `evidence-production-cd-2026-11-11/` retain the run logs, sanitized
Cloudflare metadata, review and postdeploy checks. Later releases have their own
SHA/version records there; this dated record remains the first verified CD run.
The subsequent PR #8 main commit `b7aae2a2a1fd8dd83b43193f99025e663aa44a47`
passed [run 42992602751](https://github.com/nrin31266/edge-event-platform/actions/runs/42992602751),
serving version `392f2881-e7e0-40b9-8403-a3d2de785938` at 100%. Its recorded
scope was verification, guarded deployment, metadata and API/D1/frontend smoke.
A read-only browser event-list check followed the first CD release. Neither CD
release repeated the manual version's write lifecycle or benchmark.

<a id="hosted-verification-2026-11-11"></a>

## Historical staging verification — 2026-11-11

This historical workload was tested on the former
[staging](https://edge-event-platform-staging.nrin31266.workers.dev), not production.
Worker version `0edcd0a8-4fa4-474e-9f4a-0e8bbb122a9f` served 100% of traffic.
Its release annotation is `PR #6 merge f3f79c1` (source commit
`f3f79c173a0c40a0b3f0325b7c14bc9b0be0562a`); this is release metadata, not an
independently reproducible binary-to-source attestation. Wrangler 4.155.0 reported
compatibility date `2025-10-08`, `nodejs_compat`, the intended staging `DB` binding,
and both HTTPS URL vars. All five migrations through `0004_event_soft_delete.sql`
were applied; no migration or deployment was needed for this review.

### Workload and integrity

- Browser: Admin creates a draft, publishes it, attendee registers and opens the
  private ticket; the rendered 777 × 777 PNG decodes to the issued opaque token.
  Reload retrieves the same ticket. Staff submits that token through the manual
  scanner input, succeeds once, then receives `409 TICKET_ALREADY_USED`.
  Used-ticket UI hides QR/download; analytics displays one attendee and 100%
  attendance. Analytics was also checked at 375 px without horizontal overflow.
- API negatives: anonymous access `401`; Staff-to-Admin and unassigned/revoked
  Staff `403`; disabled public signup; invalid origin; malformed JSON; invalid
  email; draft registration; duplicate registration; missing/invalid ticket
  token; malformed/unknown scan token; wrong-event scan; cancellation of a used
  ticket. A browser-aborted analytics GET showed an error, then retry used the
  real hosted API successfully. That network failure was injected at the client.
- Last seat: five concurrent distinct registrations into capacity one produced
  **one `201` and four `409 EVENT_FULL`**. Five concurrent check-ins of the winning
  ticket produced **one `200` and four `409 TICKET_ALREADY_USED`**.
- Direct hosted SQL reconciliation found one active registration, one checked-in
  row and one success audit row for each of the two test events; counters matched.
  These are individual five-request races, not a general concurrency proof.

The temporary Admin was inserted as an isolated D1 fixture with a generated
password, then authenticated through real Better Auth. Staff was created through
the Admin API. This does not test first-admin bootstrap or existing-user credentials.
Only two registrations were accepted, both using reserved `example.test` addresses;
there was no bulk email or inbox-delivery verification. Exact test IDs were removed
after collecting evidence, including their accounts/sessions; unrelated row counts
were unchanged across cleanup. No production resources were accessed.

### Small read workload

Client measurements used Node `fetch`, consumed the complete JSON response, used
four workers with no retries and a 20-second timeout, and excluded one warmup per
endpoint. Each workload ran separately. Percentiles use nearest rank.

| Hosted API workload                        | Measured requests | Concurrency | p50 (ms) | p95 (ms) | Unexpected/system errors |
| ------------------------------------------ | ----------------: | ----------: | -------: | -------: | -----------------------: |
| D1 health (`SELECT 1`)                     |                40 |           4 |   139.65 |   243.70 |                   0 / 40 |
| Public event discovery (test-title search) |                40 |           4 |   223.88 |   263.87 |                   0 / 40 |
| Authorized event analytics                 |                40 |           4 |   644.48 |   718.98 |                   0 / 40 |

All 120 measured responses were `200`: **0% system errors and 0% unexpected
statuses**. Three additional warmups were excluded. Expected business rejections
in the race/negative tests are separate from this read workload. End-to-end client
latency includes the network and differs from Worker CPU/wall time. Physical client
location, network route, cold starts, saturation and geographic variability were
not independently measured. Forty samples per endpoint support only this small
demonstration; do not infer a service-level objective or maximum throughput.

### Operations evidence and limits

Header-filtered `wrangler tail` captured 129 invocation records for this test run,
all with outcome `ok`, no uncaught exceptions, and the tested Worker version.
HTTP 4xx business/authorization responses can still have invocation outcome `ok`.
This capture is not a complete request census or the same cohort as the load
samples. It establishes live invocation observability, not persisted distributed
traces, an alerting system, or a retention guarantee. No application log entries
were present in the captured records. Raw headers were discarded; retained records
omit cookies, authorization, query strings and ticket identifiers.

The run used conservative request counts after retrieving current
[Workers limits](https://developers.cloudflare.com/workers/platform/limits/),
[D1 limits](https://developers.cloudflare.com/d1/platform/limits/) and
[D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/).
Published Free allowances include Workers 100,000 requests/day, 10 ms CPU/request;
D1 5 million rows read/day, 100,000 rows written/day, 500 MB/database and 5 GB total.
The account's billing plan and remaining allowance were not established; do not
claim this deployment fits Free CPU limits or has zero cost. The tiny read/race
workloads are not quota or billing experiments. D1 24-hour usage snapshots are
account activity windows, not isolated per-test resource costs.

Raw samples, sanitized invocation records, migration/binding metadata, SQL
reconciliation and redacted browser screenshots are retained outside Git in
`evidence-2026-11-11/`, beside `CLOUD_VERIFICATION_HANDOFF_VI.md`. That handoff owns
artifact locations, PR/CI links and command outputs. Do not publish active tickets,
raw tail output, credentials or account-member details as report evidence.

## Remaining Cloud Evaluation

The dated run above is complete within its scope. Broader evaluation remains:

- **API latency:** Collect p50/p95 where the sample size and workload make them
  meaningful. Record client location, request count, traffic pattern, payload,
  caching conditions, and deployment/configuration version. Distinguish local
  measurements from deployed results and client-observed latency from compute or
  database timing where observable.
- **Request success/error behavior:** Exercise successful, invalid, and failing
  requests. Record status codes, observed failures, and how callers recover.
- **Deployment evidence:** Preserve the deployed version/commit, target environment,
  configuration, and live smoke-test outcome for each evaluated release.
- **Worker observability:** Correlate real requests and failures with logs and any
  configured traces. Keep secrets and unnecessary personal information out of evidence.
- **D1 query behavior:** Inspect representative reads/writes,
  query plans, data location, errors, and relevant concurrent operations. Record
  the chosen consistency requirements and observed behavior.
- **Scalability discussion:** State the workload assumptions and test conditions.
  Discuss observed bottlenecks and provider constraints without extrapolating a
  small test into a claim of unlimited scale.
- **Cost-model discussion:** Use current provider pricing and measured request,
  compute, storage, and query usage where available. Separate estimates from
  actual billed evidence and explain the workload behind each comparison.

The [testing strategy](../testing/strategy.md#cloud-evaluation) owns the repeatable
hosted procedure and the distinction between local, hosted and future checks.

## Architecture Trade-offs

These are analytical trade-offs and remaining evaluation questions; the small
hosted run does not experimentally prove every operational benefit:

- **Runtime and platform limits:** Check the current
  [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) and
  [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) before designing
  workloads. Discuss runtime/API compatibility and resource constraints using the
  project's actual configuration and relevant evidence.
- **Database data location:** Worker edge execution does not guarantee SQL
  execution at that same edge location. D1 placement and the read/write path must
  be considered separately; consult [D1 data location](https://developers.cloudflare.com/d1/configuration/data-location/).
- **Consistency:** Define the behavior required for registrations and concurrent
  check-ins, then validate the selected database operations and access patterns.
  Do not assume that choosing an edge platform resolves data integrity concerns.
- **Vendor dependency:** Evaluate the convenience of Cloudflare bindings and
  deployment against API/runtime coupling and the work needed to migrate providers.
- **Serverless operational benefits:** Provider-managed infrastructure is intended
  to reduce server provisioning and maintenance work. Assess remaining deployment,
  monitoring, access-control, and data-management responsibilities in this project.

### Workers/D1 versus a traditional VPS (analytical comparison)

No equivalent VPS was deployed or benchmarked. This comparison describes operating
responsibilities, not measured performance or a claim that one option is always cheaper.

| Dimension      | Current Workers/D1 approach                                                                                                | Traditional VPS alternative                                                                                                      |
| -------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Operations     | Provider manages host/runtime/TLS; team still owns access, releases, monitoring and recovery procedures.                   | Team provisions and patches OS, runtime and database, manages TLS, backups and process health (unless separately managed).       |
| Scaling        | Managed request execution within Workers limits; D1 query/write limits and data placement still constrain the workload.    | Size a VM, then scale vertically or add replicas/load balancing; team manages capacity and database contention.                  |
| Deployment     | One app, Wrangler bindings/migrations and the existing main CD flow.                                                       | Build/release to a VM via a chosen service/container process; team supplies rollout and rollback automation.                     |
| Data           | SQLite-compatible managed SQL, D1 batch semantics and location constraints; Worker edge location does not imply local SQL. | Choose self-hosted SQLite or a database server; placement, replication, backup and recovery become explicit operational choices. |
| Cost           | Account subscription plus request/CPU/query/storage meters; index scans/writes affect usage.                               | VM rental plus storage, backups, network and operator time; idle capacity is normally still billed. No VPS quote was obtained.   |
| Vendor lock-in | Hono/React/SQL are reusable; bindings, D1 APIs, runtime and release tooling require migration work.                        | More OS/process control; portability still depends on database, host services and deployment tooling.                            |

### Illustrative monthly cost model (USD, reviewed 2026-11-11)

Sources: current official [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
and [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), subject to change.
Assume **Workers Paid Standard**, one D1 database, one full billing month, and no
other account usage consuming included allowances. This is an estimate, not an
invoice or confirmation of the demo account's plan. Free daily limits above are
not interchangeable with Paid monthly allowances.

| Meter                             | Included on assumed plan |              Overage |
| --------------------------------- | -----------------------: | -------------------: |
| Account subscription              |                        — |     $5/month minimum |
| Billable Worker requests `R`      |         10 million/month |        $0.30/million |
| Worker CPU `C`                    |  30 million CPU ms/month | $0.02/million CPU ms |
| D1 rows read `Qr`                 |         25 billion/month |  $0.001/million rows |
| D1 rows written `Qw`              |         50 million/month |      $1/million rows |
| D1 storage `S` (tables + indexes) |       5 GB-month/account |       $0.75/GB-month |

With `positive(x) = max(x, 0)` and counts in individual requests/CPU ms/rows:

```text
USD/month = 5
  + 0.30 × positive(R - 10,000,000) / 1,000,000
  + 0.02 × positive(C - 30,000,000) / 1,000,000
  + 0.001 × positive(Qr - 25,000,000,000) / 1,000,000
  + 1.00 × positive(Qw - 50,000,000) / 1,000,000
  + 0.75 × positive(S - 5)
```

For a hypothetical month with `R = 15 million`, **assumed** average CPU 7 ms
(`C = 105 million`), `Qr = 30 billion`, `Qw = 60 million`, and steady storage
`S = 6 GB-month`, the listed meters total **$23.75**: $5 subscription + $1.50
requests + $1.50 CPU + $5 reads + $10 writes + $0.75 storage. These assumptions
are unrelated to the 120-request benchmark; its network latency is not CPU time.

`R` means billable requests, not all browser asset requests. Static assets are
normally free; enabling Workers Caching changes request accounting as described
in pricing. D1 counts scanned rows, not just returned rows; index maintenance adds
writes. Validate inputs with Worker usage and D1 `rows_read`/`rows_written` metrics
before making a real budget. The one-DB assumption stays within the included DB
count. The model excludes email, domain, CI, observability charges, taxes and any
other account products/usage; it neither establishes the final bill nor zero cost.

## Academic Evidence to Collect

Use the dated run and handoff for evidence already collected; the list below is
also a checklist for future releases, not a claim that every item was verified.

- An architecture diagram that separates browser/client, Worker compute, and D1 data placement.
- Actual D1 schema and migration history.
- Worker binding configuration and generated types, without secrets.
- Real CI run results linked to commits.
- Deployment records and corresponding live verification results.
- Observability/log screenshots from real runs, with sensitive data removed.
- Real benchmark results with methods, raw observations, and limitations.
- End-to-end demo evidence for implemented workflows, with unverified flows identified.

Collect evidence from actual work. Reports and slides remain outside this repository.
