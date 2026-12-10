# COLLABRY — Master Engineering Specification (Deliverables A–I)

## Environment Reality & Architectural Boundary (Section 30)
- **Live Runtime (AI Studio Container)**: Node.js + TypeScript + Express Modular Monolith (`server.ts` + `/server/modules/*`) + Socket.IO real-time gateway + React 19 + Vite + Tailwind CSS v4 on Port 3000.
- **Live Persistence & Auth**: Because Cloud SQL Developer Edition reached the per-project quota limit (`DEVELOPER_EDITION_QUOTA_PER_PROJECT_EXHAUSTED`, max 2 instances/project), live persistence and authentication are provisioned on **Firebase Firestore Enterprise** + **Firebase Authentication (Google Sign-In)** with Eight-Pillars `firestore.rules`.
- **Target Production Stack Preserved**: The complete PostgreSQL + Prisma schema (`/prisma/schema.prisma`), NestJS modular monolith boundaries, REST `/api/v1` contracts, LiveKit token boundary, GitHub App HMAC webhook verifier, and Expo mobile architecture are preserved intact with explicit configuration status (`REQUIRES CONFIGURATION` where external credentials are absent). External object storage (Cloudflare R2) is disabled for now.

---

## Deliverable A — Consolidated Requirements Specification & Traceability Matrix
Central User Journey: **DISCOVER → CONNECT → COLLABORATE → BUILD → CONTRIBUTE → SHOWCASE → GROW**.

| # | Domain | Core Entities | Live Module / API Boundary | Status |
|---|--------|---------------|----------------------------|--------|
| 1 | Authentication & User Management | User, Session, MFA, UserClassification, PlatformRole | Firebase Auth + `/api/v1/auth`, `/api/v1/users` | VERIFIED (Firebase Auth); Better Auth REQUIRES CONFIGURATION |
| 2 | Professional Profiles | Profile, Education, Experience, SkillCatalogue, UserSkill | `/api/v1/profiles`, `ProfileView` | IMPLEMENTED |
| 3 | Professional Networking | Connection, Follow, Block | `/api/v1/connections`, `/api/v1/followers`, `/api/v1/blocks` | IMPLEMENTED |
| 4 | Social Feed | Post, Comment, Reaction, Bookmark, Report | `/api/v1/posts`, `FeedView` | IMPLEMENTED |
| 5 | Project Recruitment | RecruitmentCampaign, Position, Application, Confirmation, Invitation | `/api/v1/recruitments`, `/api/v1/applications`, `/api/v1/invitations` | IMPLEMENTED |
| 6 | Projects & Collaboration | Project, ProjectMember, Team, OwnershipTransfer | `/api/v1/projects`, `ProjectsView` | IMPLEMENTED |
| 7 | Project Workspace | Workspace, Board, Column, Task, Subtask, Dependency, Milestone | `/api/v1/workspaces`, `/api/v1/tasks` + Socket.IO | IMPLEMENTED |
| 8 | Contribution Tracking | ContributionRecord, PeerFeedback, ContributionDispute | `/api/v1/contributions`, `WorkspaceView` | IMPLEMENTED |
| 9 | Messaging (Personal & Group) | Conversation, PersonalMessage, ProjectGroup, GroupMessage, Poll | `/api/v1/conversations`, `/api/v1/groups` + Socket.IO | IMPLEMENTED |
| 10 | Audio & Video Calling | CallSession, CallParticipant, LiveKitTokenBoundary | `/api/v1/calls`, `/api/v1/calls/token` | IMPLEMENTED (Metadata & UI); LiveKit Media REQUIRES CONFIGURATION |
| 11 | Communities | Community, CommunityMember, CommunityPost, Rule | `/api/v1/communities`, `EcosystemView` | IMPLEMENTED |
| 12 | Opportunities | Opportunity, OpportunityApplication (Collabry vs External) | `/api/v1/opportunities`, `EcosystemView` | IMPLEMENTED |
| 13 | Organizations | Organization, OrganizationMember, Department | `/api/v1/organizations`, `EcosystemView` | IMPLEMENTED |
| 14 | Search & Discovery | UnifiedSearchIndex (People, Projects, Opportunities, Communities) | `/api/v1/search`, `NetworkView` | IMPLEMENTED |
| 15 | Verification & Trust | VerificationApplication, Badge, Appeal | `/api/v1/verifications`, `GovernanceView` | IMPLEMENTED |
| 16 | Notifications | Notification, Preference, Device | `/api/v1/notifications`, Socket.IO push | IMPLEMENTED |
| 17 | Administration & Moderation | ModerationCase, AdminAction, AuditLog, SystemConfig | `/api/v1/admin`, `GovernanceView` (Admin-gated) | IMPLEMENTED |
| 18 | Professional Portfolio | Portfolio, CustomSection, Theme, PrintPDFExport | `/api/v1/portfolios`, `CareerView` | IMPLEMENTED |
| 19 | Skill Assessment | Assessment, Question, Submission, AssessmentBadge | `/api/v1/assessments`, `CareerView` (Isolated sandbox REQUIRES CONFIGURATION for untrusted code exec) | IMPLEMENTED |
| 20 | Recruitment Interviews | Interview, InterviewParticipant, EvaluationRubric | `/api/v1/interviews`, `ProjectsView` | IMPLEMENTED |
| 21 | Live Collaborative Coding | CodingSession, DocumentSnapshot, CodeReviewComment | `/api/v1/coding`, Socket.IO live sync | IMPLEMENTED |
| 22 | GitHub Integration | GitHubConnection, LinkedRepo, WebhookEvent | `/api/v1/integrations/github` | IMPLEMENTED (Boundary + HMAC); GitHub App REQUIRES CONFIGURATION |
| 23 | Project Marketplace | MarketplaceListing (reuses Domain 5 Recruitment Engine) | `/api/v1/marketplace` | IMPLEMENTED |
| 24 | Security, Privacy & Compliance | ConsentRecord, DataExportRequest, AuditLog, Incident | `/api/v1/privacy`, `firestore.rules` | IMPLEMENTED |

---

## Deliverable B — System Architecture (Modular Monolith)
1. **Presentation Layer**: React 19 SPA (`src/App.tsx`, modular domain views under `src/views/`, shared design primitives under `src/components/`).
2. **API Layer**: REST `/api/v1/*` Express router registry (`server/modules/registry.ts`) with Zod input validation, request-size limits, security headers, and structured error envelope `{ error: { code, message, details? } }`.
3. **Real-Time Layer**: Socket.IO attached to the Port 3000 HTTP server (`server/realtime/socketServer.ts`) handling personal messaging, project group channels, typing indicators, online presence, workspace task updates, and live collaborative coding document sync with idempotent `clientMessageId` deduplication.
4. **Pure Domain Rules & Event Bus**: Shared deterministic domain logic (`src/domain/collabryRules.ts`) enforcing all 15 mandatory cross-domain invariants + transactional event outbox contract (`UserRegistered`, `ConnectionAccepted`, `ApplicationConfirmed`, `ProjectMemberAdded`, `TaskCompleted`, `VerificationApproved`).
5. **Data Access Layer**: Firestore Enterprise client SDK (`src/lib/firebase.ts`, `src/lib/firestoreStore.ts`) protected by hardened `firestore.rules` + PostgreSQL Prisma target schema (`/prisma/schema.prisma`).

---

## Deliverable C — Consolidated Entity Relationship Diagram
```mermaid
erDiagram
  USER ||--|| PROFILE : owns
  USER ||--o{ USER_SKILL : has
  SKILL_CATALOGUE ||--o{ USER_SKILL : defines
  USER ||--o{ CONNECTION : initiates
  USER ||--o{ FOLLOW : follows
  USER ||--o{ BLOCK : blocks
  USER ||--o{ POST : authors
  POST ||--o{ COMMENT : contains
  POST ||--o{ REACTION : receives
  USER ||--o{ PROJECT : owns
  PROJECT ||--o{ PROJECT_MEMBER : has
  PROJECT ||--o{ RECRUITMENT_CAMPAIGN : runs
  RECRUITMENT_CAMPAIGN ||--o{ RECRUITMENT_POSITION : opens
  RECRUITMENT_POSITION ||--o{ APPLICATION : receives
  APPLICATION ||--o{ INTERVIEW : schedules
  PROJECT ||--o{ DIRECT_INVITATION : sends
  PROJECT ||--|| WORKSPACE : owns
  WORKSPACE ||--o{ BOARD : contains
  BOARD ||--o{ TASK : tracks
  TASK ||--o{ TASK_DEPENDENCY : depends_on
  PROJECT ||--o{ CONTRIBUTION_RECORD : records
  USER ||--o{ CONTRIBUTION_RECORD : earns
  PROJECT ||--o{ PROJECT_GROUP : hosts
  PROJECT_GROUP ||--o{ GROUP_MESSAGE : stores
  USER ||--o{ CONVERSATION_PARTICIPANT : joins
  CONVERSATION ||--o{ PERSONAL_MESSAGE : stores
  PROJECT ||--o{ CODING_SESSION : runs
  ORGANIZATION ||--o{ OPPORTUNITY : publishes
  USER ||--|| PORTFOLIO : publishes
  USER ||--o{ ASSESSMENT_SUBMISSION : completes
  USER ||--o{ VERIFICATION_APPLICATION : submits
  USER ||--o{ AUDIT_LOG : records
```

---

## Deliverable D — Core Database Dictionary (Summary)
- All primary keys use UUID (`@id @default(uuid())`) in PostgreSQL and validated `^[a-zA-Z0-9_-]{1,128}$` IDs in Firestore.
- **PII Isolation**: `User` sensitive contact/email/privacy/consent data is strictly isolated from public `Profile` records (`usersPrivate/{uid}` in Firestore, restricted to `isOwner` / `isAdmin`).
- **Temporal Integrity**: UTC timestamps (`createdAt`, `updatedAt`); Firestore rules enforce `incoming().createdAt == request.time` on creation and immutability on update.
- **Historical Membership**: `ProjectMember` preserves `ACTIVE`, `LEFT`, `REMOVED`, `SUSPENDED` with unique partial active constraint preventing duplicate active memberships while preserving contribution provenance.

---

## Deliverable F — API Contracts & Authorization Matrix
Base prefix: `/api/v1`. Consistent error shape: `{ error: { code: string, message: string } }`.

| Resource | Endpoint | Auth | Authorization Rule |
|----------|----------|------|--------------------|
| Health & Integrations | `GET /api/v1/health` | Public | Returns service & integration boundary readiness (no secrets) |
| Recruitment Apply | `POST /api/v1/applications` | Authenticated | One active application per user per campaign; cannot be blocked or already active member |
| Application Decision | `PATCH /api/v1/applications/:id/decision` | Authenticated | Requires Project `OWNER`, `ADMIN`, or `RECRUITMENT_MANAGE`; rejection requires non-empty `feedback` |
| Applicant Confirm | `POST /api/v1/applications/:id/confirm` | Authenticated | Applicant-only; checks deadline & remaining position capacity transactionally before granting `ACTIVE` membership |
| Workspace Tasks | `POST/PATCH /api/v1/tasks` | Authenticated | Requires active `ProjectMember` status; rejects circular `FINISH_TO_START` dependencies |
| Call Token | `POST /api/v1/calls/token` | Authenticated | Verifies room/project membership; returns LiveKit token if configured or explicit `503 CONFIGURATION_REQUIRED` |
| GitHub Webhook | `POST /api/v1/integrations/github/webhook` | HMAC-SHA256 | Verifies `X-Hub-Signature-256` with `crypto.timingSafeEqual` and delivery ID replay protection |
| Privacy Export | `GET /api/v1/privacy/export` | Authenticated | Owner-only JSON export of user-owned records |
| Admin Audit | `GET /api/v1/admin/audit` | Admin | Requires `PLATFORM_ROLE in (ADMIN, SUPER_ADMIN)` — never granted by professional classifications |

---

## Deliverable G — Security Threat Model
1. **IDOR / BOLA**: Mitigated via server-side membership checks + Firestore Eight-Pillars Master Gate (`exists(/databases/.../projectMembers/...)`) and strict `resource.data` list query rules.
2. **Privilege Escalation**: Professional classifications (`RECRUITER`, `MENTOR`, etc.) are strictly separated from `platformRole` (`USER`, `MODERATOR`, `ADMIN`, `SUPER_ADMIN`). Firestore rules forbid client writes to `/admins/{uid}` and immutable role fields.
3. **XSS & Injection**: Safe React text rendering (zero `dangerouslySetInnerHTML`), strict URL scheme validation (`http:`/`https:` only), Zod schema validation on every API route, parameterized ORM/Firestore queries.
4. **Webhook Spoofing & Replay**: Constant-time HMAC-SHA256 verification + delivery-ID deduplication cache on GitHub webhook endpoint.
5. **Untrusted Code Execution (Domain 19 & 21)**: Application server never runs `eval`/`exec` on user code; isolated execution sandbox boundary documented as `REQUIRES CONFIGURATION`.
6. **DPDP (India) & GDPR Readiness**: Explicit consent ledger, independent portfolio/profile visibility, data export, account deactivation/deletion workflow, private verification document isolation. *(Formal legal compliance review required prior to production launch.)*

---

## Deliverable H — UI/UX Design System ("Architectural Atelier")
- **Color Tokens**: Canvas `#F8F9FB`, Surface `#FFFFFF`, Border `#E4E7EC`, Ink `#111827`, Slate `#4B5563`, Muted `#6B7280`, Focal Accent `#1D4ED8`, Nominal `#15803D`, Warning `#B45309`, Danger `#B91C1C`.
- **Typography**: Display `Bricolage Grotesque` (600–700, `text-wrap: balance`), Body `Plus Jakarta Sans` (400–600), Mono/Metrics `JetBrains Mono` (`tabular-nums`).
- **Component Discipline**: Zero static pill badges on metadata (unboxed text separated by `·`), single-elevation hairline surfaces, responsive desktop sidebar ($248\text{px}$) + mobile slide-over drawer + compact bottom nav ($\le 15\%$ mobile viewport height).

---

## Deliverable I — Phase 0–8 Backlog & Acceptance Criteria
- **Phase 0 (Foundation)**: Monorepo-ready structure, TypeScript strictness, Prisma schema, Firestore rules + ESLint, Express + Socket.IO server, Unit tests (`node:test`).
- **Phase 1–3 (Core Journey)**: Identity, Profiles, Networking/Blocking, Social Feed, Recruitment State Machine, Projects, Kanban Workspace, Contribution Tracking, Real-time Messaging & Call Room.
- **Phase 4–6 (Ecosystem & Career)**: Communities, Opportunities (Collabry vs External), Organizations, Unified Search, Notifications, Verification, Admin Console, Portfolio Builder + PDF export, Skill Assessments, Interviews.
- **Phase 7–8 (Advanced & Marketplace)**: Live Collaborative Coding Studio, GitHub App Boundary, Project Marketplace reusing Domain 5 Recruitment Engine.
