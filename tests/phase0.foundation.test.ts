import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { describe, it } from 'node:test';
import express from 'express';
import { COLLABRY_DOMAIN_MODULES } from '../apps/api/src/app.module.ts';
import { createMobileClientConfig } from '../apps/mobile/src/config.ts';
import { getAllowedCorsOrigins, getIntegrationStatuses, loadServerConfig } from '../server/config.ts';
import { validateUploadSignature } from '../server/integrations/r2Storage.ts';
import { InMemoryOutboxDispatcher, InMemoryPostgresJobScheduler } from '../server/jobs/jobScheduler.ts';
import { createStructuredLogger } from '../server/logger.ts';
import { apiErrorHandler } from '../server/middleware/security.ts';
import { createApiRouter } from '../server/modules/apiRouter.ts';
import { canDeleteUserAccount, isColumnMappedToTaskStatus } from '../src/domain/collabryRules.ts';
import type { Project } from '../src/domain/collabryTypes.ts';

async function withTestServer(
  options: Parameters<typeof createApiRouter>[0],
  fn: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '256kb' }));
  app.use('/api/v1', createApiRouter(options));
  app.use('/api', apiErrorHandler());

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
}

describe('Phase 0 — Structured Logging & Secret Redaction', () => {
  it('redacts passwords, bearer tokens, cookies, API keys, and private message bodies', () => {
    const captured: string[] = [];
    const log = createStructuredLogger('collabry-test', (json) => captured.push(json));

    log.info(
      'Auth check with Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIn0.sig123',
      {
        password: 'SuperSecretPassword!',
        authorization: 'Bearer topsecret123',
        cookie: 'session=abc123',
        apiKey: 'sk_live_999',
        privateMessage: 'Confidential direct message text',
        nested: { refreshToken: 'rt_456', safeField: 'visible-value' },
      },
      'req-12345678',
    );

    assert.equal(captured.length, 1);
    const raw = captured[0];
    assert.ok(!raw.includes('SuperSecretPassword!'));
    assert.ok(!raw.includes('topsecret123'));
    assert.ok(!raw.includes('session=abc123'));
    assert.ok(!raw.includes('sk_live_999'));
    assert.ok(!raw.includes('Confidential direct message text'));
    assert.ok(!raw.includes('rt_456'));
    assert.ok(!raw.includes('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9'));
    assert.ok(raw.includes('visible-value'));
    assert.ok(raw.includes('req-12345678'));
  });
});

describe('Phase 0 — Environment Config & Honest Integration Boundaries', () => {
  it('reports REQUIRES_CONFIGURATION honestly when external credentials are unset or placeholder values', () => {
    const cfg = loadServerConfig({
      NODE_ENV: 'test',
      PORT: '3000',
      SENTRY_DSN: 'MY_SENTRY_DSN',
      LIVEKIT_URL: 'YOUR_LIVEKIT_URL',
      DATABASE_URL: '""',
    } as NodeJS.ProcessEnv);
    const statuses = getIntegrationStatuses(cfg);
    assert.equal(statuses.neonPostgresPrisma.status, 'REQUIRES_CONFIGURATION');
    assert.equal(statuses.betterAuth.status, 'REQUIRES_CONFIGURATION');
    assert.equal(statuses.r2PrivateStorage.status, 'REQUIRES_CONFIGURATION');
    assert.equal(statuses.livekitCalling.status, 'REQUIRES_CONFIGURATION');
    assert.equal(statuses.githubAppSync.status, 'REQUIRES_CONFIGURATION');
    assert.equal(statuses.sentryMonitoring.status, 'REQUIRES_CONFIGURATION');

    const origins = getAllowedCorsOrigins(cfg);
    assert.ok(origins.includes('http://localhost:3000'));
    assert.ok(!origins.includes('*'));
  });

  it('registers all 24 domains in the NestJS modular monolith shell and configures mobile SecureStore contract', () => {
    assert.equal(COLLABRY_DOMAIN_MODULES.length, 24);
    const domainNumbers = new Set(COLLABRY_DOMAIN_MODULES.map((m) => m.domainNumber));
    assert.equal(domainNumbers.size, 24);

    const mobileCfg = createMobileClientConfig('https://collabry.example.com/');
    assert.equal(mobileCfg.apiBaseUrl, 'https://collabry.example.com/api/v1');
    assert.equal(mobileCfg.tokenStorageEngine, 'expo-secure-store');
  });
});

describe('Phase 0 — Magic-Byte File Signature Validation (Domain 17)', () => {
  it('accepts authentic PNG and PDF headers and rejects spoofed HTML disguised as PNG or oversized files', () => {
    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const validPdf = Buffer.from('%PDF-1.7\n1 0 obj\n', 'utf8');
    const spoofedHtml = Buffer.from('<html><script>alert(1)</script></html>', 'utf8');

    const pngResult = validateUploadSignature({
      declaredMime: 'image/png',
      sizeBytes: 1024,
      headerBase64: validPng.toString('base64'),
    });
    assert.equal(pngResult.valid, true);
    assert.equal(pngResult.verifiedMime, 'image/png');

    const pdfResult = validateUploadSignature({
      declaredMime: 'application/pdf',
      sizeBytes: 2048,
      headerBase64: validPdf.toString('base64'),
    });
    assert.equal(pdfResult.valid, true);
    assert.equal(pdfResult.verifiedMime, 'application/pdf');

    const spoofResult = validateUploadSignature({
      declaredMime: 'image/png',
      sizeBytes: 128,
      headerBase64: spoofedHtml.toString('base64'),
    });
    assert.equal(spoofResult.valid, false);

    const mismatchResult = validateUploadSignature({
      declaredMime: 'image/jpeg',
      sizeBytes: 1024,
      headerBase64: validPng.toString('base64'),
    });
    assert.equal(mismatchResult.valid, false);

    const oversizeResult = validateUploadSignature({
      declaredMime: 'image/png',
      sizeBytes: 25 * 1024 * 1024,
      headerBase64: validPng.toString('base64'),
    });
    assert.equal(oversizeResult.valid, false);
  });
});

describe('Phase 0 — HTTP Security Baseline, CORS, Rate Limit, OpenAPI, Webhooks', () => {
  it('enforces security headers, CORS allowlist, OpenAPI 3.1, presign validation, and non-leaking 404 envelope', async () => {
    const config = loadServerConfig({ NODE_ENV: 'test', PORT: '3000' } as NodeJS.ProcessEnv);

    await withTestServer({ config, rateLimitMaxRequests: 50, rateLimitWindowMs: 60_000 }, async (baseUrl) => {
      // 1. Health endpoint + security headers
      const healthRes = await fetch(`${baseUrl}/api/v1/health`, {
        headers: { Origin: 'http://localhost:3000' },
      });
      assert.equal(healthRes.status, 200);
      assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(healthRes.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
      assert.equal(healthRes.headers.get('access-control-allow-origin'), 'http://localhost:3000');
      assert.ok(healthRes.headers.get('x-request-id'));

      // 2. Disallowed CORS origin rejected with 403
      const badCorsRes = await fetch(`${baseUrl}/api/v1/health`, {
        headers: { Origin: 'https://evil-attacker.example.com' },
      });
      assert.equal(badCorsRes.status, 403);
      const badCorsBody = (await badCorsRes.json()) as { error: { code: string } };
      assert.equal(badCorsBody.error.code, 'CORS_ORIGIN_FORBIDDEN');

      // 3. OpenAPI 3.1 specification
      const openApiRes = await fetch(`${baseUrl}/api/v1/openapi.json`);
      assert.equal(openApiRes.status, 200);
      const spec = (await openApiRes.json()) as { openapi: string; paths: Record<string, unknown> };
      assert.equal(spec.openapi, '3.1.0');
      assert.ok(spec.paths['/health']);
      assert.ok(spec.paths['/storage/presign']);

      // 4. Storage presign rejects spoofed payload with 400
      const spoofRes = await fetch(`${baseUrl}/api/v1/storage/presign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerId: 'user-1',
          purpose: 'avatar',
          declaredMime: 'image/png',
          sizeBytes: 256,
          headerBase64: Buffer.from('<svg onload=alert(1)>').toString('base64'),
        }),
      });
      assert.equal(spoofRes.status, 400);

      // 5. Storage presign returns honest 503 CONFIGURATION_REQUIRED for valid PNG when R2 unset
      const validPngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
      const validPresignRes = await fetch(`${baseUrl}/api/v1/storage/presign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerId: 'user-1',
          purpose: 'avatar',
          declaredMime: 'image/png',
          sizeBytes: 1024,
          headerBase64: validPngHeader.toString('base64'),
        }),
      });
      assert.equal(validPresignRes.status, 503);
      const presignBody = (await validPresignRes.json()) as { error: { code: string } };
      assert.equal(presignBody.error.code, 'CONFIGURATION_REQUIRED');

      // 6. Unknown route returns consistent error envelope with requestId
      const notFoundRes = await fetch(`${baseUrl}/api/v1/does-not-exist`);
      assert.equal(notFoundRes.status, 404);
      const notFoundBody = (await notFoundRes.json()) as { error: { code: string; requestId?: string } };
      assert.equal(notFoundBody.error.code, 'NOT_FOUND');
      assert.ok(notFoundBody.error.requestId);
    });
  });

  it('enforces per-IP rate limiting (429 + Retry-After) and GitHub webhook HMAC + replay protection', async () => {
    const webhookSecret = 'test_webhook_secret_value';
    const config = loadServerConfig({
      NODE_ENV: 'test',
      PORT: '3000',
      GITHUB_WEBHOOK_SECRET: webhookSecret,
    } as NodeJS.ProcessEnv);

    await withTestServer({ config, rateLimitMaxRequests: 4, rateLimitWindowMs: 60_000 }, async (baseUrl) => {
      const payload = { action: 'opened', repository: { full_name: 'collabry/core' } };
      const raw = JSON.stringify(payload);
      const validSig = 'sha256=' + crypto.createHmac('sha256', webhookSecret).update(raw).digest('hex');

      // Invalid signature -> 401
      const badSigRes = await fetch(`${baseUrl}/api/v1/integrations/github/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-github-delivery': 'deliv-1',
          'x-hub-signature-256': 'sha256=' + '0'.repeat(64),
        },
        body: raw,
      });
      assert.equal(badSigRes.status, 401);

      // Valid signature -> 202
      const okRes = await fetch(`${baseUrl}/api/v1/integrations/github/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-github-delivery': 'deliv-2',
          'x-hub-signature-256': validSig,
        },
        body: raw,
      });
      assert.equal(okRes.status, 202);

      // Replay of same delivery ID -> 409
      const replayRes = await fetch(`${baseUrl}/api/v1/integrations/github/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-github-delivery': 'deliv-2',
          'x-hub-signature-256': validSig,
        },
        body: raw,
      });
      assert.equal(replayRes.status, 409);

      // 4th request still allowed, 5th request hits 429 rate limit
      const fourthRes = await fetch(`${baseUrl}/api/v1/health`);
      assert.equal(fourthRes.status, 200);

      const fifthRes = await fetch(`${baseUrl}/api/v1/health`);
      assert.equal(fifthRes.status, 429);
      assert.ok(fifthRes.headers.get('retry-after'));
    });
  });
});

describe('Phase 0 — Postgres-Backed Job Scheduler & Outbox Contract (ADR-002)', () => {
  it('enforces idempotency keys, runs 72-hour offer expiration accurately, and dead-letters repeated failures', async () => {
    const scheduler = new InMemoryPostgresJobScheduler();
    const expiredOffers: string[] = [];

    scheduler.registerHandler('RECRUITMENT_OFFER_EXPIRE', (job) => {
      expiredOffers.push(String(job.payload.applicationId));
    });

    const t0 = Date.parse('2026-06-01T00:00:00Z');
    const first = scheduler.scheduleOfferExpiration({
      applicationId: 'app-77',
      campaignId: 'camp-1',
      offeredAtMs: t0,
    });
    const duplicate = scheduler.scheduleOfferExpiration({
      applicationId: 'app-77',
      campaignId: 'camp-1',
      offeredAtMs: t0,
    });

    assert.equal(first.deduplicated, false);
    assert.equal(duplicate.deduplicated, true);
    assert.equal(first.job.id, duplicate.job.id);

    // At 71h: not due yet
    const earlyRun = await scheduler.runDueJobs(t0 + 71 * 3600 * 1000);
    assert.equal(earlyRun.processed, 0);
    assert.equal(expiredOffers.length, 0);

    // At 72h: runs once
    const dueRun = await scheduler.runDueJobs(t0 + 72 * 3600 * 1000);
    assert.equal(dueRun.processed, 1);
    assert.deepEqual(expiredOffers, ['app-77']);

    // Retry and dead-letter verification
    scheduler.registerHandler('FAILING_JOB', () => {
      throw new Error('Simulated transient downstream error');
    });
    scheduler.schedule({
      jobType: 'FAILING_JOB',
      idempotencyKey: 'fail-once',
      payload: {},
      runAtMs: t0,
      maxAttempts: 2,
    });

    const attempt1 = await scheduler.runDueJobs(t0);
    assert.equal(attempt1.failed, 1);
    assert.equal(attempt1.deadLettered, 0);

    const attempt2 = await scheduler.runDueJobs(t0 + 2000);
    assert.equal(attempt2.deadLettered, 1);
  });

  it('dispatches DomainEventOutbox events idempotently', async () => {
    const outbox = new InMemoryOutboxDispatcher();
    const received: string[] = [];

    outbox.registerSubscriber('OFFER_CONFIRMED', (evt) => {
      received.push(`${evt.aggregateType}:${evt.aggregateId}`);
    });

    outbox.enqueue({
      eventName: 'OFFER_CONFIRMED',
      aggregateType: 'Project',
      aggregateId: 'proj-42',
      payload: { userId: 'u-1' },
    });

    const firstPass = await outbox.dispatchPending();
    const secondPass = await outbox.dispatchPending();

    assert.equal(firstPass.dispatched, 1);
    assert.equal(secondPass.dispatched, 0);
    assert.deepEqual(received, ['Project:proj-42']);
  });
});

describe('Phase 0 — Additional Blueprint Cross-Domain Rules (#16 & #17)', () => {
  it('verifies board column/task status parity (#16) and blocks deletion of active project owners (#17)', () => {
    assert.equal(isColumnMappedToTaskStatus('IN_PROGRESS', 'IN_PROGRESS'), true);
    assert.equal(isColumnMappedToTaskStatus('COMPLETED', 'IN_PROGRESS'), false);

    const activeProject: Project = {
      id: 'proj-owner-test',
      slug: 'fieldline-telemetry',
      title: 'Fieldline Telemetry',
      summary: 'Distributed sensor network',
      category: 'Systems',
      technologies: ['TypeScript', 'PostgreSQL'],
      requiredSkills: ['TypeScript'],
      visibility: 'PUBLIC',
      status: 'ACTIVE',
      ownerId: 'owner-1',
      members: [
        {
          userId: 'owner-1',
          fullName: 'Owner',
          role: 'OWNER',
          teamName: 'Core',
          status: 'ACTIVE',
          joinedAt: '2026-01-01T00:00:00Z',
        },
      ],
      teams: ['Core'],
      milestones: [],
      createdAt: '2026-01-01T00:00:00Z',
    };

    const blocked = canDeleteUserAccount({ userId: 'owner-1', projects: [activeProject] });
    assert.equal(blocked.ok, false);

    const allowedAfterArchive = canDeleteUserAccount({
      userId: 'owner-1',
      projects: [{ ...activeProject, status: 'ARCHIVED' }],
    });
    assert.equal(allowedAfterArchive.ok, true);
  });
});
