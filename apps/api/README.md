# COLLABRY NestJS Modular Monolith Target Shell (`apps/api`)

**Status:** `REQUIRES CONFIGURATION` (Target production runtime shell — see `/docs/DECISIONS.md` ADR-003 & ADR-004).

## Why this shell exists
- In the AI Studio live preview environment, the active web + API + Socket.IO server runs on Port 3000 via `/server.ts` and `/server/modules/apiRouter.ts` so the live preview stays 100% functional without breaking existing features.
- This `/apps/api` package defines the target **NestJS + Prisma + Neon PostgreSQL + Better Auth + Socket.IO** 24-domain modular monolith structure ready to bootstrap when deployed outside the sandbox with Neon PostgreSQL and Better Auth credentials.

## Activation Checklist
1. Provision Neon PostgreSQL and set `DATABASE_URL` in `.env`.
2. Install NestJS + Prisma + Better Auth packages in `apps/api`:
   `@nestjs/core @nestjs/common @nestjs/platform-express @nestjs/swagger prisma @prisma/client better-auth`
3. Run `npx prisma migrate deploy --schema ../../prisma/schema.prisma`.
4. Mount Better Auth's raw-body handler on `/api/auth/*` **before** NestJS global JSON body parsing (see ADR-004).
5. Mount all 24 domain modules registered in `src/app.module.ts` under `/api/v1`.
