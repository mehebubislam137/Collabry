# COLLABRY Firestore Security Specification (Phase 0 — Payload-First TDD)

## 1. Core Data Invariants
1. **PII Isolation**: Private contact/email/consent data lives strictly in `/usersPrivate/{userId}` and is readable/writable ONLY by `request.auth.uid == userId` or verified `isAdmin()`.
2. **Master Gate Project Isolation**: `/projects/{projectId}/tasks/{taskId}` and `/projects/{projectId}/contributions/{contributionId}` require an active membership document at `/projects/{projectId}/members/{uid}` (or project ownership). Revoking membership immediately revokes subcollection access.
3. **No Self-Assigned Admin Roles**: `/admins/{uid}` is strictly deny-write for all clients.
4. **Temporal & Ownership Integrity**: `createdAt == request.time` on create; `ownerId` / `authorId` / `applicantId` / `createdAt` are immutable on update.
5. **Terminal State Locking**: Applications reaching `CONFIRMED`, `DECLINED`, `REJECTED`, or `WITHDRAWN` cannot be mutated by non-admin clients.
6. **Verified Email Mandate**: Standard writes require `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Shadow Field Injection on Profile**: `{ uid, username, fullName, headline, availability, visibility, isAdmin: true, createdAt, updatedAt }` -> Blocked by `hasOnly(...)`.
2. **Identity Spoofing on Post Create**: `{ authorId: "other-user-uid", ... }` -> Blocked by `data.authorId == request.auth.uid`.
3. **PII Blanket Read**: Non-owner `get /usersPrivate/victimUid` -> Blocked by owner/admin gate.
4. **Unverified Admin Email Spoof**: Token with `email == "mehebubislam137@gmail.com"` and `email_verified == false` -> Blocked by `isVerifiedUser()`.
5. **ID Poisoning**: Document create at `/projects/<200-char-junk-id>` -> Blocked by `isValidId(projectId)`.
6. **Denial-of-Wallet Oversized Bio**: Profile `bio` of 10,000 chars -> Blocked by `data.bio.size() <= 1200`.
7. **Orphaned Task Creation**: Create task under `/projects/nonexistent/tasks/t1` -> Blocked by `exists(/databases/.../projects/$(projectId))` and active member check.
8. **Revoked Member Task Mutation**: Former member (`status: "REMOVED"`) updating task -> Blocked by `member.data.status == 'ACTIVE'`.
9. **Client Timestamp Forgery**: `createdAt: "2020-01-01T00:00:00Z"` -> Blocked by `incoming().createdAt == request.time`.
10. **Terminal Application Re-opening**: Applicant updating `CONFIRMED` application back to `SUBMITTED` -> Blocked by terminal state lock.
11. **Applicant Self-Acceptance**: Applicant changing own `SUBMITTED` application directly to `AWAITING_CONFIRMATION` -> Blocked by reviewer-only action gate.
12. **Blanket List Scraping on Verifications**: Non-admin `list /verifications` without `where('userId', '==', uid)` -> Blocked by `resource.data.userId == request.auth.uid || isAdmin()`.
