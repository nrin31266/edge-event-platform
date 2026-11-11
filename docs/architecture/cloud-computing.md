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
| Serverless compute     | Hono and Better Auth run in Workers; React runs in the browser.                                                      | Hosted staging requests exercised real Worker/D1 routes; no VM was provisioned by the team.                                                                     |
| Edge computing         | Workers serves API requests; Static Assets serves the SPA.                                                           | Client latency was measured from one workstation. No multi-region or edge-placement comparison was run.                                                         |
| Managed SQL            | D1 schema, Drizzle queries, migrations and atomic prepared-SQL batches.                                              | Hosted D1 reported APAC, with NRT serving the reconciliation query; read replication disabled.                                                                  |
| Resource bindings      | Typed `env.DB`, URL vars and server-side secrets in Wrangler.                                                        | Deployed version metadata matched the staging database ID and HTTPS URLs; only secret names/types were inspected.                                               |
| Managed infrastructure | Cloudflare operates compute, storage and TLS; the team manages application releases and access.                      | Recovery drills, alerting and operational service objectives remain unverified.                                                                                 |
| Deployment             | Vite packages frontend/Worker; Wrangler deploys a selected environment.                                              | Historical staging release is recorded below; production conversion is recorded separately.                                                                     |
| Observability          | Logs, query-string redaction, traces and source-map upload enabled in config.                                        | Real-time invocation records with status, outcome, CPU/wall time and version were collected. Persisted traces/dashboard retention and alerts were not verified. |
| CI and delivery        | PR quality gate; main release job after same-SHA verification, with migration/freshness guards and postdeploy smoke. | CD is prepared in this PR; actual postmerge execution remains to be verified. See [setup](../development/setup.md#release-flow).                                |
| Security               | Better Auth, server role/assignment checks, validation, token hashes and private ticket retrieval.                   | Hosted negative tests exercised anonymous/Staff access, invalid tickets and revoked assignment. This is not a full security audit.                              |

Cloudflare provides the [Workers compute platform](https://developers.cloudflare.com/workers/),
[D1 serverless SQL](https://developers.cloudflare.com/d1/), and
[resource bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/).
Platform capabilities alone do not establish application behavior or performance;
use the dated evidence below and preserve its limitations.

<a id="hosted-verification-2026-11-11"></a>

## Hosted verification — 2026-11-11

The workload was tested on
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
- **Traditional server comparison:** Compare with a virtual private server (VPS)
  architecture under explicit workload assumptions: capacity management, patching,
  long-lived process support, database placement, latency, cost, and team effort.
  Label an analytical comparison as such if no equivalent VPS experiment is run.

## Academic Evidence to Collect

Use the dated run and handoff for evidence already collected; the list below is
also a checklist for future releases, not a claim that every item was verified.

- An architecture diagram that separates browser/client, Worker compute, and D1 data placement.
- Actual D1 schema and migration history when implemented.
- Worker binding configuration and generated types, without secrets.
- Real CI run results linked to commits.
- Deployment records and corresponding live verification results.
- Observability/log screenshots from real runs, with sensitive data removed.
- Real benchmark results with methods, raw observations, and limitations.
- End-to-end demo evidence for workflows once they are implemented.

Collect evidence from actual work. Reports and slides remain outside this repository.
