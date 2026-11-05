# Testing and verification strategy

## Current state

The current foundation provides Biome formatting/lint, strict TypeScript checks, Vite builds for
client and Worker, and Wrangler deployment packaging with `--dry-run`.
The GitHub workflow installs from the frozen lockfile and runs the same `pnpm check`.
It contains no deployment step or Cloudflare production credentials.

Worker/D1 integration tests cover authentication, event visibility and pagination,
registration atomicity, ticket claims, check-in, and cancellation. They run through
`pnpm check` in GitHub Actions. Playwright E2E testing remains planned.

Unit tests cover registration input normalization and confirmation-email safety.
The Node tooling test checks the local D1 reset helper using temporary directories.
There is no automated E2E suite yet. A one-time browser smoke check is runtime
evidence, not an automated regression suite or a production test.
A successful local command does not establish a hosted CI run.

## Verification interface

Use `pnpm check` for the complete local quality gate. Installation, individual
commands, and CI setup are explained in [development setup](../development/setup.md).
Use the task scope in [AGENTS.md](../../AGENTS.md) to choose targeted checks for
small changes. Keep CI non-mutating; formatting fixes belong in development.
A major foundation review also verifies the frozen install, symlinks, ignored
secrets/generated output, and final git diff.

## Local browser smoke procedure

1. Run `pnpm dev` and open its printed URL.
2. Confirm the title is Edge Event Platform and “Foundation ready” renders.
3. Confirm the centered responsive card, blue Badge/Button, rounded corners,
   and loaded Raleway font. Check narrow and desktop widths for overflow.
4. Tab to “Check Worker” and verify a visible focus indicator.
5. Activate “Check Worker”; confirm the live status becomes “Worker connected”.
   The same-origin fetch checks `GET /api/` for `{"name":"Cloudflare"}`.
   Offline/network errors, non-success HTTP responses, or invalid JSON/body values
   must produce “Worker connection failed”, not a false success.
6. Inspect browser console/network for unexpected errors or failed assets.
7. Stop the dev server after verification.

For a terminal connectivity check while the server runs (adjust the printed port):

```bash
curl --fail http://localhost:5173/api/
```

When browser tooling is unavailable, report that limitation explicitly and ask for
manual browser verification. Do not infer rendered styling from a successful build.
Record actual output and limitations in the PR or handoff. Do not fabricate test
counts, screenshots, throughput, or security claims.

## Unit tests

Vitest runs `test/unit/` together with Worker integration tests. Current tests cover
trim-before-validation and email HTML escaping/safe error handling. Extend these
with focused tests as deterministic rules and analytics calculations grow.

## Integration tests

The Cloudflare Vitest plugin applies migrations to isolated local D1 test databases
and exercises the Hono Worker. Tests cover event visibility, registration capacity
under concurrent requests, duplicate active emails, cancellation concurrency,
ticket claims, staff authentication, terminal event guards, and rollback when a
success audit log cannot be written. They also check OpenAPI path parameters and
the registration/ticket response contracts. Run them through `pnpm test:integration`
or the full gate. Avoid assuming a plain Node test proves Workers compatibility.

## Cloud Evaluation (planned)

Extend evaluation as the corresponding cloud features are implemented:

- Worker API behavior and D1 integration, including failure and error responses.
- Latency measurements with the workload, environment, and measurement method recorded.
- Relevant concurrency behavior, including duplicate check-in when that feature exists.
- Deployment verification and observability evidence from authorized hosted runs.

The current local connectivity smoke check does not establish these cloud results.
See [Cloud Computing Alignment](../architecture/cloud-computing.md#planned-cloud-evaluation)
for evaluation scope and evidence requirements.

## Planned end-to-end tests

Introduce Playwright with real product flows:

```text
Admin creates event → attendee registers → QR ticket generated
→ staff scans → check-in succeeds → duplicate scan rejected
→ analytics reflects attendance
```

The backend is available; the corresponding product UI and automated browser flow
remain planned. Include negative authorization,
invalid tickets, mobile interactions, and accessibility for implemented workflows.
Keep test data isolated from remote/production resources.

## Evidence and proportional verification

Use the matrix in `AGENTS.md` to choose checks. Full verification is required for
foundation/infrastructure work and major PRs. Expand testing when behavior changes,
not to inflate counts. Preserve real command output, PR reviews, CI runs,
migration history, and measurements as they become available.
