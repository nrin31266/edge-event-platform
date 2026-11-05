# Edge Event Platform

A four-person Cloud Computing course project for studying edge/serverless
architecture through event registration, QR check-in, and attendance analytics.

Academic topic: **Development and Deployment of an Edge-Serverless Event
Registration, QR Code Check-in, and Attendance Analytics System using Cloudflare
Workers and D1**. Reports and slides are managed outside this repository.

## Implementation status

| Status         | Scope                                                                                                                                                                                          |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| IMPLEMENTED    | Worker APIs, D1/Drizzle schema and migrations, staff/admin auth, events, registration/cancellation, opaque ticket claims, check-in audit logs, analytics queries, Swagger, and verification CI |
| UI FOUNDATION  | Themed React shell and Worker connection check; registration, ticket/QR, scanner, admin, and dashboard screens remain planned                                                                  |
| NEEDS EVIDENCE | Hosted deployment verification, observability results, and cloud performance/cost evaluation                                                                                                   |

See [product scope](docs/product/requirements.md) and
[implemented architecture](docs/architecture/overview.md#implemented-foundation).

## Cloud Computing Focus

The project is intended to demonstrate and evaluate serverless computing with
Cloudflare Workers, D1, and resource bindings. Local Worker/D1 tests, deployment dry
runs, observability configuration, and verification CI are implemented. Hosted
deployment evidence, cloud latency, cost-model, and architecture trade-off analysis
remain separate evaluation work.
See [Cloud Computing Alignment](docs/architecture/cloud-computing.md) for the course
concepts and evidence plan.

## Technology stack

| Area          | Technology                                               |
| ------------- | -------------------------------------------------------- |
| Runtime / API | Cloudflare Workers / Hono                                |
| Data / auth   | Cloudflare D1, Drizzle ORM, Better Auth, Zod             |
| Frontend      | React 19, TypeScript, Vite 7                             |
| UI            | Tailwind CSS v4 and local shadcn/ui components           |
| Tooling       | pnpm, Biome, TypeScript strict, GitHub Actions, Wrangler |

## Repository layout

```text
src/react-app/   Frontend, including local components/ui/ primitives
src/worker/      Hono Worker
docs/            Canonical project documentation
.github/         CI workflow and PR template
.agents/skills/  Shared coding-agent skills
```

## Getting Started as a Contributor

Use Git, **Node 24.19.0** ([.node-version](.node-version)), and **pnpm 11.22.0**
([package.json](package.json)). Accept the project lead's GitHub invitation before
cloning this private repository.

```bash
git clone https://github.com/nrin31266/edge-event-platform.git
cd edge-event-platform
pnpm install --frozen-lockfile
cp .dev.vars.example .dev.vars
pnpm check
pnpm db:migrate:local
pnpm db:seed:local
pnpm dev
```

Open the URL printed by Vite and select “Check Worker”; expect “Worker connected”.
Follow [local environment setup](docs/development/setup.md#environment-and-secrets)
for safe local values. `/api/docs` serves Swagger UI. Cloudflare login is not
required for local verification; the lead coordinates authorized remote operations.
See [local demo accounts](docs/development/setup.md#local-demo-accounts) for admin/staff
credentials, sign-in, Swagger authorization and seed/reset behavior.

Start with the [documentation map](docs/README.md), follow the
[development setup](docs/development/setup.md), and use [AGENTS.md](AGENTS.md) when
working with coding agents.

## Useful commands

| Command       | Purpose                                                                                |
| ------------- | -------------------------------------------------------------------------------------- |
| `pnpm build`  | Build the frontend and Worker                                                          |
| `pnpm format` | Apply project formatting                                                               |
| `pnpm check`  | Check formatting, lint, types, tests, builds, and Wrangler packaging without deploying |

The full command reference is in [development setup](docs/development/setup.md#commands-and-quality-gate).

## Contributing

Create a focused branch from `main`, run `pnpm check`, and open a PR using the
[PR template](.github/pull_request_template.md). Include actual verification results
and update the relevant canonical docs when behavior or configuration changes.
See the [team workflow](docs/development/setup.md#team-workflow) for details.

## Find the right guide

- [Development setup](docs/development/setup.md): local environment, commands, and team workflow.
- [Documentation map](docs/README.md): where each kind of project information belongs.
- [Agent instructions](AGENTS.md): the working contract for coding agents.

Dependency versions, commands, and CI behavior are defined by their configuration
files, linked from the documentation map.
