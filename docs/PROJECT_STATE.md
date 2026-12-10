# COLLABRY — Project State & Session Handoff

> Single source of truth across engineering sessions. Read at the START of every session and updated at the END of every session.

- **Last Updated:** 2026-12-05 (Session 2 — Advanced UI/UX Engineering & Design Governance Rollout)
- **Current Phase:** `Phase 0 — Engineering Foundation` + **UI/UX Design Governance System** (**VERIFIED** across Light/Dark & Desktop/Mobile)
- **Phase Gate:** **STOPPED — Awaiting explicit user `"proceed"` before starting Phase 1 backend API expansion.**

---

## 1. Environment Check (Real Probed Facts)

| Capability | Probed Result | Status | Notes |
|---|---|---|---|
| **Node.js** | `v22.23.5` | `VERIFIED` | Runs Vite 8, Express, Socket.IO, and `tsx --test` cleanly |
| **npm / npx / bun** | `npm 10.9.9`, `bun` installed | `VERIFIED` | Package installation and script execution operational |
| **TypeScript / Vite build** | `tsc --noEmit` & `vite build` | `VERIFIED` | Zero type errors; clean production bundle |
| **Test runner** | `npx tsx --test` (via `npm test`) | `VERIFIED` | 16/16 automated tests pass in ~1.3s (`node --experimental-strip-types --test` failed on extensionless imports; `tsx --test` is canonical) |
| **Playwright CLI** | `/usr/local/bin/playwright-cli` | `VERIFIED` | Available for headless browser verification & visual inspection |
| **Firebase Firestore + Auth** | `firebase-applet-config.json` + `firestore.rules` | `VERIFIED` | Active sandbox persistence; `npm run lint:rules` passes with 0 errors |
| **Git repository** | `fatal: not a git repository` | `REQUIRES CONFIGURATION` | Not initialized inside `/app/applet`; `.github/workflows/ci.yml` ready when pushed to GitHub |
| **PostgreSQL / Neon (`psql`)** | `psql` not installed; `DATABASE_URL` & `NEON_POSTGRES_*` unset | `REQUIRES CONFIGURATION` | Complete 24-domain Prisma schema (`prisma/schema.prisma`, including `ScheduledJob` & `MediaAsset`) authored; migrations require external Neon DB |
| **NestJS runtime (`apps/api`)** | Target modular monolith shell authored | `REQUIRES CONFIGURATION` | Live sandbox runs Express + Socket.IO + Vite on Port 3000 (ADR-003); NestJS shell ready for external deployment |
| **Better Auth** | `BETTER_AUTH_SECRET` & `BETTER_AUTH_URL` unset | `REQUIRES CONFIGURATION` | Target auth contract documented in ADR-004 |
| **React Native / Expo (`apps/mobile`)** | Shell + typed config authored | `REQUIRES CONFIGURATION` | No iOS/Android simulator or Expo tunnel in Linux sandbox |
| **Cloudflare R2** | `R2_*` env vars unset | `REQUIRES CONFIGURATION` | Inactive per prior user instruction + ADR-005; magic-byte validator active in `server/integrations/r2Storage.ts` |
| **LiveKit Calling** | `LIVEKIT_*` env vars unset | `REQUIRES CONFIGURATION` | Typed boundary + `/api/v1/calls/token` live; needs `LIVEKIT_*` creds |
| **GitHub App / Webhooks** | `GITHUB_*` env vars unset | `REQUIRES CONFIGURATION` | HMAC-SHA256 + replay guard verified via automated tests |
| **Sentry Monitoring** | `SENTRY_DSN` unset | `REQUIRES CONFIGURATION` | Typed boundary in `server/integrations/sentry.ts`; falls back to redacted structured JSON logs |

---

## 2. Preserved Existing Feature Inventory & Design Governance Rollout

All pre-existing working functionality in the live Port 3000 application has been preserved 100% intact and unified under the **COLLABRY Advanced UI/UX Engineering & Design Governance Specification** (ADR-008):
- **Neutral Design System & Theme Engine**: `/src/styles/tokens.css`, `/src/index.css`, pre-paint theme `<script>` in `/index.html` (`light`/`dark`/`system` with zero flash), `Inter` + `JetBrains Mono`, 6-step type scale, `6px`/`10px` radius tokens, `1px` borders, shadows strictly on overlays, and complete design docs (`/docs/DESIGN_SYSTEM.md`, `/docs/COMPONENT_GUIDELINES.md`, `/docs/ACCESSIBILITY.md`, `/docs/RESPONSIVE_DESIGN.md`).
- **Shared Component Library (`/src/components/ui/*`)**: `Button`, `Field`, `Input`, `PasswordInput`, `SearchInput`, `Textarea`, `Select`, `Checkbox`, `Switch`, `Card`, `CardHeader`, `Badge`, `Breadcrumb`, `Pagination`, `DataTable`, `Chip`, `Avatar`/`AvatarStack`, `ProgressBar`/`ProgressRing`, `StatusDot`, `Tabs`, `Modal`, `ConfirmDialog`, `BottomSheet`, `Drawer`, `EmptyState`, `StateBanner`, `Skeleton`, `Tooltip`, `Dropdown`, `DueDate`, `ToastStack`.
- **Responsive Shell & System States**: Desktop collapsible sidebar (`236px`/`68px`), Tablet `68px` icon rail, Mobile 5-tab bottom bar + `More` BottomSheet (≥44px targets), `⌘K` command palette, real `navigator.onLine` offline banner, honest sample-workspace notice, and `ConfirmDialog` for destructive actions (Sign Out, Block Account, Reject Application).
- **Auth & Guest Mode**: `/src/views/LoginView.tsx`, Firebase Auth sign-in + email sign-in + Guest mode restricted strictly to public Feed browsing.
- **Separate Home & Feed Views**: `/src/views/HomeView.tsx` and `/src/views/FeedView.tsx` (with dedicated Project Collaboration Info tab + `/src/components/CreatePostModal.tsx`).
- **All 10 Product Views Unified (Zero Legacy Hex Colors)**: `LoginView`, `HomeView`, `FeedView`, `ProjectsRecruitmentView`, `WorkspaceView`, `NetworkView`, `CommunicationView`, `EcosystemView`, `CareerView`, `GovernanceView`, plus `ErrorBoundary`.
- **Core Domain Rules, Backend & Firestore**: `/src/domain/collabryRules.ts`, `/server.ts`, `/server/modules/apiRouter.ts`, `/server/realtime/socketServer.ts`, `/src/lib/firestoreSync.ts`, `/firestore.rules`.

---

## 3. Domain Status Summary (All 24 Approved Domains)

Status tokens: `NOT STARTED` | `IN PROGRESS` | `IMPLEMENTED` | `TESTING` | `VERIFIED` | `BLOCKED` | `REQUIRES CONFIGURATION` | `DEFERRED WITH REASON`

| # | Domain | Target Phase | Status | Notes |
|---|---|---|---|---|
| **D1** | Identity & Authentication | Phase 1 | `IN PROGRESS` | Firebase Auth live; Better Auth `REQUIRES CONFIGURATION` |
| **D2** | Profiles & Skills | Phase 1 | `IN PROGRESS` | Existing UI/state preserved; Phase 1 API/DB pending |
| **D3** | Connections, Follows & Blocks | Phase 1 | `IN PROGRESS` | Block cascade & privacy domain rules `VERIFIED` (unit); API pending |
| **D4** | Feed & Professional Content | Phase 2 | `IN PROGRESS` | Feed + Project Collab Info + CreatePost live; Phase 2 API/redesign pending |
| **D5** | Recruitment, Applications & Invitations | Phase 2 | `IN PROGRESS` | Rules #3, #4, #5 & 72h expiry scheduler `VERIFIED` (unit); API pending |
| **D6** | Projects & Memberships | Phase 2 | `IN PROGRESS` | Membership & owner-deletion guard `VERIFIED` (unit); API pending |
| **D7** | Workspaces, Boards & Tasks | Phase 3A | `IN PROGRESS` | Cycle guard & Rule #16 parity `VERIFIED` (unit); API pending |
| **D8** | Evidence-Based Contributions | Phase 3A | `IN PROGRESS` | Evidence + dispute rules `VERIFIED` (unit); API pending |
| **D9** | Personal & Project Messaging | Phase 3B | `IN PROGRESS` | Socket.IO live on Port 3000; DB persistence in Phase 3B |
| **D10** | Audio & Video Calling (LiveKit) | Phase 3C | `REQUIRES CONFIGURATION` | Typed boundary + `/api/v1/calls/token` live; needs `LIVEKIT_*` creds |
| **D11** | Communities | Phase 4 | `IN PROGRESS` | Rule #8 (community != project access) enforced; Phase 4 API pending |
| **D12** | Opportunities (Jobs/Internships) | Phase 4 | `IN PROGRESS` | External separation modeled in schema; Phase 4 pending |
| **D13** | Organizations | Phase 4 | `IN PROGRESS` | Schema authored; Phase 4 RBAC/API pending |
| **D14** | Verification | Phase 4 | `IN PROGRESS` | Firestore rules & private R2 boundary ready; Phase 4 pending |
| **D15** | Admin & Governance | Phase 5 | `IN PROGRESS` | Rule #13 admin role separation tested; Phase 5 pending |
| **D16** | Notifications | Phase 4 | `IN PROGRESS` | Notification schema & outbox contract ready; Phase 4 pending |
| **D17** | Privacy & Compliance | Phase 5 | `IN PROGRESS` | Under-18 policy `REQUIRES LEGAL REVIEW` (ADR-006) |
| **D18** | Portfolios | Phase 6 | `IN PROGRESS` | Rule #10 visibility check `VERIFIED` (unit); Phase 6 pending |
| **D19** | Skill Assessments | Phase 6 | `IN PROGRESS` | Untrusted execution disabled pending sandbox isolation (ADR-007) |
| **D20** | Recruitment Interviews | Phase 6 | `IN PROGRESS` | Schema authored; Phase 6 pending |
| **D21** | Collaborative Coding (Monaco + Yjs) | Phase 7 | `IN PROGRESS` | Execution isolation policy in ADR-007; Phase 7 pending |
| **D22** | GitHub Repository Integration | Phase 7 | `REQUIRES CONFIGURATION` | HMAC-SHA256 + replay guard `VERIFIED` (tests); needs `GITHUB_*` creds |
| **D23** | Marketplace Opportunities | Phase 8 | `IN PROGRESS` | Reuses Recruitment engine; Phase 8 pending |
| **D24** | Security, Storage & Audit Operations | Phase 0 / 1 / 5 | `VERIFIED` (Ph 0) | Headers, CORS, rate limit, body limit, redaction, magic-byte validator, OpenAPI 3.1 verified |

---

## 4. Major Decisions Made
See `/docs/DECISIONS.md` for full ADRs (alternatives + risks):
- **ADR-001**: Modular Monolith with 24 internal domain modules + `DomainEventOutbox`.
- **ADR-002**: Postgres-backed `ScheduledJob` + `DomainEventOutbox` scheduler; Redis + BullMQ explicitly deferred until scaling threshold is met.
- **ADR-003**: Preserve working Port 3000 Express + Vite + React + Socket.IO + Firebase sandbox runtime while maintaining `/apps/api` (NestJS) and `/apps/mobile` (Expo) shells.
- **ADR-004**: Better Auth compatibility plan (raw-body mount before JSON parser, HTTP-only cookies for web, `expo-secure-store` Bearer tokens for mobile).
- **ADR-005**: External integration boundaries (Cloudflare R2 inactive until configured + magic-byte validation active; LiveKit, Sentry, GitHub honest `REQUIRES CONFIGURATION`).
- **ADR-006**: Under-18 minor protection baseline policy (`REQUIRES LEGAL REVIEW` before launch).
- **ADR-007**: Untrusted code execution prohibited inside the API process; isolated external runner required before enabling execution in Domains 19 & 21.
- **ADR-008**: Neutral-by-default UI/UX Design Governance System unified across all 10 views.
- **ADR-009**: No subscriptions, billing gateways, paywalls, or paid external service subscriptions right now.

---

## 5. Open Questions & Decisions Needed Before Phase 1
1. **External Services & Subscriptions Decision (Resolved):** User confirmed *"for now i dont add any other things"* and *"right now dont use any other subscription methode"* — do **not** add any billing/subscription methods, payment gateways, or additional paid external services (Neon, Better Auth, Cloudflare R2, LiveKit, GitHub App, Sentry). Build directly on the existing Port 3000 Express + Vite + Socket.IO + Firebase/Firestore stack with zero subscription or payment gates.
2. **Design Governance Rollout (Completed):** All 10 views and shared components now follow the neutral design system (ADR-008).
3. **Under-18 Minor Protection Policy (ADR-006):** Track legal counsel review before public beta.
4. **Gate Approval:** Reply `"proceed"` whenever you are ready to start Phase 1 (Domains 1, 2, 3, 24) on the live Port 3000 + Firebase stack.

---

## 6. Known Bugs & Remaining Risks
- **No known runtime bugs** in the Phase 0 foundation or live Port 3000 preview.
- **Remaining Risks (Honest Assessment)**:
  - Per-IP rate limiter (`server/middleware/security.ts`) is single-instance in-memory; multi-replica production deployments will need shared Postgres or Redis-backed rate-limit storage.
  - Prisma schema (`prisma/schema.prisma`) has not yet been executed against a live PostgreSQL instance (`npx prisma migrate dev`) because no Postgres database or `DATABASE_URL` exists in this sandbox.
  - Real AV/malware scanning (e.g., ClamAV) for quarantined R2 uploads is modeled (`MediaAsset.scanStatus = PENDING_SCAN`) but requires an external scanning worker when R2 is activated.
  - Under-18 compliance controls require qualified legal review (`REQUIRES LEGAL REVIEW`).

---

## 7. Exact Commands to Run, Lint, Test, and Build
```bash
npm install          # Install dependencies
npm run dev          # Start live Express + API v1 + Socket.IO + Vite dev server on Port 3000
npm run lint         # TypeScript strict typecheck (tsc --noEmit)
npm run lint:rules   # Lint Firebase Firestore security rules
npm test             # Run automated domain & Phase 0 security/unit tests (tsx --test)
npm run build        # Build production web bundle
```

---

## 8. Next Steps (Blocked Until User Says `"proceed"`)
**Phase 1 — Identity, Profiles, Networking Graph & Audit Operations (Domains 1, 2, 3, 24):**
- Enforce age-gate & consent recording contract on signup (Domain 1 / 17).
- Build real REST `/api/v1` endpoints + Zod validation + authorization checks for Profiles & Skills (Domain 2), Connections / Follows / Blocking Cascade (Domain 3), and Audit Logging (Domain 24).
- Add automated unit, integration, authorization, and negative security tests for all Phase 1 routes and update `/docs/TRACEABILITY.md` and `/docs/PROJECT_STATE.md`.
