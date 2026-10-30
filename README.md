# Edge Event Platform

A four-person university project for event registration, QR check-in, and
attendance analytics.

Academic topic: **Development and Deployment of an Edge-Serverless Event
Registration, QR Code Check-in, and Attendance Analytics System using Cloudflare
Workers and D1**. Reports and slides are managed outside this repository.

## Implementation status

| Status          | Scope                                                                                                                              |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| READY           | Themed React frontend, Hono Worker connection check, quality tooling, and verification-only CI for `main` and PRs                  |
| NOT IMPLEMENTED | D1/Drizzle integration, authentication, event management, registration, QR tickets, check-in, analytics, and production deployment |

See [product scope](docs/product/requirements.md) and
[implemented architecture](docs/architecture/overview.md#implemented-foundation).

## Technology stack

| Area          | Technology                                               |
| ------------- | -------------------------------------------------------- |
| Runtime / API | Cloudflare Workers / Hono                                |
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
pnpm check
pnpm dev
```

Open the URL printed by Vite and select “Check Worker”; expect “Worker connected”.
No local environment files, secrets, or Cloudflare login are required. The lead
will coordinate Cloudflare access when a task needs remote resources or deployment.

Start with the [documentation map](docs/README.md), follow the
[development setup](docs/development/setup.md), and use [AGENTS.md](AGENTS.md) when
working with coding agents.

## Useful commands

| Command       | Purpose                                                                         |
| ------------- | ------------------------------------------------------------------------------- |
| `pnpm build`  | Build the frontend and Worker                                                   |
| `pnpm format` | Apply project formatting                                                        |
| `pnpm check`  | Check formatting, lint, types, builds, and Wrangler packaging without deploying |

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
