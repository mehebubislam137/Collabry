# COLLABRY — Requirements Traceability Matrix

Status Legend: `NOT STARTED` | `IN PROGRESS` | `IMPLEMENTED` | `TESTING` | `VERIFIED` | `BLOCKED` | `REQUIRES CONFIGURATION` | `DEFERRED WITH REASON`

---

## 1. Phase 0 Engineering Foundation Traceability

| Req ID | Requirement | Artifact / Module | Verification / Test | Status |
|---|---|---|---|---|
| **P0-01** | Environment check & repo inventory | `/docs/PROJECT_STATE.md` | Real CLI probes recorded in `PROJECT_STATE.md` | `VERIFIED` |
| **P0-02** | Modular monolith architecture & 24-domain ER skeleton | `/docs/ARCHITECTURE.md`, `/prisma/schema.prisma`, `/apps/api/` | Schema review + TypeScript compile | `IMPLEMENTED` |
| **P0-03** | Web, Mobile & Backend shells | `/src/`, `/server.ts`, `/apps/api/`, `/apps/mobile/` | Web builds (`npm run build`); Mobile & NestJS need external runtime | `REQUIRES CONFIGURATION` (Mobile/NestJS) / `VERIFIED` (Web/Express) |
| **P0-04** | Prisma + Neon PostgreSQL schema & migrations | `/prisma/schema.prisma`, `.env.example` | No local Postgres/Neon creds in sandbox | `REQUIRES CONFIGURATION` |
| **P0-05** | Environment validation & config contract | `/server/config.ts`, `.env.example` | `tests/phase0.foundation.test.ts` | `VERIFIED` |
| **P0-06** | Structured secret-redacting logging | `/server/logger.ts` | `tests/phase0.foundation.test.ts` | `VERIFIED` |
| **P0-07** | Security baseline (headers, CORS, rate limit, body limit, error envelope) | `/server/middleware/security.ts`, `/server/modules/apiRouter.ts`, `/server.ts` | `tests/phase0.foundation.test.ts` | `VERIFIED` |
| **P0-08** | OpenAPI 3.1 contract endpoint | `/server/openapi.ts` (`GET /api/v1/openapi.json`) | `tests/phase0.foundation.test.ts` | `VERIFIED` |
| **P0-09** | Sentry, Cloudflare R2, LiveKit integration boundaries | `/server/integrations/sentry.ts`, `r2Storage.ts`, `livekit.ts` | Unit tests for signature validation & honest config status | `REQUIRES CONFIGURATION` (credentials) / `VERIFIED` (boundaries) |
| **P0-10** | Job mechanism decision & Postgres outbox/scheduler boundary | `/docs/DECISIONS.md#adr-002`, `/server/jobs/jobScheduler.ts`, `prisma/schema.prisma` | `tests/phase0.foundation.test.ts` (idempotency + 72h expiry) | `VERIFIED` (contract/logic) / `REQUIRES CONFIGURATION` (Neon DB) |
| **P0-11** | CI workflow & automated test runner | `/.github/workflows/ci.yml`, `package.json` (`npm test`, `npm run lint`, `npm run build`) | Local `npm test`, `npm run lint`, `npm run build` executed | `VERIFIED` |
| **P0-12** | Under-18 age policy baseline (`REQUIRES LEGAL REVIEW`) | `/docs/DECISIONS.md#adr-006`, `/docs/ARCHITECTURE.md` | Policy documented; legal counsel sign-off required before Ph 1 ship | `REQUIRES CONFIGURATION` |

---

## 2. 24 Functional Domains Traceability Skeleton

| # | Domain | Target Phase | Prisma Models | Existing Web/Domain Code | Status |
|---|---|---|---|---|---|
| **D1** | Identity & Authentication | Phase 1 | `User`, `ConsentRecord` | `src/views/LoginView.tsx`, `src/lib/firebase.ts`, `CollabryContext.tsx` | `IN PROGRESS` (Firebase active; Better Auth `REQUIRES CONFIGURATION`) |
| **D2** | Profiles & Skills | Phase 1 | `Profile`, `SkillCatalogue`, `UserSkill` | `src/views/NetworkView.tsx`, `src/views/HomeView.tsx` | `IN PROGRESS` (UI/state exists; Ph 1 API/DB pending) |
| **D3** | Connections, Follows & Blocks | Phase 1 | `Connection`, `Follow`, `Block` | `src/domain/collabryRules.ts`, `src/views/NetworkView.tsx` | `IN PROGRESS` (Domain rules tested; Ph 1 API/DB pending) |
| **D4** | Feed & Professional Content | Phase 2 | `Post`, `PostComment`, `PostReaction` | `src/views/FeedView.tsx`, `src/components/CreatePostModal.tsx`, `src/lib/firestoreSync.ts` | `IN PROGRESS` (Feed + Collab Info exists; Ph 2 API/redesign pending) |
| **D5** | Recruitment, Applications & Invitations | Phase 2 | `RecruitmentCampaign`, `RecruitmentApplication`, `DirectInvitation` | `src/domain/collabryRules.ts`, `src/views/ProjectsRecruitmentView.tsx` | `IN PROGRESS` (Rules verified; Ph 2 API/DB pending) |
| **D6** | Projects & Memberships | Phase 2 | `Project`, `ProjectMember` | `src/views/ProjectsRecruitmentView.tsx`, `src/views/HomeView.tsx` | `IN PROGRESS` (Rules verified; Ph 2 API/DB pending) |
| **D7** | Workspaces, Boards & Tasks | Phase 3A | `Workspace`, `Task`, `TaskDependency` | `src/domain/collabryRules.ts`, `src/views/WorkspaceView.tsx` | `IN PROGRESS` (Cycle guard verified; Ph 3A API/DB pending) |
| **D8** | Evidence-Based Contributions | Phase 3A | `ContributionRecord` | `src/domain/collabryRules.ts`, `src/views/WorkspaceView.tsx` | `IN PROGRESS` (Evidence + dispute rules verified) |
| **D9** | Personal & Project Messaging | Phase 3B | `Conversation`, `PersonalMessage`, `ProjectGroup`, `GroupMessage` | `server/realtime/socketServer.ts`, `src/views/CommunicationView.tsx` | `IN PROGRESS` (Socket.IO gateway live; DB persist Ph 3B) |
| **D10** | Audio & Video Calling (LiveKit) | Phase 3C | `CallSession` | `server/integrations/livekit.ts`, `server/modules/apiRouter.ts` | `REQUIRES CONFIGURATION` |
| **D11** | Communities | Phase 4 | `Community` | `src/views/EcosystemView.tsx` | `IN PROGRESS` (Ph 4 schema/API pending) |
| **D12** | Opportunities (Jobs/Internships) | Phase 4 | `Opportunity` | `src/views/EcosystemView.tsx` | `IN PROGRESS` (External flag modeled; Ph 4 pending) |
| **D13** | Organizations | Phase 4 | `Organization` | `src/views/EcosystemView.tsx` | `IN PROGRESS` (Ph 4 pending) |
| **D14** | Verification | Phase 4 | `VerificationApplication`, `MediaAsset` | `src/views/GovernanceView.tsx`, `src/lib/firestoreSync.ts` | `IN PROGRESS` (Ph 4 pending) |
| **D15** | Admin & Governance | Phase 5 | `AuditLog` | `src/views/GovernanceView.tsx` | `IN PROGRESS` (Ph 5 pending) |
| **D16** | Notifications | Phase 4 | `Notification`, `ScheduledJob` | `src/views/GovernanceView.tsx`, `src/App.tsx` | `IN PROGRESS` (Ph 4 pending) |
| **D17** | Privacy & Compliance | Phase 5 | `ConsentRecord`, `AuditLog` | `src/views/GovernanceView.tsx` (JSON export) | `IN PROGRESS` (Age policy `REQUIRES LEGAL REVIEW`) |
| **D18** | Portfolios | Phase 6 | `Portfolio` | `src/views/CareerView.tsx`, `src/domain/collabryRules.ts` | `IN PROGRESS` (Visibility rule verified; Ph 6 pending) |
| **D19** | Skill Assessments | Phase 6 | `SkillAssessment` | `src/views/CareerView.tsx` | `IN PROGRESS` (Execution disabled without sandbox) |
| **D20** | Recruitment Interviews | Phase 6 | `Interview` | `src/views/ProjectsRecruitmentView.tsx` | `IN PROGRESS` (Ph 6 pending) |
| **D21** | Collaborative Coding (Monaco + Yjs) | Phase 7 | `CodingSession` | `src/views/WorkspaceView.tsx`, `server/realtime/socketServer.ts` | `IN PROGRESS` (Yjs/Monaco upgrade in Ph 7) |
| **D22** | GitHub Repository Integration | Phase 7 | `Project.repoUrl` + webhook guard | `server/modules/apiRouter.ts` (HMAC + replay guard) | `REQUIRES CONFIGURATION` |
| **D23** | Marketplace Opportunities | Phase 8 | Reuses `RecruitmentCampaign` (`isMarketplaceListing`) | `src/views/ProjectsRecruitmentView.tsx` | `IN PROGRESS` (Engine reused; Ph 8 pending) |
| **D24** | Security, Storage & Audit Operations | Phase 0 / 1 / 5 | `AuditLog`, `MediaAsset`, `DomainEventOutbox`, `ScheduledJob` | `server/middleware/security.ts`, `server/logger.ts`, `firestore.rules` | `VERIFIED` (Ph 0 baseline) / `IN PROGRESS` (Ph 1 & 5) |

---

## 3. Mandatory Cross-Domain Business Rules (Rules 1–17)

| Rule # | Business Rule Summary | Enforcing Module | Automated Test Coverage | Status |
|---|---|---|---|---|
| **Rule 1** | Single identity across all individual domains | `User` (`prisma/schema.prisma`), `CollabryContext.tsx` | `tests/phase0.foundation.test.ts` | `VERIFIED` (domain model) |
| **Rule 2** | Connections & follows separate; independent of project membership | `src/domain/collabryRules.ts` | `collabryRules.test.ts` | `VERIFIED` (unit) |
| **Rule 3** | Applications, invitations, and connections are three distinct concepts | `src/domain/collabryRules.ts` | `collabryRules.test.ts` (Rule #3) | `VERIFIED` (unit) |
| **Rule 4** | Acceptance != membership until applicant confirms; 72h expiry releases capacity | `src/domain/collabryRules.ts`, `server/jobs/jobScheduler.ts` | `collabryRules.test.ts` + `phase0.foundation.test.ts` | `VERIFIED` (unit) |
| **Rule 5** | One active application per user per recruitment; rejection requires feedback | `src/domain/collabryRules.ts` + `prisma/schema.prisma` | `collabryRules.test.ts` + `phase0.foundation.test.ts` | `VERIFIED` (unit) |
| **Rule 6** | Active `ProjectMember` alone controls private project/workspace/group/code access | `canAccessWorkspace` (`collabryRules.ts`) | `collabryRules.test.ts` | `VERIFIED` (unit) |
| **Rule 7** | Personal & project messaging use separate authorization | `canSendPersonalMessage` vs `canAccessWorkspace` | `collabryRules.test.ts` | `VERIFIED` (unit) |
| **Rule 8** | Community membership never grants project access | `canAccessWorkspace` (`collabryRules.ts`) | `tests/phase0.foundation.test.ts` | `VERIFIED` (unit) |
| **Rule 9** | Blocking cascades to connections/follows/requests/DMs; never bypasses project authZ | `applyBlockCascade` (`collabryRules.ts`) | `collabryRules.test.ts` | `VERIFIED` (unit) |
| **Rule 10** | Portfolios respect visibility & ownership of referenced resources | `filterPortfolioEntries` (`collabryRules.ts`) | `collabryRules.test.ts` | `VERIFIED` (unit) |
| **Rule 11** | Evidence-based contributions; no single-score reduction; disputable | `createEvidenceContribution` (`collabryRules.ts`) | `collabryRules.test.ts` | `VERIFIED` (unit) |
| **Rule 12** | Organization permissions scoped strictly to that organization | `prisma/schema.prisma` (`Organization`) | Planned Phase 4 integration test | `NOT STARTED` (API) |
| **Rule 13** | Classifications separated from platform roles; recruiter != admin | `hasAdminAccess` (`collabryRules.ts`), `firestore.rules` | `collabryRules.test.ts` | `VERIFIED` (unit) |
| **Rule 14** | Verification documents private to authorized reviewers | `firestore.rules`, `server/integrations/r2Storage.ts` | `npm run lint:rules` + Phase 4 integration test | `IN PROGRESS` |
| **Rule 15** | External opportunities clearly separated from internal Collabry applications | `Opportunity.isExternal` (`prisma/schema.prisma`, `collabryTypes.ts`) | Planned Phase 4 test | `IMPLEMENTED` (schema) |
| **Rule 16** | Board column and task semantic status never contradict | `TaskStatus` enum = Kanban column key (`WorkspaceView.tsx`) | `tests/phase0.foundation.test.ts` | `VERIFIED` (unit) |
| **Rule 17** | Project never auto-deleted when owner leaves; explicit transfer + audit record | `Project.ownerId` (`onDelete: Restrict`) + `AuditLog` | `tests/phase0.foundation.test.ts` | `VERIFIED` (schema/domain) |
