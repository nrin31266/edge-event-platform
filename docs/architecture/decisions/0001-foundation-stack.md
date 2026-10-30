# ADR 0001: Foundation stack

Status: accepted foundation decisions; database/domain work remains planned.

## Context

A four-person academic team needs an understandable application with reproducible
local development and verification. The existing Cloudflare template and shadcn
baseline already build and run; rebuilding them would add risk without benefit.

## Decision

Preserve Cloudflare Workers, Hono, React 19, TypeScript strict, Vite 7, Tailwind v4,
the complete local shadcn Luma preset, and pnpm 11.22.0. Use Biome as the single
formatter/linter and a verification-only GitHub Actions workflow.

Evolve toward a modular monolith with one deployment boundary. D1 and Drizzle are
the chosen database direction for the next phase; neither is configured here.
Authentication/library compatibility requires later validation.

## Consequences

The team can share UI primitives and develop features without another scaffold
migration. Workers compatibility and current official docs constrain dependencies.
Local dry runs verify packaging, not remote resources or production behavior.
No monorepo framework, business placeholders, or production resources are added.
