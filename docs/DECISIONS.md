# COLLABRY — Architecture & Engineering Decisions Log (ADR)

Every major architectural, security, stack, and operational decision is logged here with rationale, alternatives considered, and known risks.

---

## ADR-001: Modular Monolith with Transactional Outbox
- **Decision**: Build COLLABRY as a single deployable modular monolith organized into 24 domain modules plus Security, Storage, and Audit cross-cutting modules, using a `DomainEventOutbox` table for critical cross-module transitions (e.g., `ApplicationConfirmed -> ProjectMember` creation).
- **Reason**: Preserves strong ACID consistency across tightly coupled workflows (recruitment capacity allocation, offer confirmation, membership revocation, ownership transfer) without distributed-transaction complexity.
- **Alternatives Considered**: Microservices with Kafka/NATS (rejected: excessive operational overhead and split-brain consistency risk for an early-stage multi-domain platform); ad-hoc direct service calls without outbox (rejected: risks lost notifications or partial state on crash).
- **Risks**: Module boundary erosion if developers query across module tables directly. Mitigated by strict module-service contracts and architectural review per phase.

---

## ADR-002: Postgres-Backed Job Queue & Scheduler (Deferring Redis + BullMQ)
- **Decision**: Use a PostgreSQL-backed `ScheduledJob` table + `DomainEventOutbox` poller (`server/jobs/jobScheduler.ts`) with idempotency keys and `FOR UPDATE SKIP LOCKED` claim semantics for delayed and scheduled tasks (72-hour offer expiry, reminders, notification retries, disappearing message cleanup, invitation expiry).
- **Reason**: Scheduled and delayed work is needed early (Phase 1–2), and reusing Neon PostgreSQL guarantees transactional atomicity between business writes and scheduled job creation with zero extra infrastructure to provision or monitor.
- **Alternatives Considered**: Redis + BullMQ (deferred until measured job throughput or sub-second queue latency proves Postgres polling insufficient); external cron webhooks (rejected: weak idempotency and drift risk).
- **Risks**: High-frequency polling can create DB load at scale. Mitigated by indexed `(status, runAt)` scans, exponential backoff, and a clean `JobScheduler` interface that allows swapping to BullMQ later without changing domain code.

---

## ADR-003: Preserving Live Port 3000 Web/Express Runtime Alongside Target Monorepo Shells
- **Decision**: Preserve 100% of the existing working Express + Vite 8 + React 19 + Socket.IO + Firebase Firestore application serving Port 3000 (`server.ts`, `src/`), while creating clean Phase 0 monorepo target shells in `apps/api/` (NestJS 24-domain registry) and `apps/mobile/` (Expo React Native typed client shell) and keeping the full 24-domain Neon PostgreSQL schema in `prisma/schema.prisma`.
- **Reason**: Section 3 strictly forbids breaking or replacing working functionality without explicit approval, and this AI Studio preview sandbox serves the live app via Port 3000 (`tsx server.ts`) without local PostgreSQL or Expo emulator runtimes. Keeping the live app intact while hardening its Phase 0 backend foundation and scaffolding the target NestJS/Expo shells delivers real, testable code today and a zero-rewrite deployment path externally.
- **Alternatives Considered**: Destructively rewriting the repo into Turborepo + Next.js + NestJS immediately (rejected: would break the live Port 3000 preview and violate Section 3).
- **Risks**: Dual runtime drift if future phases update only Express or only NestJS. Mitigated by keeping pure domain logic (`src/domain/*`) and server boundaries (`server/*`) framework-agnostic so both Express and NestJS invoke the exact same services.

---

## ADR-004: Better Auth Compatibility with NestJS, Next.js, and Expo
- **Decision**: Target Better Auth (`better-auth`) as the canonical authentication library for the Neon PostgreSQL + NestJS + Next.js + Expo deployment, rather than writing a custom authentication system; retain provisioned Firebase Auth in the current preview environment until Neon PostgreSQL + `BETTER_AUTH_SECRET` are configured.
- **Compatibility Verification & Gap Note**:
  - **Next.js**: First-class support via `toNextJsHandler` route handlers and `better-auth/react` client hooks.
  - **NestJS (Express/Fastify)**: Compatible by mounting `toNodeHandler(auth)` at `/api/auth/*splat` **before** NestJS global body parsing (gap: NestJS's default `express.json()` consumes the raw stream if applied to `/api/auth/*`; smallest fix is disabling NestJS `bodyParser: false` and applying JSON parsing only on non-auth routes, or mounting a raw-body bypass for `/api/auth/*`).
  - **Expo (React Native)**: Supported via `@better-auth/expo` plugin + `expo-secure-store` for encrypted session token storage (gap: OAuth deep-link callback scheme must be configured in `app.json` + Better Auth `trustedOrigins`).
- **Alternatives Considered**: Hand-rolled JWT/session auth (rejected per Section 6: high security risk and unnecessary maintenance).
- **Risks**: Requires live PostgreSQL (`DATABASE_URL`) and `BETTER_AUTH_SECRET` before integration tests can run; marked `REQUIRES CONFIGURATION`.

---

## ADR-005: Honest Integration Boundaries for External Services (R2, LiveKit, Sentry, GitHub)
- **Decision**: Implement typed server-side integration boundaries with real input/signature validation (`server/integrations/r2Storage.ts`, `server/integrations/livekit.ts`, `server/integrations/sentry.ts`, `server/modules/apiRouter.ts`) that activate when environment variables are present and explicitly report `REQUIRES_CONFIGURATION` otherwise. Never replace missing external services with silent fake success responses.
- **Note on Cloudflare R2**: User previously noted *"for now dont use r2"* during preview iteration, while the Master Engineering Instruction specifies R2 for private storage. Resolution: R2 is **not** activated in preview and requires no live credentials now, while its clean interface + magic-byte file-signature validator exists as a `REQUIRES CONFIGURATION` boundary ready for activation when desired.
- **Alternatives Considered**: Silent mock uploads/calls returning fake URLs (rejected per Section 5).
- **Risks**: Features relying on external credentials remain gated until configured; exact configuration steps are tracked in `PROJECT_STATE.md`.

---

## ADR-006: Under-18 / Minor Protection Age Policy Draft (`REQUIRES LEGAL REVIEW`)
- **Decision**: Define an explicit baseline age policy before Phase 1 ships (marked `REQUIRES LEGAL REVIEW`):
  - **Minimum Age**: 13 years globally, with verifiable parental/guardian consent flow flagged for users under 16 (GDPR) or under 18 where mandated by India's DPDP Act 2023.
  - **Discovery & Search**: Minor accounts (`isMinor = true`) excluded from unauthenticated public indexing and recruiter bulk-search filters.
  - **Messaging & Recruiter Contact**: Minor accounts default to `CONNECTIONS_ONLY` messaging; unsolicited recruiter DMs and external unverified off-platform redirect links are blocked; recruitment interactions require verified organization or academic affiliation.
  - **Data Minimization**: No behavioral ad targeting; simplified consent records in `ConsentRecord`.
- **Alternatives Considered**: Deferring age policy until post-launch (rejected per Section 9: students are a core audience).
- **Risks**: Statutory age thresholds vary by jurisdiction. Must undergo formal legal counsel review before public launch; COLLABRY does not claim legal compliance prior to review.

---

## ADR-007: Untrusted Code Execution Isolation Policy
- **Decision**: Untrusted user code (Domain 19 Skill Assessments, Domain 21 Collaborative Coding execution) must NEVER execute on the main COLLABRY application server (`server.ts` / NestJS). Execution will remain disabled until a dedicated isolated sandbox service (e.g., Firecracker/gVisor container runner with CPU, memory, network-off, and wall-clock limits) is provisioned.
- **Reason**: Executing untrusted code in-process or on the primary host exposes database credentials, session secrets, and tenant data.
- **Risks**: Code assessment and coding workspace screens will operate in editor/review/snapshot mode until an isolated runner is configured.

---

## ADR-008: Neutral-by-Default UI/UX Design Governance System
- **Decision**: Adopt a unified neutral-by-default semantic token architecture (`src/styles/tokens.css`, `src/index.css`) and complete shared primitive library (`src/components/ui/*`) across all 10 web views, superseding earlier warm-cream/editorial and teal/amber styling.
  - **Palette**: Neutral light (`#FAFAFA`/`#FFFFFF`) and dark (`hsl(240 10% 3.9%)` background, `hsl(240 3.7% 15.9%)` surface/border, `hsl(0 0% 98%)` foreground, `hsl(240 5% 65%)` muted-foreground) with one restrained brand accent (`--primary`), zero decorative gradients, zero neon accents, and zero frosted-blur bars.
  - **Typography & Shape**: Single `Inter` sans-serif typeface (plus `JetBrains Mono` strictly for code/IDs/dates), 6-step size scale (`12–24px`), 4px spacing grid, 2 primary radius categories (`6px` controls, `10px` containers), `1px` hairline borders, and shadows restricted strictly to floating overlays.
  - **Safety & Accessibility**: Pre-paint `<script>` in `index.html` to eliminate theme flash (`light`/`dark`/`system` defaulting to OS preference), visible form labels with inline error feedback via `Field`, `ConfirmDialog` for destructive actions (blocking accounts, rejecting applications, signing out), live `navigator.onLine` offline banner, and explicit sample-data / unconfigured-integration notices.
- **Reason**: Eliminates split-brain styling across views (7 legacy teal/amber views vs 3 editorial views) and aligns 100% of COLLABRY to the binding Advanced UI/UX Engineering & Design Governance Specification.
- **Alternatives Considered**: Incremental per-view restyling (rejected: leaves visual inconsistency across routes and violates system-first governance).
- **Risks**: Future screens must strictly import from `src/components/ui` and avoid raw hex classes; guarded by documentation in `docs/DESIGN_SYSTEM.md` and `docs/COMPONENT_GUIDELINES.md`.

---

## ADR-009: No Subscriptions, Billing, or Paid Service Methods Right Now
- **Decision**: Do not implement any in-app subscription tiers, payment/billing methods (Stripe, checkout, paywalls), or require any additional paid third-party subscriptions right now. Keep COLLABRY running entirely on the existing Port 3000 Express + Vite + Socket.IO + provisioned Firebase stack with all product features unlocked without payment gates.
- **Reason**: Explicit user direction (*"right now dont use any other subscription methode"* and *"for now i dont add any other things"*).
- **Alternatives Considered**: Introducing Stripe billing, freemium gates, or paid third-party service subscriptions (rejected until explicitly requested by the user).
- **Risks**: None for current development; monetization or paid integrations can be added later as a clean separate module if requested.


