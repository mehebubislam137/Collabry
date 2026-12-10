import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AuthService,
  parseAndNormalizeIdentifier,
  validatePasswordStrength,
} from '../server/modules/authService.ts';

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

test('First-time email OTP verification -> password creation -> returning password login', async () => {
  const auth = new AuthService({ storeFilePath: null, exposePreviewOtp: true });

  // 1. Request OTP
  const req = auth.requestSignupOtp('alex.rivera@collabry.dev');
  assert.equal(req.ok, true);
  assert.ok(req.ok && req.previewOtp && /^[0-9]{6}$/.test(req.previewOtp));

  // 2. Wrong OTP fails
  const wrong = auth.verifySignupOtp('alex.rivera@collabry.dev', '000000');
  assert.equal(wrong.ok, false);

  // 3. Correct OTP issues single-use verification ticket
  const verified = auth.verifySignupOtp('alex.rivera@collabry.dev', req.ok ? req.previewOtp! : '');
  assert.equal(verified.ok, true);

  // OTP cannot be replayed
  const replay = auth.verifySignupOtp('alex.rivera@collabry.dev', req.ok ? req.previewOtp! : '');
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
  const dup = auth.requestSignupOtp('alex.rivera@collabry.dev');
  assert.equal(dup.ok, false);
  assert.equal(!dup.ok ? dup.code : '', 'ALREADY_REGISTERED');
});

test('First-time mobile number OTP verification -> password creation -> formatted phone login', async () => {
  const auth = new AuthService({ storeFilePath: null, exposePreviewOtp: true });

  const req = auth.requestSignupOtp('+91 98765 43210');
  assert.equal(req.ok, true);
  assert.equal(req.ok ? req.channel : '', 'PHONE');

  const verified = auth.verifySignupOtp('+919876543210', req.ok ? req.previewOtp! : '');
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

test('OTP locks out after 5 consecutive incorrect attempts', () => {
  const auth = new AuthService({ storeFilePath: null, exposePreviewOtp: true });
  const req = auth.requestSignupOtp('lockout@collabry.dev');
  assert.equal(req.ok, true);
  const badCode = req.ok && req.previewOtp === '111111' ? '222222' : '111111';

  for (let i = 0; i < 4; i++) {
    const attempt = auth.verifySignupOtp('lockout@collabry.dev', badCode);
    assert.equal(attempt.ok, false);
    assert.equal(!attempt.ok ? attempt.code : '', 'OTP_INVALID');
  }
  const fifth = auth.verifySignupOtp('lockout@collabry.dev', badCode);
  assert.equal(fifth.ok, false);
  assert.equal(!fifth.ok ? fifth.code : '', 'OTP_LOCKED');

  // Even the real code is now rejected because challenge was cleared
  const afterLock = auth.verifySignupOtp('lockout@collabry.dev', req.ok ? req.previewOtp! : '');
  assert.equal(afterLock.ok, false);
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

