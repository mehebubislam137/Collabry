# COLLABRY

**Professional Networking, Career Development, and Project Collaboration Ecosystem**

> `DISCOVER → CONNECT → COLLABORATE → BUILD → CONTRIBUTE → SHOWCASE → GROW`

## Architecture & Engineering Documentation
- [`/docs/PROJECT_STATE.md`](./docs/PROJECT_STATE.md) — Current phase, environment check, preserved feature inventory, 24-domain status table, open questions, and next steps.
- [`/docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — Modular monolith architecture, module dependency graph, 24-domain ER skeleton, authorization matrix, and threat model outline.
- [`/docs/DECISIONS.md`](./docs/DECISIONS.md) — Architecture Decision Records (ADRs) covering Postgres-backed jobs, runtime preservation, Better Auth, external boundaries, minor protection, and code execution isolation.
- [`/docs/TRACEABILITY.md`](./docs/TRACEABILITY.md) — Blueprint requirements, all 24 domains, and all 17 cross-domain business rules mapped to modules and tests.

## Quick Start (Sandbox / Local)
```bash
npm install
npm run dev          # Express + API v1 + Socket.IO + Vite SPA on http://localhost:3000
npm run lint         # TypeScript strict typecheck (tsc --noEmit)
npm run lint:rules   # Firestore security rules lint
npm test             # Automated domain & Phase 0 security/foundation test suite
npm run build        # Production web bundle
```

## External Integrations (`REQUIRES CONFIGURATION`)
Copy `.env.example` to `.env` and supply real credentials when deploying external services:
- **Neon PostgreSQL + Prisma**: `DATABASE_URL` + `NEON_POSTGRES_*` (`/prisma/schema.prisma`)
- **Better Auth**: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`
- **Cloudflare R2 Private Storage**: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`
- **LiveKit Calling**: `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`
- **GitHub App Webhooks**: `GITHUB_APP_ID`, `GITHUB_WEBHOOK_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`
- **Sentry Monitoring**: `SENTRY_DSN`
