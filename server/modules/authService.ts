import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { OtpDeliveryProvider, OtpDeliveryStatus } from '../integrations/otpDelivery.ts';

export type IdentifierChannel = 'EMAIL' | 'PHONE';

export interface StoredAuthAccount {
  id: string;
  identifier: string; // normalized lowercase email or canonical phone digits (with optional leading +)
  displayIdentifier: string;
  channel: IdentifierChannel;
  fullName: string;
  passwordSalt: string;
  passwordHash: string; // scrypt hex
  createdAt: string;
}

export interface PublicAuthUser {
  id: string;
  identifier: string;
  displayIdentifier: string;
  channel: IdentifierChannel;
  fullName: string;
  createdAt: string;
}

interface OtpChallengeRecord {
  identifier: string;
  displayIdentifier: string;
  channel: IdentifierChannel;
  codeSalt: string;
  codeHash: string;
  createdAt: number;
  expiresAt: number;
  attempts: number;
}

interface VerificationTicketRecord {
  identifier: string;
  displayIdentifier: string;
  channel: IdentifierChannel;
  expiresAt: number;
}

interface SessionRecord {
  userId: string;
  expiresAt: number;
}

export interface AuthServiceOptions {
  storeFilePath?: string | null; // null disables disk persistence (useful for isolated unit tests)
  deliveryProvider?: OtpDeliveryProvider;
  otpTtlMs?: number;
  otpCooldownMs?: number;
  sessionTtlMs?: number;
}

const DEFAULT_OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const DEFAULT_OTP_COOLDOWN_MS = 30 * 1000; // 30 seconds between resend requests
const VERIFICATION_TICKET_TTL_MS = 15 * 60 * 1000; // 15 minutes
const DEFAULT_SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_OTP_ATTEMPTS = 5;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_DIGITS_RE = /^\+?[0-9]{10,15}$/;

const UNCONFIGURED_DELIVERY_PROVIDER: OtpDeliveryProvider = {
  getStatus(): OtpDeliveryStatus {
    return {
      emailConfigured: false,
      emailProvider: null,
      smsConfigured: false,
      smsProvider: null,
    };
  },
  async sendOtp(payload) {
    if (payload.channel === 'EMAIL') {
      return {
        ok: false,
        code: 'EMAIL_PROVIDER_NOT_CONFIGURED',
        error:
          'Real email OTP delivery is not configured yet. Configure SMTP (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS) or Resend (RESEND_API_KEY, OTP_EMAIL_FROM) on the server.',
        requiredEnv: ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'],
      };
    }
    return {
      ok: false,
      code: 'SMS_PROVIDER_NOT_CONFIGURED',
      error:
        'Real SMS OTP delivery is not configured yet. Configure Twilio (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER) on the server.',
      requiredEnv: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_FROM_NUMBER'],
    };
  },
};

export function parseAndNormalizeIdentifier(
  rawInput: string,
): { ok: true; identifier: string; displayIdentifier: string; channel: IdentifierChannel } | { ok: false; error: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'Enter an email address or mobile number.' };
  }

  if (trimmed.includes('@')) {
    const lower = trimmed.toLowerCase();
    if (!EMAIL_RE.test(lower) || lower.length > 254) {
      return { ok: false, error: 'Enter a valid email address.' };
    }
    return { ok: true, identifier: lower, displayIdentifier: lower, channel: 'EMAIL' };
  }

  // Strip spaces, dashes, dots, parentheses for mobile number normalization
  const cleanedPhone = trimmed.replace(/[\s\-().]/g, '');
  if (!PHONE_DIGITS_RE.test(cleanedPhone)) {
    return {
      ok: false,
      error: 'Enter a valid email address or 10–15 digit mobile number.',
    };
  }
  return {
    ok: true,
    identifier: cleanedPhone,
    displayIdentifier: trimmed,
    channel: 'PHONE',
  };
}

export function validatePasswordStrength(password: string): { ok: true } | { ok: false; error: string } {
  if (typeof password !== 'string' || password.length < 8) {
    return { ok: false, error: 'Password must be at least 8 characters long.' };
  }
  if (password.length > 128) {
    return { ok: false, error: 'Password must be 128 characters or fewer.' };
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return { ok: false, error: 'Password must include at least one letter and one number.' };
  }
  return { ok: true };
}

function hashOtp(code: string, salt: string): string {
  return crypto.createHash('sha256').update(`${salt}:${code}`).digest('hex');
}

function hashPasswordScrypt(password: string, salt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey.toString('hex'));
    });
  });
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function toPublicUser(acc: StoredAuthAccount): PublicAuthUser {
  return {
    id: acc.id,
    identifier: acc.identifier,
    displayIdentifier: acc.displayIdentifier,
    channel: acc.channel,
    fullName: acc.fullName,
    createdAt: acc.createdAt,
  };
}

function deriveDefaultName(identifier: string, channel: IdentifierChannel): string {
  if (channel === 'EMAIL') {
    const local = identifier.split('@')[0] || 'Member';
    return local
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return `Member ${identifier.slice(-4)}`;
}

export class AuthService {
  private readonly accounts = new Map<string, StoredAuthAccount>(); // key = normalized identifier
  private readonly accountsById = new Map<string, StoredAuthAccount>();
  private readonly otpChallenges = new Map<string, OtpChallengeRecord>();
  private readonly verificationTickets = new Map<string, VerificationTicketRecord>();
  private readonly sessions = new Map<string, SessionRecord>();

  private readonly storeFilePath: string | null;
  private readonly deliveryProvider: OtpDeliveryProvider;
  private readonly otpTtlMs: number;
  private readonly otpCooldownMs: number;
  private readonly sessionTtlMs: number;

  constructor(options: AuthServiceOptions = {}) {
    this.deliveryProvider = options.deliveryProvider ?? UNCONFIGURED_DELIVERY_PROVIDER;
    this.otpTtlMs = options.otpTtlMs ?? DEFAULT_OTP_TTL_MS;
    this.otpCooldownMs = options.otpCooldownMs ?? DEFAULT_OTP_COOLDOWN_MS;
    this.sessionTtlMs = options.sessionTtlMs ?? DEFAULT_SESSION_TTL_MS;

    if (options.storeFilePath === null) {
      this.storeFilePath = null;
    } else {
      const baseDir = path.resolve(process.cwd(), '.data');
      const target = path.resolve(options.storeFilePath ?? path.join(baseDir, 'auth-users.json'));
      // Confine persistence strictly inside workspace directory
      const workspaceRoot = path.resolve(process.cwd());
      if (!target.startsWith(workspaceRoot + path.sep)) {
        throw new Error('Auth store path must remain inside the workspace directory.');
      }
      this.storeFilePath = target;
      this.loadAccountsFromDisk();
    }
  }

  getDeliveryStatus(): OtpDeliveryStatus {
    return this.deliveryProvider.getStatus();
  }

  private loadAccountsFromDisk(): void {
    if (!this.storeFilePath) return;
    try {
      if (!fs.existsSync(this.storeFilePath)) return;
      const raw = fs.readFileSync(this.storeFilePath, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return;
      for (const item of parsed) {
        if (
          item &&
          typeof item === 'object' &&
          typeof (item as StoredAuthAccount).id === 'string' &&
          typeof (item as StoredAuthAccount).identifier === 'string' &&
          typeof (item as StoredAuthAccount).passwordHash === 'string' &&
          typeof (item as StoredAuthAccount).passwordSalt === 'string'
        ) {
          const acc = item as StoredAuthAccount;
          this.accounts.set(acc.identifier, acc);
          this.accountsById.set(acc.id, acc);
        }
      }
    } catch {
      // ignore corrupted local cache and start clean
    }
  }

  private persistAccountsToDisk(): void {
    if (!this.storeFilePath) return;
    try {
      const dir = path.dirname(this.storeFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const list = Array.from(this.accounts.values());
      fs.writeFileSync(this.storeFilePath, JSON.stringify(list, null, 2), { mode: 0o600 });
    } catch {
      // non-fatal if filesystem is read-only
    }
  }

  /**
   * Step 1 of first-time sign-in: validate email or phone, reject if already registered,
   * enforce resend cooldown, generate a CSPRNG 6-digit OTP, store only its salted hash,
   * and dispatch the OTP directly to the user's email inbox or mobile phone.
   * Never returns the OTP in the HTTP response.
   */
  async requestSignupOtp(rawIdentifier: string): Promise<
    | {
        ok: true;
        identifier: string;
        displayIdentifier: string;
        channel: IdentifierChannel;
        expiresInSeconds: number;
        cooldownSeconds: number;
        deliveryProvider: string;
        message: string;
      }
    | {
        ok: false;
        code:
          | 'INVALID_IDENTIFIER'
          | 'ALREADY_REGISTERED'
          | 'OTP_COOLDOWN'
          | 'EMAIL_PROVIDER_NOT_CONFIGURED'
          | 'SMS_PROVIDER_NOT_CONFIGURED'
          | 'DELIVERY_FAILED';
        error: string;
        retryAfterSeconds?: number;
        requiredEnv?: string[];
      }
  > {
    const parsed = parseAndNormalizeIdentifier(rawIdentifier);
    if (!parsed.ok) {
      return { ok: false, code: 'INVALID_IDENTIFIER', error: parsed.error };
    }

    if (this.accounts.has(parsed.identifier)) {
      return {
        ok: false,
        code: 'ALREADY_REGISTERED',
        error: 'An account with this email or mobile number already exists. Sign in with your password instead.',
      };
    }

    const existing = this.otpChallenges.get(parsed.identifier);
    if (existing && this.otpCooldownMs > 0) {
      const elapsed = Date.now() - existing.createdAt;
      if (elapsed < this.otpCooldownMs) {
        const retryAfterSeconds = Math.max(1, Math.ceil((this.otpCooldownMs - elapsed) / 1000));
        return {
          ok: false,
          code: 'OTP_COOLDOWN',
          error: `Please wait ${retryAfterSeconds}s before requesting another verification code.`,
          retryAfterSeconds,
        };
      }
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const codeSalt = crypto.randomBytes(16).toString('hex');
    const codeHash = hashOtp(code, codeSalt);
    const expiresInSeconds = Math.round(this.otpTtlMs / 1000);
    const expiresInMinutes = Math.max(1, Math.round(expiresInSeconds / 60));

    const delivery = await this.deliveryProvider.sendOtp({
      channel: parsed.channel,
      recipient: parsed.identifier,
      code,
      expiresInMinutes,
    });

    if (!delivery.ok) {
      return {
        ok: false,
        code: delivery.code,
        error: delivery.error,
        requiredEnv: delivery.requiredEnv,
      };
    }

    const now = Date.now();
    this.otpChallenges.set(parsed.identifier, {
      identifier: parsed.identifier,
      displayIdentifier: parsed.displayIdentifier,
      channel: parsed.channel,
      codeSalt,
      codeHash,
      createdAt: now,
      expiresAt: now + this.otpTtlMs,
      attempts: 0,
    });

    return {
      ok: true,
      identifier: parsed.identifier,
      displayIdentifier: parsed.displayIdentifier,
      channel: parsed.channel,
      expiresInSeconds,
      cooldownSeconds: Math.round(this.otpCooldownMs / 1000),
      deliveryProvider: delivery.provider,
      message:
        parsed.channel === 'EMAIL'
          ? `Verification code sent to ${parsed.displayIdentifier}. Check your inbox (and spam folder).`
          : `Verification code sent via SMS to ${parsed.displayIdentifier}.`,
    };
  }

  /**
   * Step 2 of first-time sign-in: verify the 6-digit OTP and issue a short-lived
   * single-use verification ticket for password creation.
   */
  verifySignupOtp(
    rawIdentifier: string,
    rawCode: string,
  ):
    | {
        ok: true;
        verificationToken: string;
        identifier: string;
        displayIdentifier: string;
        channel: IdentifierChannel;
      }
    | { ok: false; code: 'INVALID_INPUT' | 'OTP_EXPIRED' | 'OTP_LOCKED' | 'OTP_INVALID'; error: string } {
    const parsed = parseAndNormalizeIdentifier(rawIdentifier);
    if (!parsed.ok) {
      return { ok: false, code: 'INVALID_INPUT', error: parsed.error };
    }

    const code = rawCode.trim();
    if (!/^[0-9]{6}$/.test(code)) {
      return { ok: false, code: 'INVALID_INPUT', error: 'Enter the 6-digit verification code.' };
    }

    const challenge = this.otpChallenges.get(parsed.identifier);
    if (!challenge) {
      return {
        ok: false,
        code: 'OTP_EXPIRED',
        error: 'Verification code expired or not found. Please request a new OTP.',
      };
    }

    if (Date.now() > challenge.expiresAt) {
      this.otpChallenges.delete(parsed.identifier);
      return {
        ok: false,
        code: 'OTP_EXPIRED',
        error: 'This verification code has expired. Please request a new OTP.',
      };
    }

    if (challenge.attempts >= MAX_OTP_ATTEMPTS) {
      this.otpChallenges.delete(parsed.identifier);
      return {
        ok: false,
        code: 'OTP_LOCKED',
        error: 'Too many incorrect attempts. Please request a new verification code.',
      };
    }

    const candidateHash = hashOtp(code, challenge.codeSalt);
    if (!timingSafeHexEqual(candidateHash, challenge.codeHash)) {
      challenge.attempts += 1;
      const remaining = Math.max(0, MAX_OTP_ATTEMPTS - challenge.attempts);
      if (remaining === 0) {
        this.otpChallenges.delete(parsed.identifier);
        return {
          ok: false,
          code: 'OTP_LOCKED',
          error: 'Too many incorrect attempts. Please request a new verification code.',
        };
      }
      return {
        ok: false,
        code: 'OTP_INVALID',
        error: `Incorrect verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} left.`,
      };
    }

    // Consume OTP challenge so it cannot be replayed
    this.otpChallenges.delete(parsed.identifier);

    const verificationToken = crypto.randomBytes(24).toString('hex');
    this.verificationTickets.set(verificationToken, {
      identifier: challenge.identifier,
      displayIdentifier: challenge.displayIdentifier,
      channel: challenge.channel,
      expiresAt: Date.now() + VERIFICATION_TICKET_TTL_MS,
    });

    return {
      ok: true,
      verificationToken,
      identifier: challenge.identifier,
      displayIdentifier: challenge.displayIdentifier,
      channel: challenge.channel,
    };
  }

  /**
   * Step 3 of first-time sign-in: consume the OTP verification ticket,
   * hash the chosen password with scrypt + random salt, persist account,
   * and issue a server-side Bearer session token.
   */
  async completeRegistration(input: {
    verificationToken: string;
    password: string;
    fullName?: string;
  }): Promise<
    | { ok: true; token: string; user: PublicAuthUser }
    | { ok: false; code: 'INVALID_TICKET' | 'WEAK_PASSWORD' | 'ALREADY_REGISTERED'; error: string }
  > {
    const ticket = this.verificationTickets.get(input.verificationToken);
    if (!ticket || Date.now() > ticket.expiresAt) {
      this.verificationTickets.delete(input.verificationToken);
      return {
        ok: false,
        code: 'INVALID_TICKET',
        error: 'OTP verification expired. Please verify your email or mobile number again.',
      };
    }

    const pwCheck = validatePasswordStrength(input.password);
    if (!pwCheck.ok) {
      return { ok: false, code: 'WEAK_PASSWORD', error: pwCheck.error };
    }

    if (this.accounts.has(ticket.identifier)) {
      this.verificationTickets.delete(input.verificationToken);
      return {
        ok: false,
        code: 'ALREADY_REGISTERED',
        error: 'This account is already registered. Please sign in with your password.',
      };
    }

    const passwordSalt = crypto.randomBytes(16).toString('hex');
    const passwordHash = await hashPasswordScrypt(input.password, passwordSalt);
    const cleanedName = (input.fullName || '').trim().slice(0, 80);

    const account: StoredAuthAccount = {
      id: `usr_${crypto.randomBytes(8).toString('hex')}`,
      identifier: ticket.identifier,
      displayIdentifier: ticket.displayIdentifier,
      channel: ticket.channel,
      fullName: cleanedName || deriveDefaultName(ticket.identifier, ticket.channel),
      passwordSalt,
      passwordHash,
      createdAt: new Date().toISOString(),
    };

    // Consume single-use verification ticket
    this.verificationTickets.delete(input.verificationToken);

    this.accounts.set(account.identifier, account);
    this.accountsById.set(account.id, account);
    this.persistAccountsToDisk();

    const token = this.createSession(account.id);
    return { ok: true, token, user: toPublicUser(account) };
  }

  /**
   * Subsequent sign-in using verified email or mobile number + password.
   */
  async loginWithPassword(
    rawIdentifier: string,
    password: string,
  ): Promise<
    | { ok: true; token: string; user: PublicAuthUser }
    | { ok: false; code: 'INVALID_CREDENTIALS'; error: string }
  > {
    const parsed = parseAndNormalizeIdentifier(rawIdentifier);
    if (!parsed.ok || typeof password !== 'string' || password.length === 0) {
      return {
        ok: false,
        code: 'INVALID_CREDENTIALS',
        error: 'Invalid email/mobile number or password.',
      };
    }

    const account = this.accounts.get(parsed.identifier);
    if (!account) {
      // Perform dummy scrypt work to mitigate timing-based account enumeration
      await hashPasswordScrypt(password, '00000000000000000000000000000000');
      return {
        ok: false,
        code: 'INVALID_CREDENTIALS',
        error: 'Invalid email/mobile number or password.',
      };
    }

    const candidateHash = await hashPasswordScrypt(password, account.passwordSalt);
    if (!timingSafeHexEqual(candidateHash, account.passwordHash)) {
      return {
        ok: false,
        code: 'INVALID_CREDENTIALS',
        error: 'Invalid email/mobile number or password.',
      };
    }

    const token = this.createSession(account.id);
    return { ok: true, token, user: toPublicUser(account) };
  }

  private createSession(userId: string): string {
    const token = crypto.randomBytes(32).toString('hex');
    this.sessions.set(token, {
      userId,
      expiresAt: Date.now() + this.sessionTtlMs,
    });
    return token;
  }

  verifySession(token: string): PublicAuthUser | null {
    if (!token) return null;
    const session = this.sessions.get(token);
    if (!session) return null;
    if (Date.now() > session.expiresAt) {
      this.sessions.delete(token);
      return null;
    }
    const account = this.accountsById.get(session.userId);
    return account ? toPublicUser(account) : null;
  }

  revokeSession(token: string): void {
    if (token) this.sessions.delete(token);
  }
}
