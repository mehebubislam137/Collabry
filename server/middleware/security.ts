import crypto from 'crypto';
import type { ErrorRequestHandler, NextFunction, Request, RequestHandler, Response } from 'express';
import { logger, type StructuredLogger } from '../logger.ts';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    requestId?: string;
    details?: unknown;
  };
}

export function sendApiError(
  res: Response,
  status: number,
  code: string,
  message: string,
  requestId?: string,
  details?: unknown,
): Response<ApiErrorEnvelope> {
  return res.status(status).json({
    error: {
      code,
      message,
      ...(requestId ? { requestId } : {}),
      ...(details !== undefined ? { details } : {}),
    },
  });
}

export function requestIdMiddleware(): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const incoming = req.header('x-request-id');
    const safeIncoming = incoming && /^[A-Za-z0-9._-]{8,64}$/.test(incoming) ? incoming : undefined;
    const requestId = safeIncoming ?? crypto.randomUUID();
    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    next();
  };
}

export function securityHeadersMiddleware(isProduction = process.env.NODE_ENV === 'production'): RequestHandler {
  return (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    if (isProduction) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    // Intentionally omit X-Frame-Options: DENY so AI Studio preview iframe remains functional.
    next();
  };
}

export function isOriginAllowed(origin: string, allowedOrigins: string[]): boolean {
  if (allowedOrigins.includes(origin)) return true;
  try {
    const parsed = new URL(origin);
    // Allow AI Studio preview origins hosted on Cloud Run (.run.app) over HTTPS
    if (parsed.protocol === 'https:' && parsed.hostname.endsWith('.run.app')) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function corsAllowlistMiddleware(allowedOrigins: string[]): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const origin = req.header('origin');
    if (!origin) {
      return next();
    }

    if (!isOriginAllowed(origin, allowedOrigins)) {
      return sendApiError(res, 403, 'CORS_ORIGIN_FORBIDDEN', 'Origin is not permitted by CORS policy.', req.requestId);
    }

    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Request-Id');

    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    return next();
  };
}

export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix?: string;
}

export function createRateLimiter(options: RateLimitOptions): RequestHandler {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  const prefix = options.keyPrefix ?? 'global';

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${prefix}:${clientIp}`;

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + options.windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(0, options.maxRequests - bucket.count);
    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));

    // Opportunistic cleanup to bound memory
    if (buckets.size > 5000) {
      for (const [k, v] of buckets.entries()) {
        if (v.resetAt <= now) buckets.delete(k);
      }
    }

    if (bucket.count > options.maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return sendApiError(
        res,
        429,
        'RATE_LIMIT_EXCEEDED',
        'Too many requests. Please retry after the rate-limit window resets.',
        req.requestId,
      );
    }

    return next();
  };
}

export function apiErrorHandler(log: StructuredLogger = logger): ErrorRequestHandler {
  return (err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const isPayloadTooLarge =
      typeof err === 'object' && err !== null && 'type' in err && (err as { type?: string }).type === 'entity.too.large';
    const isMalformedJson =
      err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400;

    if (isPayloadTooLarge) {
      return sendApiError(res, 413, 'PAYLOAD_TOO_LARGE', 'Request body exceeds the 256 KB limit.', req.requestId);
    }

    if (isMalformedJson) {
      return sendApiError(res, 400, 'INVALID_JSON', 'Malformed JSON request payload.', req.requestId);
    }

    log.error(
      'Unhandled API error',
      {
        path: req.path,
        method: req.method,
        error: err instanceof Error ? { name: err.name, message: err.message } : 'UnknownError',
      },
      req.requestId,
    );

    return sendApiError(
      res,
      500,
      'INTERNAL_SERVER_ERROR',
      'An unexpected server error occurred. Please reference your request ID when reporting this issue.',
      req.requestId,
    );
  };
}
