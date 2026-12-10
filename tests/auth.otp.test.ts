import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AuthService,
  parseAndNormalizeIdentifier,
  validatePasswordStrength,
} from '../server/modules/authService.ts';
import {
  buildOtpEmailContent,
  buildOtpSmsContent,
  buildTwilioSmsPayload,
  createOtpDeliveryProvider,
  escapeHtml,
  type OtpDeliveryProvider,
  type OtpDispatchPayload,
} from '../server/integrations/otpDelivery.ts';
import { loadServerConfig } from '../server/config.ts';

function createMockDeliverySpy(): {
  provider: OtpDeliveryProvider;
  sent: OtpDispatchPayload[];
} {
  const sent: OtpDispatchPayload[] = [];
  const provider: OtpDeliveryProvider = {
    getStatus() {
      return {
        emailConfigured: true,
        emailProvider: 'SMTP',
        smsConfigured: true,
        smsProvider: 'TWILIO',
      };
    },
    async sendOtp(payload) {
      sent.push(payload);
      return {
        ok: true,
        provider: payload.channel === 'EMAIL' ? 'SMTP' : 'TWILIO',
      };
    },
  };
  return { provider, sent };
}

test('Identifier parser normalizes email addresses and mobile phone numbers accurately', () => {
  const email = parseAndNormalizeIdentifier('  Maya.Chen@Example.COM ');
  assert.equal(email.ok, true);
  if (email.ok) {
    assert.equal(email.channel, 'EMAIL');
    assert.equal(email.identifier, 'maya.chen@example.com');
  }

  const phone = parseAndNormalizeIdentifier('+91 98765-43210');
  assert.equal(phone.ok, true);
  if (phone.ok) {
    assert.equal(phone.channel, 'PHONE');
    assert.equal(phone.identifier, '+919876543210');
  }

  const invalid = parseAndNormalizeIdentifier('not-valid');
  assert.equal(invalid.ok, false);
});

test('Password strength validator enforces min 8 chars with letter and number', () => {
  assert.equal(validatePasswordStrength('short1').ok, false);
  assert.equal(validatePasswordStrength('onlyletters').ok, false);
  assert.equal(validatePasswordStrength('12345678').ok, false);
  assert.equal(validatePasswordStrength('Collabry2026').ok, true);
});

test('Unconfigured OTP delivery refuses honestly and never returns an OTP in the response', async () => {
  const unconfigured = createOtpDeliveryProvider(loadServerConfig({ NODE_ENV: 'test' }));
  assert.equal(unconfigured.getStatus().emailConfigured, false);
  assert.equal(unconfigured.getStatus().smsConfigured, false);

  const auth = new AuthService({ storeFilePath: null, deliveryProvider: unconfigured });

  const emailRes = await auth.requestSignupOtp('user@collabry.dev');
  assert.equal(emailRes.ok, false);
  assert.equal(!emailRes.ok ? emailRes.code : '', 'EMAIL_PROVIDER_NOT_CONFIGURED');
  assert.equal('previewOtp' in emailRes, false);

  const smsRes = await auth.requestSignupOtp('+91 98765 43210');
  assert.equal(smsRes.ok, false);
  assert.equal(!smsRes.ok ? smsRes.code : '', 'SMS_PROVIDER_NOT_CONFIGURED');
  assert.equal('previewOtp' in smsRes, false);
});

test('First-time email OTP dispatches via email provider only (zero HTTP leakage) -> verify -> password -> returning login', async () => {
  const spy = createMockDeliverySpy();
  const auth = new AuthService({
    storeFilePath: null,
    deliveryProvider: spy.provider,
    otpCooldownMs: 30_000,
  });

  // 1. Request OTP — sent exclusively to email provider, never returned in response
  const req = await auth.requestSignupOtp('alex.rivera@collabry.dev');
  assert.equal(req.ok, true);
  assert.equal('previewOtp' in req, false);
  assert.equal(spy.sent.length, 1);
  assert.equal(spy.sent[0].channel, 'EMAIL');
  assert.equal(spy.sent[0].recipient, 'alex.rivera@collabry.dev');
  assert.match(spy.sent[0].code, /^[0-9]{6}$/);
  assert.equal(JSON.stringify(req).includes(spy.sent[0].code), false);

  // Rapid resend is rejected by 30s cooldown
  const cooldownHit = await auth.requestSignupOtp('alex.rivera@collabry.dev');
  assert.equal(cooldownHit.ok, false);
  assert.equal(!cooldownHit.ok ? cooldownHit.code : '', 'OTP_COOLDOWN');

  const deliveredCode = spy.sent[0].code;

  // 2. Wrong OTP fails
  const wrong = auth.verifySignupOtp('alex.rivera@collabry.dev', deliveredCode === '000000' ? '111111' : '000000');
  assert.equal(wrong.ok, false);

  // 3. Correct OTP from email inbox issues single-use verification ticket
  const verified = auth.verifySignupOtp('alex.rivera@collabry.dev', deliveredCode);
  assert.equal(verified.ok, true);

  // OTP cannot be replayed
  const replay = auth.verifySignupOtp('alex.rivera@collabry.dev', deliveredCode);
  assert.equal(replay.ok, false);

  // 4. Create password & account
  const reg = await auth.completeRegistration({
    verificationToken: verified.ok ? verified.verificationToken : '',
    password: 'BuilderPass99',
    fullName: 'Alex Rivera',
  });
  assert.equal(reg.ok, true);
  assert.ok(reg.ok && reg.token.length >= 32);
  assert.equal(reg.ok ? reg.user.fullName : '', 'Alex Rivera');

  // Session verifies and revokes cleanly
  const sessionUser = auth.verifySession(reg.ok ? reg.token : '');
  assert.equal(sessionUser?.identifier, 'alex.rivera@collabry.dev');
  auth.revokeSession(reg.ok ? reg.token : '');
  assert.equal(auth.verifySession(reg.ok ? reg.token : ''), null);

  // 5. Subsequent password login succeeds with case-insensitive email and fails with wrong password
  const badLogin = await auth.loginWithPassword('alex.rivera@collabry.dev', 'WrongPass99');
  assert.equal(badLogin.ok, false);

  const goodLogin = await auth.loginWithPassword('ALEX.RIVERA@collabry.dev', 'BuilderPass99');
  assert.equal(goodLogin.ok, true);
  assert.equal(goodLogin.ok ? goodLogin.user.fullName : '', 'Alex Rivera');

  // Re-requesting signup OTP for already registered account is blocked
  const dup = await auth.requestSignupOtp('alex.rivera@collabry.dev');
  assert.equal(dup.ok, false);
  assert.equal(!dup.ok ? dup.code : '', 'ALREADY_REGISTERED');
});

test('First-time mobile number OTP dispatches via SMS provider -> password creation -> formatted phone login', async () => {
  const spy = createMockDeliverySpy();
  const auth = new AuthService({
    storeFilePath: null,
    deliveryProvider: spy.provider,
    otpCooldownMs: 0,
  });

  const req = await auth.requestSignupOtp('+91 98765 43210');
  assert.equal(req.ok, true);
  assert.equal(req.ok ? req.channel : '', 'PHONE');
  assert.equal(spy.sent.length, 1);
  assert.equal(spy.sent[0].recipient, '+919876543210');

  const verified = auth.verifySignupOtp('+919876543210', spy.sent[0].code);
  assert.equal(verified.ok, true);

  const reg = await auth.completeRegistration({
    verificationToken: verified.ok ? verified.verificationToken : '',
    password: 'PhoneUser42',
    fullName: 'Priya Nair',
  });
  assert.equal(reg.ok, true);

  // Subsequent login with differently formatted spacing/dashes still matches normalized phone
  const login = await auth.loginWithPassword('+91-98765-43210', 'PhoneUser42');
  assert.equal(login.ok, true);
  assert.equal(login.ok ? login.user.fullName : '', 'Priya Nair');
});

test('OTP locks out after 5 consecutive incorrect attempts', async () => {
  const spy = createMockDeliverySpy();
  const auth = new AuthService({
    storeFilePath: null,
    deliveryProvider: spy.provider,
    otpCooldownMs: 0,
  });

  const req = await auth.requestSignupOtp('lockout@collabry.dev');
  assert.equal(req.ok, true);
  const realCode = spy.sent[0].code;
  const badCode = realCode === '111111' ? '222222' : '111111';

  for (let i = 0; i < 4; i++) {
    const attempt = auth.verifySignupOtp('lockout@collabry.dev', badCode);
    assert.equal(attempt.ok, false);
    assert.equal(!attempt.ok ? attempt.code : '', 'OTP_INVALID');
  }
  const fifth = auth.verifySignupOtp('lockout@collabry.dev', badCode);
  assert.equal(fifth.ok, false);
  assert.equal(!fifth.ok ? fifth.code : '', 'OTP_LOCKED');

  // Even the real code is now rejected because challenge was cleared
  const afterLock = auth.verifySignupOtp('lockout@collabry.dev', realCode);
  assert.equal(afterLock.ok, false);
});

test('OTP email and SMS templates format and escape safely', () => {
  assert.equal(escapeHtml('<script>"&\''), '&lt;script&gt;&quot;&amp;&#39;');
  const email = buildOtpEmailContent('482910', 5);
  assert.ok(email.subject.includes('482910'));
  assert.ok(email.text.includes('482910'));
  assert.ok(email.html.includes('482910'));
  assert.ok(email.html.includes('5 minutes'));

  const sms = buildOtpSmsContent(' 482910 ', 5);
  assert.ok(sms.includes('482910'));
  assert.ok(sms.includes('5 minutes'));
  assert.ok(buildOtpSmsContent('482910', 0).includes('1 minutes'));
  assert.ok(buildOtpSmsContent('482910', Number.NaN).includes('5 minutes'));

  const twilioPayload = buildTwilioSmsPayload({
    to: '+91 (98765)-43210',
    from: '+1 (500) 555-0006',
    code: ' 482910 ',
    expiresInMinutes: 5,
  });
  assert.equal(twilioPayload.get('To'), '+919876543210');
  assert.equal(twilioPayload.get('From'), '+15005550006');
  assert.equal(twilioPayload.get('Body'), sms);

  assert.throws(() =>
    buildTwilioSmsPayload({
      to: 'invalid',
      from: '+15005550006',
      code: '482910',
      expiresInMinutes: 5,
    }),
  );
  assert.throws(() =>
    buildTwilioSmsPayload({
      to: '+919876543210',
      from: '+',
      code: '482910',
      expiresInMinutes: 5,
    }),
  );
});

test('SMTP, Resend, and Twilio OTP delivery adapters dispatch real payloads and handle upstream failures cleanly', async () => {
  // 1. SMTP adapter
  const sentEmails: Array<{ from: string; to: string; subject: string; text: string; html: string }> = [];
  const smtpConfig = loadServerConfig({
    NODE_ENV: 'test',
    SMTP_HOST: 'smtp.gmail.com',
    SMTP_PORT: '465',
    SMTP_SECURE: 'true',
    SMTP_USER: 'mailer@collabry.dev',
    SMTP_PASS: 'app-password-secret',
    SMTP_FROM: 'COLLABRY <mailer@collabry.dev>',
  });
  const smtpProvider = createOtpDeliveryProvider(smtpConfig, {
    smtpTransporter: {
      async sendMail(mail) {
        sentEmails.push(mail);
      },
    },
  });
  assert.deepEqual(smtpProvider.getStatus(), {
    emailConfigured: true,
    emailProvider: 'SMTP',
    smsConfigured: false,
    smsProvider: null,
  });
  const smtpResult = await smtpProvider.sendOtp({
    channel: 'EMAIL',
    recipient: 'recipient@example.com',
    code: '654321',
    expiresInMinutes: 5,
  });
  assert.deepEqual(smtpResult, { ok: true, provider: 'SMTP' });
  assert.equal(sentEmails.length, 1);
  assert.equal(sentEmails[0].to, 'recipient@example.com');
  assert.equal(sentEmails[0].from, 'COLLABRY <mailer@collabry.dev>');
  assert.ok(sentEmails[0].html.includes('654321'));

  const failingSmtp = createOtpDeliveryProvider(smtpConfig, {
    smtpTransporter: {
      async sendMail() {
        throw new Error('EAUTH 535 bad credentials');
      },
    },
  });
  const smtpFailure = await failingSmtp.sendOtp({
    channel: 'EMAIL',
    recipient: 'recipient@example.com',
    code: '654321',
    expiresInMinutes: 5,
  });
  assert.equal(smtpFailure.ok, false);
  assert.equal(!smtpFailure.ok ? smtpFailure.code : '', 'DELIVERY_FAILED');
  assert.equal(JSON.stringify(smtpFailure).includes('app-password-secret'), false);

  // 2. Resend REST API adapter
  const resendCalls: Array<{ url: string; init?: RequestInit }> = [];
  const resendConfig = loadServerConfig({
    NODE_ENV: 'test',
    RESEND_API_KEY: 're_live_test_key',
    OTP_EMAIL_FROM: 'COLLABRY <no-reply@collabry.app>',
  });
  const resendProvider = createOtpDeliveryProvider(resendConfig, {
    fetchImpl: (async (url: string | URL | Request, init?: RequestInit) => {
      resendCalls.push({ url: String(url), init });
      return new Response(JSON.stringify({ id: 'email_123' }), { status: 200 });
    }) as typeof fetch,
  });
  assert.equal(resendProvider.getStatus().emailProvider, 'RESEND');
  const resendOk = await resendProvider.sendOtp({
    channel: 'EMAIL',
    recipient: 'builder@example.com',
    code: '908172',
    expiresInMinutes: 5,
  });
  assert.deepEqual(resendOk, { ok: true, provider: 'RESEND' });
  assert.equal(resendCalls[0].url, 'https://api.resend.com/emails');
  const resendHeaders = resendCalls[0].init?.headers as Record<string, string>;
  assert.equal(resendHeaders.Authorization, 'Bearer re_live_test_key');
  const resendBody = JSON.parse(String(resendCalls[0].init?.body)) as { to: string[]; subject: string };
  assert.deepEqual(resendBody.to, ['builder@example.com']);
  assert.ok(resendBody.subject.includes('908172'));

  // 3. Twilio SMS REST API adapter
  const twilioCalls: Array<{ url: string; init?: RequestInit }> = [];
  const twilioConfig = loadServerConfig({
    NODE_ENV: 'test',
    TWILIO_ACCOUNT_SID: 'AC1234567890',
    TWILIO_AUTH_TOKEN: 'twilio_secret_token',
    TWILIO_FROM_NUMBER: '+15005550006',
  });
  const twilioProvider = createOtpDeliveryProvider(twilioConfig, {
    fetchImpl: (async (url: string | URL | Request, init?: RequestInit) => {
      twilioCalls.push({ url: String(url), init });
      return new Response(JSON.stringify({ sid: 'SM123' }), { status: 201 });
    }) as typeof fetch,
  });
  assert.equal(twilioProvider.getStatus().smsProvider, 'TWILIO');
  const twilioOk = await twilioProvider.sendOtp({
    channel: 'PHONE',
    recipient: '+919876543210',
    code: '314159',
    expiresInMinutes: 5,
  });
  assert.deepEqual(twilioOk, { ok: true, provider: 'TWILIO' });
  assert.equal(
    twilioCalls[0].url,
    'https://api.twilio.com/2010-04-01/Accounts/AC1234567890/Messages.json',
  );
  const twilioHeaders = twilioCalls[0].init?.headers as Record<string, string>;
  assert.ok(twilioHeaders.Authorization.startsWith('Basic '));
  const form = new URLSearchParams(String(twilioCalls[0].init?.body));
  assert.equal(form.get('To'), '+919876543210');
  assert.equal(form.get('From'), '+15005550006');
  assert.ok(form.get('Body')?.includes('314159'));

  // Upstream rejection surfaces DELIVERY_FAILED cleanly
  const twilioFailing = createOtpDeliveryProvider(twilioConfig, {
    fetchImpl: (async () => new Response('invalid recipient', { status: 400 })) as typeof fetch,
  });
  const twilioFailRes = await twilioFailing.sendOtp({
    channel: 'PHONE',
    recipient: '+919876543210',
    code: '314159',
    expiresInMinutes: 5,
  });
  assert.equal(twilioFailRes.ok, false);
  assert.equal(!twilioFailRes.ok ? twilioFailRes.code : '', 'DELIVERY_FAILED');
});

test('Express /api/v1/auth endpoints dispatch real OTPs without HTTP leakage, enforce cooldown, and document OpenAPI', async () => {
  const { default: http } = await import('node:http');
  const { default: express } = await import('express');
  const { createApiRouter } = await import('../server/modules/apiRouter.ts');
  const spy = createMockDeliverySpy();
  const authService = new AuthService({
    storeFilePath: null,
    deliveryProvider: spy.provider,
    otpCooldownMs: 30_000,
  });

  const app = express();
  app.use(express.json());
  app.use(
    '/api/v1',
    createApiRouter({
      config: loadServerConfig({ NODE_ENV: 'test' }),
      authService,
    }),
  );

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}/api/v1`;

  try {
    // 1. Delivery status reports configured providers cleanly
    const statusRes = await fetch(`${baseUrl}/auth/delivery-status`);
    assert.equal(statusRes.status, 200);
    const statusJson = (await statusRes.json()) as { emailConfigured: boolean; smsConfigured: boolean };
    assert.equal(statusJson.emailConfigured, true);
    assert.equal(statusJson.smsConfigured, true);

    // 2. Request OTP — zero OTP leakage in HTTP JSON body
    const reqRes = await fetch(`${baseUrl}/auth/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'http.tester@collabry.dev' }),
    });
    assert.equal(reqRes.status, 200);
    const reqText = await reqRes.text();
    assert.equal(spy.sent.length, 1);
    assert.equal(reqText.includes(spy.sent[0].code), false);
    assert.equal(reqText.includes('previewOtp'), false);

    // 3. Immediate duplicate request hits 429 cooldown with Retry-After header
    const cooldownRes = await fetch(`${baseUrl}/auth/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'http.tester@collabry.dev' }),
    });
    assert.equal(cooldownRes.status, 429);
    assert.ok(Number(cooldownRes.headers.get('retry-after')) >= 1);

    // 4. Verify OTP -> Register -> Verify /auth/me -> Logout
    const verifyRes = await fetch(`${baseUrl}/auth/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'http.tester@collabry.dev', code: spy.sent[0].code }),
    });
    assert.equal(verifyRes.status, 200);
    const verifyJson = (await verifyRes.json()) as { verificationToken: string };

    const regRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        verificationToken: verifyJson.verificationToken,
        fullName: 'HTTP Tester',
        password: 'SecurePassword99',
      }),
    });
    assert.equal(regRes.status, 201);
    const regJson = (await regRes.json()) as { token: string; user: { fullName: string } };
    assert.equal(regJson.user.fullName, 'HTTP Tester');

    const meRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${regJson.token}` },
    });
    assert.equal(meRes.status, 200);

    const logoutRes = await fetch(`${baseUrl}/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${regJson.token}` },
    });
    assert.equal(logoutRes.status, 200);

    const meAfterLogout = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${regJson.token}` },
    });
    assert.equal(meAfterLogout.status, 401);

    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'http.tester@collabry.dev',
        password: 'SecurePassword99',
      }),
    });
    assert.equal(loginRes.status, 200);

    // 5. OpenAPI spec documents the auth delivery endpoints and component schemas
    const openApiRes = await fetch(`${baseUrl}/openapi.json`);
    assert.equal(openApiRes.status, 200);
    const spec = (await openApiRes.json()) as {
      paths: Record<string, unknown>;
      components: { schemas: Record<string, unknown> };
    };
    assert.ok('/auth/delivery-status' in spec.paths);
    assert.ok('/auth/otp/request' in spec.paths);
    assert.ok('/auth/otp/verify' in spec.paths);
    assert.ok('/auth/register' in spec.paths);
    assert.ok('/auth/login' in spec.paths);
    assert.ok('OtpDeliveryStatus' in spec.components.schemas);
    assert.ok('OtpRequestInput' in spec.components.schemas);
    assert.ok('OtpRequestResponse' in spec.components.schemas);
    assert.ok('OtpVerifyInput' in spec.components.schemas);
    assert.ok('OtpVerifyResponse' in spec.components.schemas);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});

test('Profile handle and portfolio slug derive from the active user name or identifier', async () => {
  const { deriveUsernameHandle, derivePortfolioSlug } = await import('../src/domain/profileIdentity.ts');
  const { SEED_PROFILES } = await import('../src/data/seedData.ts');

  assert.equal(deriveUsernameHandle('ghost', 'ghost@example.com'), 'ghost');
  assert.equal(derivePortfolioSlug('ghost', 'ghost@example.com'), 'ghost');
  assert.equal(deriveUsernameHandle('Aarav Mehta', '+919876543210'), 'aarav_mehta');
  assert.equal(derivePortfolioSlug('Aarav Mehta', '+919876543210'), 'aarav-mehta');
  assert.equal(deriveUsernameHandle('', '+91 98765 43210'), 'member_3210');
  assert.equal(derivePortfolioSlug('', 'dev.ops@studio.io'), 'dev-ops');

  // Ensure no hardcoded personal handle leaks into default seed profiles
  for (const profile of SEED_PROFILES) {
    assert.equal(profile.username.toLowerCase().includes('mehebub'), false);
    assert.equal(profile.portfolioSlug.toLowerCase().includes('mehebub'), false);
    assert.equal(profile.fullName.toLowerCase().includes('mehebub'), false);
  }
});
