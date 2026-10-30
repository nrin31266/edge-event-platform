# Cloud Computing Alignment

## Course Context

This Cloud Computing course project uses event registration and attendance as a
workload for studying edge/serverless architecture. Its technical contribution
should be explained through compute, managed data, deployment, operations,
security, and measured trade-offs, alongside the application demo.

This document owns course alignment and the cloud evaluation plan.
[Architecture overview](overview.md) describes the actual system boundaries;
[product requirements](../product/requirements.md) describe the planned workflows.
The current foundation is verified locally. D1 and cloud deployment are not configured.

## Cloud Concepts Applied

| Concept                     | CURRENT foundation                                                                                                                       | PLANNED implementation/evaluation                                                                                                          |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Serverless Computing        | A Hono handler builds and runs in the local Workers runtime.                                                                             | Deploy on Cloudflare Workers and evaluate request behavior within its managed runtime.                                                     |
| Edge Computing              | Workers is the target platform; local smoke tests do not demonstrate remote edge execution.                                              | Document deployed execution placement and measure requests from relevant client locations.                                                 |
| Managed Serverless Database | No D1 database, schema, migrations, or Drizzle integration exists.                                                                       | Use D1 for managed serverless SQL; evaluate query behavior and data location.                                                              |
| Cloud Resource Bindings     | Wrangler configuration and generated environment types exist; no application resource bindings are declared.                             | Connect the Worker to D1 through a typed binding and verify the configuration and access path.                                             |
| Managed Infrastructure      | Local emulation and build tooling exist; the team has not provisioned servers or cloud resources.                                        | Evaluate provider-managed compute/database operations and the team's remaining responsibilities for access, releases, and data recovery.   |
| Cloud-native Deployment     | Vite builds client/Worker artifacts; Wrangler dry runs check packaging without deployment.                                               | Perform an authorized Cloudflare deployment and verify its live behavior and release configuration.                                        |
| Observability               | Worker observability and source maps are enabled in configuration; local logs and Local Explorer support inspection.                     | Collect hosted request/error logs; configure and evaluate tracing where needed. Hosted observability has not been validated yet.           |
| CI/CD                       | GitHub Actions installs from the frozen lockfile and runs verification; it has no deployment job.                                        | Retain CI evidence and design an authorized delivery/release workflow when deployment is in scope.                                         |
| Cloud Security and Secrets  | Secret files are ignored, no local secrets are required, and server-side security rules are documented. Authentication is unimplemented. | Verify input validation, authorization, least-privilege cloud access, and safe Worker secret handling as features and resources are added. |

Cloudflare provides the [Workers compute platform](https://developers.cloudflare.com/workers/),
[D1 serverless SQL](https://developers.cloudflare.com/d1/), and
[resource bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/).
These platform capabilities are not evidence that the planned integration or its
performance has already been demonstrated by this project.

## Planned Cloud Evaluation

All evaluations below are future work; no benchmark results are claimed.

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
- **D1 query behavior:** Once integrated, inspect representative reads/writes,
  query plans, data location, errors, and relevant concurrent operations. Record
  the chosen consistency requirements and observed behavior.
- **Scalability discussion:** State the workload assumptions and test conditions.
  Discuss observed bottlenecks and provider constraints without extrapolating a
  small test into a claim of unlimited scale.
- **Cost-model discussion:** Use current provider pricing and measured request,
  compute, storage, and query usage where available. Separate estimates from
  actual billed evidence and explain the workload behind each comparison.

The [testing strategy](../testing/strategy.md#cloud-evaluation-planned) describes
how cloud checks fit alongside planned integration and end-to-end tests.

## Architecture Trade-offs

These are design and future evaluation questions, not experimentally proven findings:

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

- An architecture diagram that separates browser/client, Worker compute, and D1 data placement.
- Actual D1 schema and migration history when implemented.
- Worker binding configuration and generated types, without secrets.
- Real CI run results linked to commits.
- Deployment records and corresponding live verification results.
- Observability/log screenshots from real runs, with sensitive data removed.
- Real benchmark results with methods, raw observations, and limitations.
- End-to-end demo evidence for workflows once they are implemented.

Collect evidence from actual work. Reports and slides remain outside this repository.
