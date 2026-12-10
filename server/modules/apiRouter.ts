import crypto from 'crypto';
import express from 'express';
import { z } from 'zod';
import { getAllowedCorsOrigins, getIntegrationStatuses, loadServerConfig, type ServerConfig } from '../config.ts';
import { createLiveKitProvider } from '../integrations/livekit.ts';
import { createR2StorageProvider } from '../integrations/r2Storage.ts';
import { createSentryTracker } from '../integrations/sentry.ts';
import { createOtpDeliveryProvider } from '../integrations/otpDelivery.ts';
import {
  apiErrorHandler,
  corsAllowlistMiddleware,
  createRateLimiter,
  requestIdMiddleware,
  securityHeadersMiddleware,
  sendApiError,
} from '../middleware/security.ts';
import { buildOpenApiSpec } from '../openapi.ts';
import { AuthService } from './authService.ts';

const callTokenSchema = z.object({
  roomId: z.string().min(1).max(128),
  scopeType: z.enum(['PERSONAL', 'PROJECT_GROUP']),
  mediaMode: z.enum(['AUDIO', 'VIDEO']),
  participantName: z.string().min(1).max(100),
});

const presignUploadSchema = z.object({
  ownerId: z.string().min(1).max(128),
  purpose: z.enum(['avatar', 'project_cover', 'attachment', 'portfolio_asset']),
  declaredMime: z.enum(['image/png', 'image/jpeg', 'image/webp', 'application/pdf']),
  sizeBytes: z.number().int().positive(),
  headerBase64: z.string().min(12).max(2048),
});

const otpRequestSchema = z.object({
  identifier: z.string().min(3).max(254),
});

const otpVerifySchema = z.object({
  identifier: z.string().min(3).max(254),
  code: z.string().regex(/^[0-9]{6}$/, 'OTP must be a 6-digit number.'),
});

const registerSchema = z.object({
  verificationToken: z.string().min(16).max(128),
  password: z.string().min(8).max(128),
  fullName: z.string().max(80).optional(),
});

const passwordLoginSchema = z.object({
  identifier: z.string().min(3).max(254),
  password: z.string().min(1).max(128),
});

export interface CreateApiRouterOptions {
  config?: ServerConfig;
  authService?: AuthService;
  rateLimitMaxRequests?: number;
  rateLimitWindowMs?: number;
}

export function createApiRouter(options: CreateApiRouterOptions = {}) {
  const config = options.config ?? loadServerConfig();
  const router = express.Router();
  const processedWebhookDeliveries = new Set<string>();

  const allowedOrigins = getAllowedCorsOrigins(config);
  const livekit = createLiveKitProvider(config);
  const r2Storage = createR2StorageProvider(config);
  const sentry = createSentryTracker(config);
  const otpDelivery = createOtpDeliveryProvider(config);
  const authService =
    options.authService ??
    new AuthService({
      deliveryProvider: otpDelivery,
    });

  // Phase 0 Security Baseline Middleware
  router.use(requestIdMiddleware());
  router.use(securityHeadersMiddleware(config.NODE_ENV === 'production'));
  router.use(corsAllowlistMiddleware(allowedOrigins));
  router.use(
    createRateLimiter({
      windowMs: options.rateLimitWindowMs ?? 60_000,
      maxRequests: options.rateLimitMaxRequests ?? 120,
      keyPrefix: 'api-v1',
    }),
  );

  // Stricter rate limit on authentication endpoints
  const authRateLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 30,
    keyPrefix: 'auth-v1',
  });

  // GET /api/v1/auth/delivery-status — Read-only email/SMS OTP provider readiness (zero secrets)
  router.get('/auth/delivery-status', (_req, res) => {
    return res.status(200).json(authService.getDeliveryStatus());
  });

  // POST /api/v1/auth/otp/request — Step 1: Send real 6-digit OTP to Email inbox or Mobile SMS (never returned in HTTP response)
  router.post('/auth/otp/request', authRateLimiter, async (req, res) => {
    const parsed = otpRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendApiError(res, 400, 'VALIDATION_ERROR', 'Enter a valid email address or mobile number.', req.requestId);
    }

    const result = await authService.requestSignupOtp(parsed.data.identifier);
    if (!result.ok) {
      if (result.code === 'OTP_COOLDOWN' && result.retryAfterSeconds) {
        res.setHeader('Retry-After', String(result.retryAfterSeconds));
      }
      const status =
        result.code === 'ALREADY_REGISTERED'
          ? 409
          : result.code === 'OTP_COOLDOWN'
            ? 429
            : result.code === 'EMAIL_PROVIDER_NOT_CONFIGURED' || result.code === 'SMS_PROVIDER_NOT_CONFIGURED'
              ? 503
              : result.code === 'DELIVERY_FAILED'
                ? 502
                : 400;
      return sendApiError(
        res,
        status,
        result.code,
        result.error,
        req.requestId,
        result.requiredEnv ? { requiredEnv: result.requiredEnv } : undefined,
      );
    }

    return res.status(200).json({
      identifier: result.identifier,
      displayIdentifier: result.displayIdentifier,
      channel: result.channel,
      expiresInSeconds: result.expiresInSeconds,
      cooldownSeconds: result.cooldownSeconds,
      deliveryProvider: result.deliveryProvider,
      message: result.message,
    });
  });

  // POST /api/v1/auth/otp/verify — Step 2: Verify 6-digit OTP & receive single-use registration ticket
  router.post('/auth/otp/verify', authRateLimiter, (req, res) => {
    const parsed = otpVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      return sendApiError(res, 400, 'VALIDATION_ERROR', 'Enter a valid identifier and 6-digit verification code.', req.requestId);
    }

    const result = authService.verifySignupOtp(parsed.data.identifier, parsed.data.code);
    if (!result.ok) {
      const status = result.code === 'OTP_LOCKED' ? 429 : 400;
      return sendApiError(res, status, result.code, result.error, req.requestId);
    }

    return res.status(200).json({
      verificationToken: result.verificationToken,
      identifier: result.identifier,
      displayIdentifier: result.displayIdentifier,
      channel: result.channel,
    });
  });

  // POST /api/v1/auth/register — Step 3: Set password after OTP verification & issue Bearer session
  router.post('/auth/register', authRateLimiter, async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendApiError(
        res,
        400,
        'VALIDATION_ERROR',
        'Password must be at least 8 characters and include a letter and a number.',
        req.requestId,
      );
    }

    const result = await authService.completeRegistration(parsed.data);
    if (!result.ok) {
      const status = result.code === 'ALREADY_REGISTERED' ? 409 : 400;
      return sendApiError(res, status, result.code, result.error, req.requestId);
    }

    return res.status(201).json({
      token: result.token,
      user: result.user,
    });
  });

  // POST /api/v1/auth/login — Returning sign-in with verified email/mobile + password
  router.post('/auth/login', authRateLimiter, async (req, res) => {
    const parsed = passwordLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendApiError(res, 400, 'VALIDATION_ERROR', 'Enter your email or mobile number and password.', req.requestId);
    }

    const result = await authService.loginWithPassword(parsed.data.identifier, parsed.data.password);
    if (!result.ok) {
      return sendApiError(res, 401, result.code, result.error, req.requestId);
    }

    return res.status(200).json({
      token: result.token,
      user: result.user,
    });
  });

  // GET /api/v1/auth/me — Verify active Bearer session token
  router.get('/auth/me', (req, res) => {
    const authHeader = req.header('authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const user = authService.verifySession(token);
    if (!user) {
      return sendApiError(res, 401, 'UNAUTHORIZED', 'Active session required.', req.requestId);
    }
    return res.status(200).json({ user });
  });

  // POST /api/v1/auth/logout — Revoke active Bearer session token
  router.post('/auth/logout', (req, res) => {
    const authHeader = req.header('authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (token) authService.revokeSession(token);
    return res.status(200).json({ ok: true });
  });

  // GET /api/v1/health — Honest integration boundary & service status (zero secrets leaked)
  router.get('/health', (req, res) => {
    res.json({
      service: 'COLLABRY Modular Monolith API',
      apiVersion: 'v1',
      phase: 'Phase 0 — Engineering Foundation',
      requestId: req.requestId,
      timestamp: new Date().toISOString(),
      integrations: getIntegrationStatuses(config),
    });
  });

  // GET /api/v1/openapi.json — OpenAPI 3.1.0 machine-readable specification
  router.get('/openapi.json', (_req, res) => {
    res.json(buildOpenApiSpec());
  });

  // POST /api/v1/calls/token — Domain 10 LiveKit token issuance boundary
  router.post('/calls/token', (req, res) => {
    const parsed = callTokenSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendApiError(res, 400, 'VALIDATION_ERROR', 'Invalid call session request payload.', req.requestId);
    }

    const descriptor = livekit.issueCallSessionDescriptor(parsed.data);
    return res.status(200).json(descriptor);
  });

  // POST /api/v1/storage/presign — Domain 17 private object storage boundary + magic-byte validation
  router.post('/storage/presign', (req, res) => {
    const parsed = presignUploadSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendApiError(res, 400, 'VALIDATION_ERROR', 'Invalid media presign request payload.', req.requestId);
    }

    const result = r2Storage.requestPrivatePresignedUpload(parsed.data);
    if ('error' in result) {
      return sendApiError(res, 400, 'INVALID_FILE_SIGNATURE', result.error, req.requestId);
    }

    if (!result.configured) {
      return res.status(503).json({
        error: {
          code: 'CONFIGURATION_REQUIRED',
          message: result.message,
          requestId: req.requestId,
          details: {
            verifiedMime: result.verifiedMime,
            requiredEnv: result.requiredEnv,
          },
        },
      });
    }

    return res.status(200).json(result);
  });

  // POST /api/v1/integrations/github/webhook — Domain 22 HMAC-SHA256 verification + replay protection
  router.post('/integrations/github/webhook', (req, res) => {
    const secret = config.GITHUB_WEBHOOK_SECRET;
    if (!secret) {
      return sendApiError(
        res,
        503,
        'CONFIGURATION_REQUIRED',
        'GITHUB_WEBHOOK_SECRET is not configured. Rejecting unsigned webhook.',
        req.requestId,
      );
    }

    const deliveryId = req.header('x-github-delivery');
    const signatureHeader = req.header('x-hub-signature-256');
    if (!deliveryId || !signatureHeader) {
      return sendApiError(
        res,
        401,
        'UNAUTHORIZED_WEBHOOK',
        'Missing GitHub signature or delivery identifier.',
        req.requestId,
      );
    }

    if (processedWebhookDeliveries.has(deliveryId)) {
      return sendApiError(
        res,
        409,
        'REPLAY_DETECTED',
        'Webhook delivery ID has already been processed.',
        req.requestId,
      );
    }

    const rawBody = JSON.stringify(req.body ?? {});
    const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    const expectedBuf = Buffer.from(expected, 'utf8');
    const providedBuf = Buffer.from(signatureHeader, 'utf8');

    if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
      return sendApiError(
        res,
        401,
        'INVALID_SIGNATURE',
        'Webhook HMAC signature verification failed.',
        req.requestId,
      );
    }

    processedWebhookDeliveries.add(deliveryId);
    if (processedWebhookDeliveries.size > 2000) {
      const oldest = processedWebhookDeliveries.values().next().value;
      if (oldest) processedWebhookDeliveries.delete(oldest);
    }

    return res.status(202).json({ accepted: true, deliveryId, requestId: req.requestId });
  });

  // Catch-all for unknown /api/v1 routes
  router.use((req, res) => {
    sendApiError(res, 404, 'NOT_FOUND', 'API v1 route not found.', req.requestId);
  });

  // Non-leaking error handler + Sentry hook
  router.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
    sentry.captureException(err, { requestId: req.requestId, route: req.path });
    apiErrorHandler()(err, req, res, next);
  });

  return router;
}
