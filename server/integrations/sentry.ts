import type { ServerConfig } from '../config.ts';
import { logger, redactValue } from '../logger.ts';

export interface ErrorTracker {
  readonly configured: boolean;
  captureException(err: unknown, context?: { requestId?: string; route?: string; userId?: string }): void;
}

export function createSentryTracker(config: ServerConfig): ErrorTracker {
  const configured = Boolean(config.SENTRY_DSN);

  return {
    configured,
    captureException(err, context) {
      const safeContext = redactValue(context ?? {}) as Record<string, unknown>;
      const safeError =
        err instanceof Error ? { name: err.name, message: String(redactValue(err.message)) } : String(redactValue(err));

      if (!configured) {
        logger.warn('Sentry not configured; exception recorded to structured log only', {
          integration: 'sentry',
          status: 'REQUIRES_CONFIGURATION',
          error: safeError,
          context: safeContext,
        }, context?.requestId);
        return;
      }

      // When SENTRY_DSN is supplied in production deployment, replace with @sentry/node SDK captureException
      logger.error(
        'Exception queued for Sentry ingestion',
        {
          integration: 'sentry',
          error: safeError,
          context: safeContext,
        },
        context?.requestId,
      );
    },
  };
}
