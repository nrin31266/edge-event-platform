# Architecture overview

## Implemented foundation

```text
Browser → React frontend / Vite-built static assets
        → same-origin GET /api/ → Cloudflare Worker / Hono
```

`src/react-app/main.tsx` mounts the minimal project shell. Its shadcn Badge, Card,
and Button exercise the installed design foundation without fake business data.
The “Check Worker” button fetches the existing Hono route in `src/worker/index.ts`,
checks its `{"name":"Cloudflare"}` response, and announces success/failure in a live
status region. This is only a connectivity baseline. API links opened as document
navigations can receive the SPA fallback; use fetch for API requests.

`vite.config.ts` combines React, Tailwind v4, and the Cloudflare plugin. Development
uses Vite with the local Workers runtime; production builds emit `dist/client/`
and `dist/edge_event_platform/`. Wrangler consumes the build-generated config.
`wrangler.json` remains the editable source, with `nodejs_compat`, the existing
compatibility date, observability, source maps, and SPA asset fallback preserved.
Do not edit generated config or declaration files manually.

No storage bindings, database, auth/session layer, domain API contracts, or
business modules exist. The deployment script exists but production setup is not
part of this foundation.

## Frontend foundation

Frontend `@/*` resolves to `src/react-app/*` in TypeScript and Vite, without
`baseUrl`. Keep shadcn components in `src/react-app/components/ui/`; the complete
installed collection and its dependencies are intentional, including Recharts for
the chart primitive. There is no analytics feature yet.

Preset `b1aIuQ2XC`: Luma (`base-luma`), Stone base, Blue theme and charts, Raleway,
inherited heading font, Remix Icon, Large radius, subtle menu accent, and
default-translucent menu color. `index.css` owns the theme tokens;
`components.json` owns shadcn configuration. Reuse these rather than introducing a
second design system or arbitrary per-component colors.

Tailwind source detection is scoped to `src/react-app/` through the stylesheet's
`source(".")` import. Documentation and vendored skills must not generate application
utilities. Update this source scope if actual frontend templates move outside it.

## Planned architecture

```text
Attendee / Staff / Admin
          ↓
React + Vite frontend
          ↓
Cloudflare Worker + Hono
          ↓
Cloudflare D1 through Drizzle
```

The intended style is a **modular monolith deployed on Cloudflare Workers**:
one deployment boundary, straightforward team integration, and domain separation
without distributed-system overhead. It is a direction, not a claim that domain
boundaries already exist in code.

Future modules may cover auth, events, registrations, tickets, check-in, and
analytics. Introduce directories only when implementing real functionality.
D1/Drizzle integration comes next after lead review. Zod, TanStack Query, Better
Auth, qrcode/a browser QR scanner, and analytics built with the installed Recharts
remain planned choices to validate when their features are implemented. Better Auth compatibility,
validation, QR integrity, server-side authorization, and atomic duplicate check-in
need explicit design and verification before product implementation.

## Decisions and evidence

See [ADR 0001](decisions/0001-foundation-stack.md) for accepted choices and
[testing strategy](../testing/strategy.md) for verification. Keep ADRs focused on
real decisions. Preserve actual PR, CI, test, migration, and measurement evidence
as it becomes available; do not infer performance from the platform choice.
