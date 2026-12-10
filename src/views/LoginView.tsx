import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Monitor,
  Moon,
  Phone,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { useCollabry, type ThemePreference } from '../context/CollabryContext';
import { BrandMark, Button, Card, Field, Input, StateBanner } from '../components/ui';
import { apiUrl, clientEnv } from '@lib/env';
import { APP_METADATA } from '@styles/tokens';

type AuthMode = 'LOGIN' | 'SIGNUP';
type SignupStep = 'IDENTIFIER' | 'OTP' | 'PASSWORD';

export function LoginView() {
  const {
    themePreference,
    setThemePreference,
    loginPromptReason,
    signInWithGoogle,
    completeVerifiedAuthSession,
    enterGuestPostsOnly,
  } = useCollabry();

  const [mode, setMode] = useState<AuthMode>('LOGIN');
  const [googleLoading, setGoogleLoading] = useState(false);

  // Returning Login state (Email or Mobile + Password)
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  // First-time Sign Up state (Step 1: Email/Mobile -> Step 2: OTP -> Step 3: Create Password)
  const [signupStep, setSignupStep] = useState<SignupStep>('IDENTIFIER');
  const [signupIdentifier, setSignupIdentifier] = useState('');
  const [verifiedDisplayIdentifier, setVerifiedDisplayIdentifier] = useState('');
  const [verifiedChannel, setVerifiedChannel] = useState<'EMAIL' | 'PHONE'>('EMAIL');
  const [deliveryMessage, setDeliveryMessage] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [otpCode, setOtpCode] = useState('');
  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [signupError, setSignupError] = useState<string | null>(null);
  const [providerConfigMissing, setProviderConfigMissing] = useState(false);
  const [alreadyRegisteredHint, setAlreadyRegisteredHint] = useState(false);
  const [signupSubmitting, setSignupSubmitting] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const switchMode = (next: AuthMode, prefillIdentifier?: string) => {
    setMode(next);
    setLoginError(null);
    setSignupError(null);
    setProviderConfigMissing(false);
    setAlreadyRegisteredHint(false);
    if (next === 'LOGIN' && prefillIdentifier) {
      setLoginIdentifier(prefillIdentifier);
    }
    if (next === 'SIGNUP' && prefillIdentifier) {
      setSignupIdentifier(prefillIdentifier);
      setSignupStep('IDENTIFIER');
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } finally {
      setGoogleLoading(false);
    }
  };

  // Returning user login with Email or Phone + Password
  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginIdentifier.trim() || !loginPassword) {
      setLoginError('Enter your email or mobile number and password.');
      return;
    }
    setLoginError(null);
    setLoginSubmitting(true);
    try {
      const res = await fetch(apiUrl('/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: loginIdentifier.trim(),
          password: loginPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data?.error?.message || 'Invalid email/mobile number or password.');
        return;
      }
      completeVerifiedAuthSession({
        token: data.token,
        identifier: data.user.identifier,
        displayIdentifier: data.user.displayIdentifier,
        channel: data.user.channel,
        fullName: data.user.fullName,
      });
    } catch {
      setLoginError('Could not connect to the authentication server. Please try again.');
    } finally {
      setLoginSubmitting(false);
    }
  };

  // First-time Step 1: Send real 6-digit OTP to Email inbox or Mobile SMS
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = signupIdentifier.trim();
    if (!cleaned) {
      setSignupError('Enter your email address or mobile number.');
      return;
    }
    setSignupError(null);
    setProviderConfigMissing(false);
    setAlreadyRegisteredHint(false);
    setSignupSubmitting(true);
    try {
      const res = await fetch(apiUrl('/auth/otp/request'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: cleaned }),
      });
      const data = await res.json();
      if (!res.ok) {
        const errCode = data?.error?.code;
        setSignupError(data?.error?.message || 'Unable to send OTP right now.');
        if (errCode === 'ALREADY_REGISTERED') {
          setAlreadyRegisteredHint(true);
        }
        if (errCode === 'EMAIL_PROVIDER_NOT_CONFIGURED' || errCode === 'SMS_PROVIDER_NOT_CONFIGURED') {
          setProviderConfigMissing(true);
        }
        return;
      }
      setVerifiedDisplayIdentifier(data.displayIdentifier || cleaned);
      setVerifiedChannel(data.channel || 'EMAIL');
      setDeliveryMessage(
        data.message ||
          (data.channel === 'PHONE'
            ? `Verification code sent via SMS to ${data.displayIdentifier || cleaned}.`
            : `Verification code sent to ${data.displayIdentifier || cleaned}. Check your inbox and spam folder.`),
      );
      setResendCooldown(typeof data.cooldownSeconds === 'number' ? data.cooldownSeconds : 30);
      setOtpCode('');
      setSignupStep('OTP');
    } catch {
      setSignupError('Could not reach the server to send an OTP.');
    } finally {
      setSignupSubmitting(false);
    }
  };

  // First-time Step 2: Verify 6-digit OTP
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedOtp = otpCode.trim();
    if (!/^[0-9]{6}$/.test(cleanedOtp)) {
      setSignupError('Enter the 6-digit verification code.');
      return;
    }
    setSignupError(null);
    setSignupSubmitting(true);
    try {
      const res = await fetch(apiUrl('/auth/otp/verify'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: signupIdentifier.trim(),
          code: cleanedOtp,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSignupError(data?.error?.message || 'Incorrect verification code.');
        return;
      }
      setVerificationToken(data.verificationToken);
      setVerifiedDisplayIdentifier(data.displayIdentifier || signupIdentifier.trim());
      setVerifiedChannel(data.channel || verifiedChannel);
      setSignupStep('PASSWORD');
    } catch {
      setSignupError('Could not verify OTP right now.');
    } finally {
      setSignupSubmitting(false);
    }
  };

  // First-time Step 3: Create Password & Unlock Profile
  const handleCreatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verificationToken) {
      setSignupError('OTP verification expired. Please verify again.');
      setSignupStep('IDENTIFIER');
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setSignupError('Password must be at least 8 characters with at least one letter and one number.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setSignupError('Passwords do not match.');
      return;
    }

    setSignupError(null);
    setSignupSubmitting(true);
    try {
      const res = await fetch(apiUrl('/auth/register'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verificationToken,
          fullName: fullName.trim() || undefined,
          password: newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSignupError(data?.error?.message || 'Could not create your account.');
        return;
      }
      completeVerifiedAuthSession({
        token: data.token,
        identifier: data.user.identifier,
        displayIdentifier: data.user.displayIdentifier,
        channel: data.user.channel,
        fullName: data.user.fullName,
      });
    } catch {
      setSignupError('Could not complete account setup. Please try again.');
    } finally {
      setSignupSubmitting(false);
    }
  };

  const themeOptions: Array<{
    id: ThemePreference;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }> = [
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'system', label: 'System', icon: Monitor },
  ];

  const stepIndex = signupStep === 'IDENTIFIER' ? 1 : signupStep === 'OTP' ? 2 : 3;

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] flex flex-col">
      {/* Minimal top bar with theme switcher */}
      <header className="h-14 px-4 sm:px-6 flex items-center justify-end">
        <div
          role="group"
          aria-label="Theme preference"
          className="inline-flex items-center p-0.5 rounded-[var(--radius-control)] bg-[var(--muted)] border border-[var(--border)]"
        >
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            const active = themePreference === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setThemePreference(opt.id)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-[12px] font-medium transition-colors ${
                  active
                    ? 'bg-[var(--card)] text-[var(--foreground)] border border-[var(--border)]'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)] border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span className="hidden sm:inline">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Centered, distraction-free authentication card */}
      <main className="flex-1 flex items-center justify-center px-4 pb-12 pt-2">
        <div className="w-full max-w-[420px] space-y-6">
          {/* Brand header */}
          <div className="flex flex-col items-center text-center gap-2.5">
            <BrandMark size={44} />
            <div>
              <h1 className="text-[22px] font-bold tracking-tight text-[var(--foreground)]">
                {clientEnv.appName}
              </h1>
              <p className="text-[13px] text-[var(--muted-foreground)] mt-0.5">
                {APP_METADATA.tagline}
              </p>
            </div>
          </div>

          <Card padding="lg" className="space-y-5">
            {loginPromptReason && (
              <StateBanner tone="info" title="Sign in required" description={loginPromptReason} />
            )}

            {/* Mode Switcher: Returning Password Login vs First-Time OTP Verification */}
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 p-1 rounded-[10px] bg-[var(--muted)] border border-[var(--border)]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'LOGIN'}
                onClick={() => switchMode('LOGIN')}
                className={`min-h-[36px] rounded-[7px] text-[13px] font-medium transition-colors ${
                  mode === 'LOGIN'
                    ? 'bg-[var(--primary)] text-white'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'SIGNUP'}
                onClick={() => switchMode('SIGNUP')}
                className={`min-h-[36px] rounded-[7px] text-[13px] font-medium transition-colors ${
                  mode === 'SIGNUP'
                    ? 'bg-[var(--primary)] text-white'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                }`}
              >
                First-time setup
              </button>
            </div>

            {/* RETURNING USER: EMAIL OR MOBILE + PASSWORD */}
            {mode === 'LOGIN' && (
              <div className="space-y-4">
                <form onSubmit={handlePasswordLogin} className="space-y-4" noValidate>
                  <Field label="Email or mobile number" htmlFor="login-identifier" required>
                    <Input
                      id="login-identifier"
                      type="text"
                      autoComplete="username"
                      value={loginIdentifier}
                      onChange={(e) => {
                        setLoginIdentifier(e.target.value);
                        if (loginError) setLoginError(null);
                      }}
                      placeholder="name@example.com or +91 98765 43210"
                    />
                  </Field>

                  <Field
                    label="Password"
                    htmlFor="login-password"
                    required
                    error={loginError || undefined}
                  >
                    <div className="relative">
                      <Input
                        id="login-password"
                        type={showLoginPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={loginPassword}
                        hasError={Boolean(loginError)}
                        onChange={(e) => {
                          setLoginPassword(e.target.value);
                          if (loginError) setLoginError(null);
                        }}
                        placeholder="Enter your password"
                        className="pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((s) => !s)}
                        aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] hover:text-[var(--foreground)] p-1"
                      >
                        {showLoginPassword ? (
                          <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                        ) : (
                          <Eye className="w-4 h-4" strokeWidth={1.75} />
                        )}
                      </button>
                    </div>
                  </Field>

                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    fullWidth
                    loading={loginSubmitting}
                  >
                    Sign in
                  </Button>
                </form>

                <div className="relative flex items-center">
                  <div className="flex-1 border-t border-[var(--border)]" />
                  <span className="px-3 text-[12px] text-[var(--muted-foreground)]">or</span>
                  <div className="flex-1 border-t border-[var(--border)]" />
                </div>

                <Button
                  variant="secondary"
                  size="md"
                  fullWidth
                  loading={googleLoading}
                  onClick={handleGoogleSignIn}
                >
                  Continue with Google
                </Button>

                <p className="text-center text-[12px] text-[var(--muted-foreground)]">
                  First time signing in?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('SIGNUP', loginIdentifier)}
                    className="font-medium text-[var(--primary-text)] hover:underline"
                  >
                    Verify with OTP &amp; create password
                  </button>
                </p>
              </div>
            )}

            {/* FIRST-TIME SIGN UP: STEP 1 (EMAIL/PHONE) -> STEP 2 (OTP) -> STEP 3 (CREATE PASSWORD) */}
            {mode === 'SIGNUP' && (
              <div className="space-y-4">
                {/* Compact 3-Step Indicator */}
                <div className="flex items-center justify-between text-[11px] font-medium text-[var(--muted-foreground)] px-1">
                  <span className={stepIndex >= 1 ? 'text-[var(--primary-text)] font-semibold' : ''}>
                    1. Email / Mobile
                  </span>
                  <span className="text-[var(--border-strong)]">→</span>
                  <span className={stepIndex >= 2 ? 'text-[var(--primary-text)] font-semibold' : ''}>
                    2. Verify OTP
                  </span>
                  <span className="text-[var(--border-strong)]">→</span>
                  <span className={stepIndex >= 3 ? 'text-[var(--primary-text)] font-semibold' : ''}>
                    3. Create Password
                  </span>
                </div>

                {/* STEP 1: Enter Email or Mobile Number */}
                {signupStep === 'IDENTIFIER' && (
                  <form onSubmit={handleRequestOtp} className="space-y-4" noValidate>
                    <Field
                      label="Email address or mobile number"
                      htmlFor="signup-identifier"
                      required
                      error={!providerConfigMissing ? signupError || undefined : undefined}
                    >
                      <Input
                        id="signup-identifier"
                        type="text"
                        autoComplete="username"
                        value={signupIdentifier}
                        hasError={Boolean(signupError) && !providerConfigMissing}
                        onChange={(e) => {
                          setSignupIdentifier(e.target.value);
                          if (signupError) setSignupError(null);
                          if (alreadyRegisteredHint) setAlreadyRegisteredHint(false);
                          if (providerConfigMissing) setProviderConfigMissing(false);
                        }}
                        placeholder="name@example.com or +91 98765 43210"
                      />
                    </Field>

                    {alreadyRegisteredHint && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        fullWidth
                        onClick={() => switchMode('LOGIN', signupIdentifier)}
                      >
                        Go to password sign in
                      </Button>
                    )}

                    {providerConfigMissing && (
                      <div className="space-y-2.5">
                        <StateBanner
                          tone="warning"
                          title="Email / SMS sender setup required"
                          description={
                            signupError ||
                            'Configure SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS (such as a Gmail App Password) — or RESEND_API_KEY / TWILIO_* — in your server environment settings to send real OTP codes.'
                          }
                        />
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          fullWidth
                          loading={googleLoading}
                          onClick={handleGoogleSignIn}
                        >
                          Continue with Google instead
                        </Button>
                      </div>
                    )}

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      fullWidth
                      loading={signupSubmitting}
                    >
                      Send verification OTP
                    </Button>
                  </form>
                )}

                {/* STEP 2: Verify 6-Digit OTP */}
                {signupStep === 'OTP' && (
                  <form onSubmit={handleVerifyOtp} className="space-y-4" noValidate>
                    <div className="rounded-[10px] border border-[var(--border)] bg-[var(--card-subtle)] p-3 flex items-center justify-between gap-2 text-[12px]">
                      <div className="flex items-center gap-2 min-w-0">
                        {verifiedChannel === 'PHONE' ? (
                          <Phone className="w-4 h-4 text-[var(--primary-text)] shrink-0" strokeWidth={1.75} />
                        ) : (
                          <Mail className="w-4 h-4 text-[var(--primary-text)] shrink-0" strokeWidth={1.75} />
                        )}
                        <span className="truncate font-medium text-[var(--foreground)]">
                          {verifiedDisplayIdentifier}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSignupStep('IDENTIFIER');
                          setSignupError(null);
                        }}
                        className="text-[var(--primary-text)] hover:underline shrink-0 font-medium"
                      >
                        Change
                      </button>
                    </div>

                    <div className="rounded-[10px] border border-[var(--border)] bg-[var(--accent)] px-3.5 py-2.5 flex items-start gap-2.5 text-[12px] text-[var(--accent-foreground)]">
                      <ShieldCheck className="w-4 h-4 text-[var(--primary-text)] shrink-0 mt-0.5" strokeWidth={1.75} />
                      <p className="leading-relaxed">
                        {deliveryMessage ||
                          (verifiedChannel === 'PHONE'
                            ? `We sent a 6-digit verification code via SMS to ${verifiedDisplayIdentifier}.`
                            : `We sent a 6-digit verification code to ${verifiedDisplayIdentifier}. Check your inbox and spam folder.`)}
                      </p>
                    </div>

                    <Field
                      label="6-digit verification code"
                      htmlFor="signup-otp"
                      required
                      error={signupError || undefined}
                    >
                      <Input
                        id="signup-otp"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={otpCode}
                        hasError={Boolean(signupError)}
                        onChange={(e) => {
                          const digitsOnly = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
                          setOtpCode(digitsOnly);
                          if (signupError) setSignupError(null);
                        }}
                        placeholder="000000"
                        className="font-mono tracking-[0.3em] text-center text-[16px]"
                      />
                    </Field>

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      fullWidth
                      loading={signupSubmitting}
                    >
                      Verify OTP
                    </Button>

                    <div className="flex items-center justify-between text-[12px] text-[var(--muted-foreground)]">
                      <button
                        type="button"
                        onClick={() => setSignupStep('IDENTIFIER')}
                        className="inline-flex items-center gap-1 hover:text-[var(--foreground)]"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Back
                      </button>
                      <button
                        type="button"
                        disabled={resendCooldown > 0 || signupSubmitting}
                        onClick={(e) => void handleRequestOtp(e)}
                        className="font-medium text-[var(--primary-text)] hover:underline disabled:opacity-50 disabled:no-underline"
                      >
                        {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}
                      </button>
                    </div>
                  </form>
                )}

                {/* STEP 3: Create Password */}
                {signupStep === 'PASSWORD' && (
                  <form onSubmit={handleCreatePassword} className="space-y-4" noValidate>
                    <div className="rounded-[10px] border border-[var(--border)] bg-[var(--success-subtle)] px-3 py-2 flex items-center gap-2 text-[12px] text-[var(--success-text)]">
                      <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={2} />
                      <span className="truncate font-medium">
                        Verified: {verifiedDisplayIdentifier}
                      </span>
                    </div>

                    <Field label="Full name" htmlFor="signup-fullname">
                      <Input
                        id="signup-fullname"
                        type="text"
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Your name"
                      />
                    </Field>

                    <Field
                      label="Create password"
                      htmlFor="signup-password"
                      required
                      hint="At least 8 characters with a letter and a number."
                    >
                      <div className="relative">
                        <Input
                          id="signup-password"
                          type={showNewPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(e) => {
                            setNewPassword(e.target.value);
                            if (signupError) setSignupError(null);
                          }}
                          placeholder="Create a strong password"
                          className="pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((s) => !s)}
                          aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] hover:text-[var(--foreground)] p-1"
                        >
                          {showNewPassword ? (
                            <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                          ) : (
                            <Eye className="w-4 h-4" strokeWidth={1.75} />
                          )}
                        </button>
                      </div>
                    </Field>

                    <Field
                      label="Confirm password"
                      htmlFor="signup-confirm-password"
                      required
                      error={signupError || undefined}
                    >
                      <Input
                        id="signup-confirm-password"
                        type={showNewPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        hasError={Boolean(signupError)}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (signupError) setSignupError(null);
                        }}
                        placeholder="Re-enter your password"
                      />
                    </Field>

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      fullWidth
                      loading={signupSubmitting}
                    >
                      <KeyRound className="w-4 h-4" strokeWidth={1.75} />
                      Create password &amp; sign in
                    </Button>
                  </form>
                )}
              </div>
            )}

            <div className="pt-3 border-t border-[var(--border)] text-center">
              <button
                type="button"
                onClick={enterGuestPostsOnly}
                className="text-[13px] font-medium text-[var(--primary-text)] hover:underline"
              >
                Browse public feed
              </button>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
