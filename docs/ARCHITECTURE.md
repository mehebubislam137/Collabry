# COLLABRY — System Architecture, ER Skeleton, Authorization & Threat Model

**Phase**: Phase 0 — Engineering Foundation  
**Architecture Style**: Modular Monolith (single deployable backend, 24 independent domain modules + Security, Storage, and Audit cross-cutting modules)

---

## 1. System Architecture Overview

COLLABRY operates as a single deployable backend serving web and mobile clients over REST (`/api/v1/*`) and Socket.IO (`/socket.io`).

- **Persistence**: Primary relational schema authored in `/prisma/schema.prisma` for Neon PostgreSQL (UUID keys, foreign keys, unique/check constraints, indexes, UTC `Timestamptz`, controlled JSONB). In the current AI Studio preview sandbox (where Neon credentials are not configured), Firebase Firestore + Auth provides live client persistence while the Postgres/Prisma layer stays honestly marked `REQUIRES CONFIGURATION`.
- **Realtime**: Socket.IO gateway mounted on the same HTTP server (`server/realtime/socketServer.ts`). Socket.IO is never the source of truth: state is persisted first, then emitted with idempotent client message IDs and reconnect history recovery. A shared adapter (Postgres/Redis) is planned before scaling beyond one backend instance.
- **Background & Delayed Jobs**: Postgres-backed `ScheduledJob` + `DomainEventOutbox` tables (`server/jobs/jobScheduler.ts`), polled with idempotent claim semantics (`FOR UPDATE SKIP LOCKED` in Postgres). Handles 72-hour offer expiry, reminders, notification retries, invitation expiry, and disappearing message cleanup. Redis + BullMQ is explicitly deferred until measured throughput justifies extra infrastructure (see `DECISIONS.md#adr-002`).
- **External Integrations (Honest Boundaries)**: Cloudflare R2 private storage (`server/integrations/r2Storage.ts`), LiveKit audio/video (`server/integrations/livekit.ts`), Sentry telemetry (`server/integrations/sentry.ts`), GitHub App webhooks (`server/modules/apiRouter.ts`). All expose strict TypeScript interfaces and return explicit `REQUIRES_CONFIGURATION` responses when environment credentials are absent.

---

## 2. Module Dependency Diagram

```text
+-----------------------------------------------------------------------------+
|                             CLIENT SURFACES                                 |
|   Web SPA (React 19 / Vite 8 / Tailwind v4)     Mobile Shell (apps/mobile)  |
+------------------------------+---------------------------+------------------+
                               | HTTPS REST (/api/v1)      | WSS (/socket.io)
                               v                           v
+-----------------------------------------------------------------------------+
|                    API EDGE & SECURITY BASELINE LAYER                       |
|  Security Headers · CORS Allowlist · Rate Limit · 256kb Body Limit          |
|  Structured Redacting Logger · Consistent Error Envelope · OpenAPI 3.1      |
+--------------------------------------+--------------------------------------+
                                       v
+-----------------------------------------------------------------------------+
|                      MODULAR MONOLITH APPLICATION CORE                      |
|                                                                             |
|  [Cross-Cutting Modules]                                                    |
|   Security (RBAC + Resource AuthZ + MFA) · Storage (R2 Boundary) · Audit    |
|   Jobs & Outbox (DomainEventOutbox + ScheduledJob — Postgres-backed)        |
|                                                                             |
|  [Phase 1: Identity & Social Core]                                          |
|   D1 Identity/Auth  --->  D2 Profiles/Skills  --->  D3 Connections/Blocks   |
|                                                                             |
|  [Phase 2: Content, Recruitment & Projects]                                 |
|   D4 Feed/Posts  <--- (visibility + block checks from D3)                   |
|   D5 Recruitment/Offers  ===(Transactional Outbox)===>  D6 Projects/Members |
|                                                                             |
|  [Phase 3A/3B/3C: Collaboration & Realtime]                                 |
|   D7 Workspace/Kanban  --->  D8 Evidence Contributions                      |
|   D9 Personal & Project Messaging  (separate authZ: D3 vs D6)               |
|   D10 Audio/Video Calling  --->  LiveKit Boundary                           |
|                                                                             |
|  [Phase 4–8: Ecosystem, Trust, Career & Code]                               |
|   D11 Communities · D12 Opportunities · D13 Orgs · D14 Verification         |
|   D15 Admin/Gov · D16 Notifications · D17 Privacy/Compliance                |
|   D18 Portfolios · D19 Skill Assessments · D20 Interviews                   |
|   D21 Collab Code (Yjs/Monaco) · D22 GitHub Sync · D23 Marketplace (reuses D5)|
|   D24 Security Operations & Audit                                           |
+--------------------------------------+--------------------------------------+
                                       v
+-----------------------------------------------------------------------------+
|                              DATA & BOUNDARIES                              |
|  Neon PostgreSQL (Prisma — REQUIRES CONFIG) | Firebase Firestore (Active)   |
|  Cloudflare R2 (REQUIRES CONFIG) | LiveKit (REQUIRES CONFIG) | Sentry       |
+-----------------------------------------------------------------------------+
```

**Module Isolation Rules**:
1. Modules never query another module's private tables directly; cross-module reads/writes go through typed module service interfaces or transactional domain events (`DomainEventOutbox`).
2. Multi-record transitions (connection acceptance, offer confirmation -> active membership, capacity lock, ownership transfer) execute inside a single ACID database transaction.
3. No entity duplication: Project invitations use Domain 5's `DirectInvitation`; Marketplace applications reuse Domain 5's `RecruitmentCampaign`/`RecruitmentApplication` engine.

---

## 3. Domain-Level ER Skeleton (All 24 Domains)

All 24 domains are represented in `/prisma/schema.prisma` (39 models, 26 enums) to prevent cross-domain key or naming collisions early:

| Domain | Core Tables / Models | Key Cross-Domain Relationships |
|---|---|---|
| **D1. Identity & Auth** | `User`, `ConsentRecord` | Canonical `User.id` (UUID) referenced across all 24 domains |
| **D2. Profiles & Skills** | `Profile`, `SkillCatalogue`, `UserSkill` | 1:1 `User -> Profile`; M:N `User <-> SkillCatalogue` via `UserSkill` |
| **D3. Connections, Follows & Blocks** | `Connection`, `Follow`, `Block` | Independent tables; `Block` triggers cascade on `Connection` & `Follow` |
| **D4. Feed & Content** | `Post`, `PostComment`, `PostReaction` | References `User` & optional `Project`; filtered by `Block` + visibility |
| **D5. Recruitment & Invitations** | `RecruitmentCampaign`, `RecruitmentApplication`, `DirectInvitation` | 1 active app per `(campaignId, applicantId)`; offer confirm emits outbox event |
| **D6. Projects & Memberships** | `Project`, `ProjectMember` | Sole source of truth for private project/workspace/group/code access |
| **D7. Workspaces & Tasks** | `Workspace`, `Task`, `TaskDependency` | `Task` status synced with column; DAG cycle guard on `TaskDependency` |
| **D8. Evidence Contributions** | `ContributionRecord` | Links `Project`, `User`, optional `Task`; includes dispute status & reason |
| **D9. Messaging** | `Conversation`, `PersonalMessage`, `ProjectGroup`, `GroupMessage` | Strictly separated personal vs project authorization boundaries |
| **D10. Audio/Video Calling** | `CallSession` | Scoped to personal conversation or project group; LiveKit token boundary |
| **D11. Communities** | `Community` (+ membership/posts in Ph 4) | Community membership never grants `ProjectMember` access |
| **D12. Opportunities** | `Opportunity` | `isExternal` flag separates external links from internal Collabry applications |
| **D13. Organizations** | `Organization` | Org-scoped roles isolated from platform roles and unrelated orgs |
| **D14. Verification** | `VerificationApplication` | Private evidence refs (`MediaAsset`) accessible only to authorized reviewers |
| **D15. Admin & Governance** | `AuditLog` | Immutable audit trail for admin actions, ownership transfers, verifications |
| **D16. Notifications** | `Notification` | Driven by `DomainEventOutbox` & retryable via `ScheduledJob` |
| **D17. Privacy & Compliance** | `ConsentRecord`, `AuditLog` | Export/deletion tracking, DPDP Act & GDPR consent versioning |
| **D18. Portfolios** | `Portfolio` | Dynamically respects visibility & ownership of referenced projects/proof |
| **D19. Skill Assessments** | `SkillAssessment` | Untrusted code execution prohibited on main app server |
| **D20. Interviews** | `Interview` | Links `RecruitmentApplication` -> scheduled audio/video `CallSession` |
| **D21. Collaborative Coding** | `CodingSession` | Gated strictly by active `ProjectMember`; Monaco + Yjs in Phase 7 |
| **D22. GitHub Integration** | `Project.repoUrl` + webhook delivery store | HMAC-SHA256 verification + delivery replay guard; supplements D8 only |
| **D23. Marketplace** | `RecruitmentCampaign.isMarketplaceListing` | Reuses D5 application/offer/capacity engine (zero entity duplication) |
| **D24. Security, Storage & Jobs** | `MediaAsset`, `DomainEventOutbox`, `ScheduledJob`, `AuditLog` | File-signature quarantine metadata, transactional outbox, delayed jobs |

---

## 4. Authorization Model Outline

Every mutation and private read enforces **server-side** authorization combining four independent layers:
1. **Authentication**: Verified session token (Firebase Auth in active preview; Better Auth in target Neon/NestJS deployment). Never trust client-supplied user IDs without token verification.
2. **Platform RBAC**: `USER`, `MODERATOR`, `SUPPORT_ADMIN`, `VERIFICATION_REVIEWER`, `ADMIN`, `SUPER_ADMIN`. Admin tiers require MFA. Self-elevation is rejected at schema and service layers.
3. **Classification Separation (Rule #13)**: `STUDENT`, `GRADUATE`, `PROFESSIONAL`, `RECRUITER`, `MENTOR`, etc. are strictly profile metadata — being a `RECRUITER` confers zero platform admin rights.
4. **Resource-Level Policy Checks**:
   - **Projects / Workspaces / Project Groups / Code Rooms (Rule #6)**: Active `ProjectMember` record required (`status === 'ACTIVE'`). Revoking membership immediately revokes access.
   - **Personal Messaging (Rule #7 & #9)**: Respects `MessagingPrivacy` (`EVERYONE`, `CONNECTIONS_ONLY`, `MESSAGE_REQUESTS`, `NOBODY`) and bidirectional `Block` checks.
   - **Organizations (Rule #12)**: Permissions checked against `(organizationId, userId)` scope only.
   - **Verification Evidence (Rule #14)**: Accessible only to applicant + `VERIFICATION_REVIEWER` / `ADMIN` / `SUPER_ADMIN` via short-lived signed URLs.
   - **Under-18 / Minors Policy (`REQUIRES LEGAL REVIEW`)**: Minimum age 13 (or 16/18 where required by GDPR/India DPDP parental consent rules); under-18 accounts default to restricted discovery, connections-only messaging, and blocked unsolicited recruiter DMs.

---

## 5. Threat Model Outline (STRIDE)

| Threat Category | Primary Attack Surface | Mitigations (Implemented / Planned) | Status |
|---|---|---|---|
| **Spoofing** | Auth sessions, GitHub webhooks | HMAC-SHA256 timing-safe webhook verification + delivery replay cache; MFA for admins; Better Auth / Firebase token verification | Baseline verified (`apiRouter.ts`); Admin MFA planned Ph 1 |
| **Tampering** | API payloads, file uploads, state transitions | Zod request validation, 256kb JSON limit, magic-byte file signature validation (`r2Storage.ts`), DB transactions + DAG cycle guards | Baseline verified in Phase 0 tests |
| **Repudiation** | Ownership transfer, admin overrides, contribution disputes | Shared immutable `AuditLog` + `ContributionRecord` dispute tracking | Schema & domain logic ready; DB persistence Ph 1–3A |
| **Information Disclosure** | Logs, error stack traces, private projects, verification docs | Secret-redacting JSON logger (`logger.ts`), uniform non-leaking error envelope, private R2 signed URLs, IDOR/BOLA tests | Logger & error envelope verified Ph 0; IDOR suite Ph 1–2 |
| **Denial of Service** | Public `/api/v1/*` endpoints, oversized payloads | Per-IP sliding-window rate limiter, `256kb` JSON cap, bounded replay caches, DB connection pooling (Neon) | Rate limit & body limit verified Ph 0 |
| **Elevation of Privilege** | Role tampering, recruiter->admin escalation, untrusted code execution | Classification/role split enforced in domain rules & Firestore rules; untrusted code execution strictly banned on main app server | Rule tests verified; isolated runner required before Ph 6/7 |

**Remaining Risks (Honest Disclosure)**:
- Rate limiter is currently single-instance in-memory; multi-instance deployment requires a shared store (Postgres/Redis).
- Live Neon PostgreSQL migrations, Better Auth session cookies/MFA, R2 malware scanning, and LiveKit JWT signing are `REQUIRES CONFIGURATION` until credentials are provisioned.
- Untrusted user code execution is NOT enabled on the main server and will remain disabled until an isolated sandbox runner is provisioned.

---

## 6. Phase 0 Multi-Perspective Review & Remediations Applied

Before closing Phase 0, the foundation was reviewed across all 7 required perspectives:

1. **Senior Engineer**: Identified that `server.ts` had a generous `1mb` JSON limit, lacked request correlation IDs, had no structured secret-redacting logger, and exposed no OpenAPI contract. **Fixed in Phase 0**: Reduced JSON limit to `256kb`, added `X-Request-Id`, structured JSON logger with sensitive-field redaction, consistent error envelope, and `/api/v1/openapi.json`.
2. **Principal Architect**: Identified missing `ScheduledJob` and `MediaAsset` models in `prisma/schema.prisma` and missing monorepo shells (`apps/api`, `apps/mobile`). **Fixed in Phase 0**: Added both models to Prisma schema, built Postgres-backed `JobScheduler` + `OutboxProcessor` contract, and scaffolded typed `apps/api` and `apps/mobile` shells without disturbing the live Port 3000 app.
3. **Product Manager**: Verified all 24 domains and 17 cross-domain business rules remain traceable and no earlier working web features were removed.
4. **UI/UX Designer**: Confirmed the redesigned editorial design system (`src/styles/tokens.css`, `src/components/ui/*`, responsive desktop/tablet/mobile App Shell, and Home view) remains intact and passes light/dark/responsive verification.
5. **Security Engineer**: Caught missing rate limiting, missing CORS allowlist middleware on `/api/v1/*`, missing `Permissions-Policy` header, and missing file-signature upload validation boundary. **Fixed in Phase 0**: Added sliding-window rate limiter, explicit CORS allowlist middleware, hardened security headers, and magic-byte upload validator (`r2Storage.ts`) with automated tests.
6. **QA Engineer**: Discovered `node --test` failed with `ERR_MODULE_NOT_FOUND` without `tsx` and there was no `"test"` script in `package.json` or CI workflow. **Fixed in Phase 0**: Added `"test": "tsx --test src/domain/collabryRules.test.ts tests/phase0.foundation.test.ts"`, added `.github/workflows/ci.yml`, and ran all tests cleanly.
7. **End User**: Verified the live app on Port 3000 continues to load cleanly, preserves Login/Home/Feed/Projects/Workspace flows, and never displays raw backend errors.
