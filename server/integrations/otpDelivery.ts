import nodemailer from 'nodemailer';
import type { ServerConfig } from '../config.ts';

export type OtpDeliveryChannel = 'EMAIL' | 'PHONE';
export type EmailProviderName = 'SMTP' | 'RESEND';
export type SmsProviderName = 'TWILIO';

export interface OtpDispatchPayload {
  channel: OtpDeliveryChannel;
  recipient: string;
  code: string;
  expiresInMinutes: number;
}

export type OtpDispatchResult =
  | {
      ok: true;
      provider: EmailProviderName | SmsProviderName | 'CUSTOM';
    }
  | {
      ok: false;
      code: 'EMAIL_PROVIDER_NOT_CONFIGURED' | 'SMS_PROVIDER_NOT_CONFIGURED' | 'DELIVERY_FAILED';
      error: string;
      requiredEnv?: string[];
    };

export interface OtpDeliveryStatus {
  emailConfigured: boolean;
  emailProvider: EmailProviderName | null;
  smsConfigured: boolean;
  smsProvider: SmsProviderName | null;
}

export interface OtpDeliveryProvider {
  getStatus(): OtpDeliveryStatus;
  sendOtp(payload: OtpDispatchPayload): Promise<OtpDispatchResult>;
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildOtpEmailContent(code: string, expiresInMinutes: number): {
  subject: string;
  text: string;
  html: string;
} {
  const safeCode = escapeHtml(code);
  const safeMins = escapeHtml(String(expiresInMinutes));
  const subject = `${code} is your COLLABRY verification code`;
  const text = [
    'COLLABRY Verification Code',
    '',
    `Your 6-digit verification code is: ${code}`,
    '',
    `This code expires in ${expiresInMinutes} minutes and can only be used once.`,
    'If you did not request this code, you can safely ignore this email.',
  ].join('\n');

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background-color:#F8F7FC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#191526;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;margin:0 auto;background:#FFFFFF;border:1px solid #E7E3EF;border-radius:14px;overflow:hidden;">
      <tr>
        <td style="padding:24px 28px 16px 28px;border-bottom:1px solid #E7E3EF;">
          <div style="font-size:18px;font-weight:700;letter-spacing:-0.02em;color:#7C3AED;">COLLABRY</div>
          <div style="font-size:12px;color:#6B667A;margin-top:2px;">Connect. Collaborate. Grow.</div>
        </td>
      </tr>
      <tr>
        <td style="padding:24px 28px;">
          <p style="margin:0 0 12px 0;font-size:15px;font-weight:600;color:#191526;">Verify your email address</p>
          <p style="margin:0 0 20px 0;font-size:14px;line-height:1.5;color:#6B667A;">
            Enter the 6-digit verification code below to finish setting up your COLLABRY account password.
          </p>
          <div style="background:#F5F3FF;border:1px solid #C4B5FD;border-radius:10px;padding:16px;text-align:center;margin:0 0 20px 0;">
            <span style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:28px;font-weight:700;letter-spacing:0.3em;color:#191526;">${safeCode}</span>
          </div>
          <p style="margin:0 0 8px 0;font-size:13px;color:#6B667A;">
            This code expires in <strong>${safeMins} minutes</strong> and can only be used once.
          </p>
          <p style="margin:0;font-size:12px;color:#6B667A;">
            Never share this code with anyone. If you did not request this verification, you can safely ignore this email.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

const TWILIO_PHONE_RE = /^\+?[0-9]{7,15}$/;

export function sanitizePhoneForTwilio(raw: string): string {
  const trimmed = raw.trim();
  const hasLeadingPlus = trimmed.startsWith('+');
  const digitsOnly = trimmed.replace(/[^0-9]/g, '');
  if (!digitsOnly) return '';
  return hasLeadingPlus ? `+${digitsOnly}` : digitsOnly;
}

export function buildOtpSmsContent(code: string, expiresInMinutes: number): string {
  const safeCode = code.trim();
  const safeMinutes = Number.isFinite(expiresInMinutes)
    ? Math.max(1, Math.round(expiresInMinutes))
    : 5;
  return `Your COLLABRY verification code is ${safeCode}. It expires in ${safeMinutes} minutes. Never share this code.`;
}

export function buildTwilioSmsPayload(input: {
  to: string;
  from: string;
  code: string;
  expiresInMinutes: number;
}): URLSearchParams {
  const to = sanitizePhoneForTwilio(input.to);
  const from = sanitizePhoneForTwilio(input.from);
  if (!TWILIO_PHONE_RE.test(to)) {
    throw new Error('Invalid recipient phone number for SMS OTP delivery.');
  }
  if (!TWILIO_PHONE_RE.test(from)) {
    throw new Error('Invalid sender phone number for SMS OTP delivery.');
  }
  return new URLSearchParams({
    To: to,
    From: from,
    Body: buildOtpSmsContent(input.code, input.expiresInMinutes),
  });
}

export interface SmtpMailSender {
  sendMail(options: {
    from: string;
    to: string;
    subject: string;
    text: string;
    html: string;
  }): Promise<unknown>;
}

export interface OtpDeliveryDependencies {
  fetchImpl?: typeof fetch;
  smtpTransporter?: SmtpMailSender;
  requestTimeoutMs?: number;
}

export function createOtpDeliveryProvider(
  config: ServerConfig,
  deps: OtpDeliveryDependencies = {},
): OtpDeliveryProvider {
  const hasSmtp = Boolean(config.SMTP_HOST && config.SMTP_USER && config.SMTP_PASS);
  const resendFrom = config.OTP_EMAIL_FROM || config.SMTP_FROM;
  const hasResend = Boolean(config.RESEND_API_KEY && resendFrom);
  const hasTwilio = Boolean(
    config.TWILIO_ACCOUNT_SID && config.TWILIO_AUTH_TOKEN && config.TWILIO_FROM_NUMBER,
  );

  const smtpPort = config.SMTP_PORT ?? 587;
  const smtpSecure = config.SMTP_SECURE ?? smtpPort === 465;
  const fetchImpl = deps.fetchImpl ?? fetch;
  const requestTimeoutMs = deps.requestTimeoutMs ?? 12_000;

  const smtpTransporter: SmtpMailSender | null =
    deps.smtpTransporter ??
    (hasSmtp
      ? nodemailer.createTransport({
          host: config.SMTP_HOST,
          port: smtpPort,
          secure: smtpSecure,
          auth: {
            user: config.SMTP_USER,
            pass: config.SMTP_PASS,
          },
          connectionTimeout: 10_000,
          greetingTimeout: 10_000,
          socketTimeout: 15_000,
        })
      : null);

  return {
    getStatus(): OtpDeliveryStatus {
      return {
        emailConfigured: hasSmtp || hasResend,
        emailProvider: hasSmtp ? 'SMTP' : hasResend ? 'RESEND' : null,
        smsConfigured: hasTwilio,
        smsProvider: hasTwilio ? 'TWILIO' : null,
      };
    },

    async sendOtp(payload: OtpDispatchPayload): Promise<OtpDispatchResult> {
      if (payload.channel === 'EMAIL') {
        const emailContent = buildOtpEmailContent(payload.code, payload.expiresInMinutes);

        if (hasSmtp && smtpTransporter && config.SMTP_USER) {
          try {
            const fromAddress = config.SMTP_FROM || `COLLABRY <${config.SMTP_USER}>`;
            await smtpTransporter.sendMail({
              from: fromAddress,
              to: payload.recipient,
              subject: emailContent.subject,
              text: emailContent.text,
              html: emailContent.html,
            });
            return { ok: true, provider: 'SMTP' };
          } catch {
            return {
              ok: false,
              code: 'DELIVERY_FAILED',
              error:
                'Could not send the OTP email via SMTP. Verify your SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS (or Gmail App Password) settings.',
            };
          }
        }

        if (hasResend && config.RESEND_API_KEY && resendFrom) {
          try {
            const response = await fetchImpl('https://api.resend.com/emails', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${config.RESEND_API_KEY}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                from: resendFrom,
                to: [payload.recipient],
                subject: emailContent.subject,
                text: emailContent.text,
                html: emailContent.html,
              }),
              signal: AbortSignal.timeout(requestTimeoutMs),
            });
            if (!response.ok) {
              return {
                ok: false,
                code: 'DELIVERY_FAILED',
                error:
                  'Resend rejected the OTP email request. Verify your RESEND_API_KEY and verified OTP_EMAIL_FROM sender address.',
              };
            }
            return { ok: true, provider: 'RESEND' };
          } catch {
            return {
              ok: false,
              code: 'DELIVERY_FAILED',
              error: 'Could not reach the email delivery service. Please try again.',
            };
          }
        }

        return {
          ok: false,
          code: 'EMAIL_PROVIDER_NOT_CONFIGURED',
          error:
            'Real email OTP delivery is not configured yet. Set SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS (for example a Gmail App Password) — or RESEND_API_KEY and OTP_EMAIL_FROM — in your server environment variables.',
          requiredEnv: ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'],
        };
      }

      // PHONE / SMS channel via Twilio REST API
      if (hasTwilio && config.TWILIO_ACCOUNT_SID && config.TWILIO_AUTH_TOKEN && config.TWILIO_FROM_NUMBER) {
        try {
          const authHeader = Buffer.from(
            `${config.TWILIO_ACCOUNT_SID}:${config.TWILIO_AUTH_TOKEN}`,
          ).toString('base64');
          const formBody = buildTwilioSmsPayload({
            to: payload.recipient,
            from: config.TWILIO_FROM_NUMBER,
            code: payload.code,
            expiresInMinutes: payload.expiresInMinutes,
          });
          const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(config.TWILIO_ACCOUNT_SID)}/Messages.json`;
          const response = await fetchImpl(endpoint, {
            method: 'POST',
            headers: {
              Authorization: `Basic ${authHeader}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: formBody.toString(),
            signal: AbortSignal.timeout(requestTimeoutMs),
          });
          if (!response.ok) {
            return {
              ok: false,
              code: 'DELIVERY_FAILED',
              error:
                'Twilio could not deliver the SMS OTP. Verify your TWILIO_FROM_NUMBER and E.164 mobile number format (e.g. +919876543210).',
            };
          }
          return { ok: true, provider: 'TWILIO' };
        } catch {
          return {
            ok: false,
            code: 'DELIVERY_FAILED',
            error: 'Could not reach the SMS delivery service. Please try again.',
          };
        }
      }

      return {
        ok: false,
        code: 'SMS_PROVIDER_NOT_CONFIGURED',
        error:
          'Real SMS OTP delivery is not configured yet. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER in your server environment variables.',
        requiredEnv: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_FROM_NUMBER'],
      };
    },
  };
}
