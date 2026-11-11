# Edge Event Platform

A four-person Cloud Computing course project for event registration, QR tickets,
check-in, and attendance analytics on Cloudflare Workers and D1.

The app includes public event pages, registration and ticket flows, staff check-in,
and an admin workspace for events, assignments, and analytics.
See the [architecture](docs/architecture/overview.md) for implemented behavior and
[requirements](docs/product/requirements.md) for intended scope.

## Stack

React 19, TypeScript, Vite 7, Tailwind CSS v4, shadcn/ui, Hono, Better Auth,
Drizzle ORM, Cloudflare D1, pnpm, Biome, and GitHub Actions.

## Local development

Use **Node 24.19.0** and **pnpm 11.22.0**.
Install Git and [nvm](https://github.com/nvm-sh/nvm#installing-and-updating),
then accept the GitHub collaborator invitation before cloning this private repo.

```bash
git clone https://github.com/nrin31266/edge-event-platform.git
cd edge-event-platform
nvm install "$(cat .node-version)"
nvm use "$(cat .node-version)"
corepack enable pnpm
node --version
pnpm --version
```

Expect `v24.19.0` and `11.22.0`. Corepack selects pnpm from `package.json`;
the first run may need Internet access. If Corepack is unavailable, use
`npm install --global pnpm@11.22.0` instead. See the
[setup guide](docs/development/setup.md#runtime-and-installation) for troubleshooting.
In a new terminal, select Node again with `nvm use "$(cat .node-version)"`.

For a fresh clone:

```bash
pnpm install --frozen-lockfile
cp .dev.vars.example .dev.vars
```

Set local values in `.dev.vars` using the
[environment guide](docs/development/setup.md#environment-and-secrets), then run:

```bash
pnpm check
pnpm db:migrate:local
pnpm db:seed:local
pnpm dev
```

Open the Vite URL at `/events`; internal users sign in at `/login`.
Swagger UI is at `/api/docs`. Local development needs no Cloudflare login.
Seed only when you want the [local demo accounts](docs/development/setup.md#local-demo-accounts).

## Checks and deployment

`pnpm check` runs formatting, lint, types, tests, build, and deployment dry run.
Run it before opening a PR using the [PR template](.github/pull_request_template.md).
See the [release flow](docs/development/setup.md#release-flow) for CI/CD details.

For a real deployment, follow the [deployment guide](docs/development/setup.md#environment-and-secrets).
It covers local → production, CI credentials, controlled migrations and rollback.
PRs verify only; main deploys after its quality gate. Use `pnpm build:production`
before an authorized manual deploy. The official Worker URL uses `edge-event-platform-production`.

## Documentation

- [Setup guide](docs/development/setup.md) — local development, deployment, and team workflow.
- [Documentation map](docs/README.md) — canonical sources for each topic.
- [Cloud Computing alignment](docs/architecture/cloud-computing.md) — course concepts and evidence plan.
- [AGENTS.md](AGENTS.md) — working contract for coding agents.

Versions and commands are defined in [.node-version](.node-version),
[package.json](package.json), and [wrangler.json](wrangler.json).
Reports and slides are maintained outside this repository.
