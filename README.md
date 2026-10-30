# Edge Event Platform

A four-person university project for event registration, QR check-in, and
attendance analytics, built with Cloudflare Workers, Hono, React, and Vite.

Academic topic: **Development and Deployment of an Edge-Serverless Event
Registration, QR Code Check-in, and Attendance Analytics System using Cloudflare
Workers and D1**. Reports and slides are managed outside this repository.

## Current stage

Repository foundation: a themed frontend, a working Worker connection check,
quality tooling, and a verification-only CI workflow for pushes to `main` and PRs.
The application features are still planned; see [product scope](docs/product/requirements.md)
and [implemented architecture](docs/architecture/overview.md#implemented-foundation).

## Get started

Use the Node version in [.node-version](.node-version) and pnpm version in
[package.json](package.json). No Cloudflare credentials are needed locally.

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Open the URL printed by Vite. “Check Worker” verifies the frontend-to-Worker
connection. Before submitting a major change, run:

```bash
pnpm check
```

## Find the right guide

- [Development setup](docs/development/setup.md): local environment, commands, and team workflow.
- [Documentation map](docs/README.md): where each kind of project information belongs.
- [Agent instructions](AGENTS.md): the working contract for coding agents.

Code lives in `src/react-app/` and `src/worker/`; local UI primitives live in
`src/react-app/components/ui/`. Dependency versions, commands, and CI behavior
are defined by their configuration files, linked from the documentation map.
