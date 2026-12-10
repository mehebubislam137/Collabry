import { z } from 'zod';

const PLACEHOLDER_PATTERN = /^(MY_|YOUR_|CHANGE_ME|REPLACE_ME|PLACEHOLDER|TODO|""|'')/i;

const optionalNonEmpty = z
  .string()
  .optional()
  .transform((val) => {
    if (!val) return undefined;
    const trimmed = val.trim();
    if (trimmed.length === 0 || PLACEHOLDER_PATTERN.test(trimmed)) return undefined;
    return trimmed;
  });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  APP_URL: optionalNonEmpty,
  CORS_ALLOWED_ORIGINS: optionalNonEmpty,

  // Target PostgreSQL / Prisma (Neon)
  DATABASE_URL: optionalNonEmpty,
  NEON_POSTGRES_HOST: optionalNonEmpty,
  NEON_POSTGRES_USER: optionalNonEmpty,
  NEON_POSTGRES_PASSWORD: optionalNonEmpty,
  NEON_POSTGRES_DB: optionalNonEmpty,

  // Better Auth
  BETTER_AUTH_SECRET: optionalNonEmpty,
  BETTER_AUTH_URL: optionalNonEmpty,

  // Cloudflare R2 Private Object Storage
  R2_ACCOUNT_ID: optionalNonEmpty,
  R2_ACCESS_KEY_ID: optionalNonEmpty,
  R2_SECRET_ACCESS_KEY: optionalNonEmpty,
  R2_BUCKET_NAME: optionalNonEmpty,

  // LiveKit
  LIVEKIT_URL: optionalNonEmpty,
  LIVEKIT_API_KEY: optionalNonEmpty,
  LIVEKIT_API_SECRET: optionalNonEmpty,

  // GitHub App
  GITHUB_APP_ID: optionalNonEmpty,
  GITHUB_WEBHOOK_SECRET: optionalNonEmpty,
  GITHUB_CLIENT_ID: optionalNonEmpty,
  GITHUB_CLIENT_SECRET: optionalNonEmpty,

  // Sentry
  SENTRY_DSN: optionalNonEmpty,

  // Real Email OTP Delivery (SMTP or Resend)
  SMTP_HOST: optionalNonEmpty,
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  SMTP_SECURE: z
    .string()
    .optional()
    .transform((v) => (v ? v.trim().toLowerCase() === 'true' : undefined)),
  SMTP_USER: optionalNonEmpty,
  SMTP_PASS: optionalNonEmpty,
  SMTP_FROM: optionalNonEmpty,
  RESEND_API_KEY: optionalNonEmpty,
  OTP_EMAIL_FROM: optionalNonEmpty,

  // Real SMS OTP Delivery (Twilio)
  TWILIO_ACCOUNT_SID: optionalNonEmpty,
  TWILIO_AUTH_TOKEN: optionalNonEmpty,
  TWILIO_FROM_NUMBER: optionalNonEmpty,
});

export type ServerConfig = z.infer<typeof envSchema>;

export function loadServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  return parsed.data;
}

export function getAllowedCorsOrigins(config: ServerConfig): string[] {
  const origins = new Set<string>(['http://localhost:3000', 'http://127.0.0.1:3000']);

  if (config.APP_URL) {
    try {
      origins.add(new URL(config.APP_URL).origin);
    } catch {
      // Ignore placeholder values such as MY_APP_URL
    }
  }

  if (config.CORS_ALLOWED_ORIGINS) {
    for (const raw of config.CORS_ALLOWED_ORIGINS.split(',')) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      try {
        origins.add(new URL(trimmed).origin);
      } catch {
        // Ignore malformed entries rather than widening CORS
      }
    }
  }

  return Array.from(origins);
}

export interface IntegrationStatus {
  status: 'ACTIVE' | 'CONFIGURED' | 'REQUIRES_CONFIGURATION';
  mode?: string;
  requiredEnv?: string[];
  note?: string;
}

export function getIntegrationStatuses(config: ServerConfig): Record<string, IntegrationStatus> {
  const hasPostgres = Boolean(config.DATABASE_URL || config.NEON_POSTGRES_HOST);
  const hasBetterAuth = Boolean(config.BETTER_AUTH_SECRET && config.BETTER_AUTH_URL);
  const hasR2 = Boolean(
    config.R2_ACCOUNT_ID && config.R2_ACCESS_KEY_ID && config.R2_SECRET_ACCESS_KEY && config.R2_BUCKET_NAME,
  );
  const hasLiveKit = Boolean(config.LIVEKIT_URL && config.LIVEKIT_API_KEY && config.LIVEKIT_API_SECRET);
  const hasGitHub = Boolean(config.GITHUB_APP_ID && config.GITHUB_WEBHOOK_SECRET);
  const hasSentry = Boolean(config.SENTRY_DSN);
  const hasSmtp = Boolean(config.SMTP_HOST && config.SMTP_USER && config.SMTP_PASS);
  const hasResend = Boolean(config.RESEND_API_KEY && (config.OTP_EMAIL_FROM || config.SMTP_FROM));
  const hasTwilio = Boolean(
    config.TWILIO_ACCOUNT_SID && config.TWILIO_AUTH_TOKEN && config.TWILIO_FROM_NUMBER,
  );

  return {
    firestorePersistence: {
      status: 'CONFIGURED',
      mode: 'Firebase Firestore Enterprise + Auth (active sandbox persistence)',
    },
    realtimeSocketIO: {
      status: 'ACTIVE',
      mode: 'Socket.IO WebSocket / Polling gateway on Port 3000',
    },
    emailOtpDelivery: {
      status: hasSmtp || hasResend ? 'ACTIVE' : 'REQUIRES_CONFIGURATION',
      mode: hasSmtp ? 'SMTP (Nodemailer)' : hasResend ? 'Resend Transactional Email API' : undefined,
      requiredEnv: ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'],
      note: 'Sends real 6-digit OTP verification emails directly to the user inbox via SMTP or Resend.',
    },
    smsOtpDelivery: {
      status: hasTwilio ? 'ACTIVE' : 'REQUIRES_CONFIGURATION',
      mode: hasTwilio ? 'Twilio SMS API' : undefined,
      requiredEnv: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_FROM_NUMBER'],
      note: 'Sends real 6-digit OTP verification SMS messages to verified mobile numbers.',
    },
    neonPostgresPrisma: {
      status: hasPostgres ? 'CONFIGURED' : 'REQUIRES_CONFIGURATION',
      requiredEnv: ['DATABASE_URL', 'NEON_POSTGRES_HOST', 'NEON_POSTGRES_USER', 'NEON_POSTGRES_PASSWORD', 'NEON_POSTGRES_DB'],
      note: '24-domain Prisma schema + ScheduledJob + MediaAsset authored in /prisma/schema.prisma.',
    },
    betterAuth: {
      status: hasBetterAuth ? 'CONFIGURED' : 'REQUIRES_CONFIGURATION',
      requiredEnv: ['BETTER_AUTH_SECRET', 'BETTER_AUTH_URL'],
      note: 'Target auth layer for NestJS/Next.js/Expo; see ADR-004.',
    },
    postgresJobScheduler: {
      status: hasPostgres ? 'CONFIGURED' : 'REQUIRES_CONFIGURATION',
      requiredEnv: ['DATABASE_URL'],
      note: 'Postgres-backed transactional outbox + ScheduledJob contract (ADR-002).',
    },
    r2PrivateStorage: {
      status: hasR2 ? 'CONFIGURED' : 'REQUIRES_CONFIGURATION',
      requiredEnv: ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_NAME'],
      note: 'Inactive per user preference until configured; magic-byte file signature validator active.',
    },
    livekitCalling: {
      status: hasLiveKit ? 'CONFIGURED' : 'REQUIRES_CONFIGURATION',
      requiredEnv: ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET'],
    },
    githubAppSync: {
      status: hasGitHub ? 'CONFIGURED' : 'REQUIRES_CONFIGURATION',
      requiredEnv: ['GITHUB_APP_ID', 'GITHUB_WEBHOOK_SECRET', 'GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET'],
    },
    sentryMonitoring: {
      status: hasSentry ? 'CONFIGURED' : 'REQUIRES_CONFIGURATION',
      requiredEnv: ['SENTRY_DSN'],
    },
  };
}
