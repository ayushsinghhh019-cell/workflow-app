'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '@/lib/supabase';
import {
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  Zap,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  ArrowLeft,
  AlertCircle,
  Copy,
  Check,
  Users,
} from 'lucide-react';
import { readPendingInviteMeta, type StudyInviteMeta } from '@/lib/study-invite';

const FEATURES = [
  'AI-powered study planner',
  'Focus Duel 1v1 arena',
  'Smart attendance tracker',
  'Error Matrix with OCR',
  'Streak & XP gamification',
];

type AuthMode = 'login' | 'signup' | 'forgot';

function formatAuthError(msg: string): string {
  const lower = msg.toLowerCase();
  if (lower.includes('invalid login credentials') || lower.includes('invalid_credentials')) {
    return 'Incorrect email or password. Double-check your details, reset your password, or use Continue with Google.';
  }
  if (lower.includes('email not confirmed') || lower.includes('email_not_confirmed')) {
    return 'Email verification is pending for this account. Open the verification link in your inbox/spam, resend below, or tap Continue with Google.';
  }
  if (lower.includes('user already registered') || lower.includes('already registered')) {
    return 'An account with this email already exists. Sign in below, resend verification, or use Continue with Google.';
  }
  if (lower.includes('otp_expired') || lower.includes('expired') || lower.includes('invalid token')) {
    return 'That verification or reset link has expired or was already used. Request a fresh link below or use Continue with Google.';
  }
  if (
    lower.includes('over_email_send_rate_limit') ||
    lower.includes('rate limit') ||
    lower.includes('too many requests') ||
    lower.includes('for security purposes')
  ) {
    return 'Too many email requests right now. Use "Continue with Google" above for instant access, or wait a couple of minutes.';
  }
  if (lower.includes('password') && (lower.includes('weak') || lower.includes('at least') || lower.includes('short'))) {
    return 'Password must be at least 6 characters long. Avoid common words like "123456".';
  }
  if (lower.includes('disallowed_useragent')) {
    return 'Google Sign-In is blocked inside this in-app browser. Tap the menu (⋮) → "Open in Chrome/Safari", or sign up with email below.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Network error. Please check your internet connection and try again.';
  }
  return msg;
}

function detectEmbeddedWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /Instagram|FBAN|FBAV|Line\/|MicroMessenger|BytedanceWebview|TikTok|;\s*wv\b/i.test(ua);
}

export default function Auth({
  onAuthSuccess,
  initialNotice,
}: {
  onAuthSuccess: (session: any) => void;
  initialNotice?: string | null;
}) {
  const [mode, setMode]                     = useState<AuthMode>('login');
  const [fullName, setFullName]             = useState('');
  const [email, setEmail]                   = useState('');
  const [password, setPassword]             = useState('');
  const [showPass, setShowPass]             = useState(false);
  const [loading, setLoading]               = useState(false);
  const [googleLoading, setGoogleLoading]   = useState(false);
  const [resending, setResending]           = useState(false);
  const [showResend, setShowResend]         = useState(false);
  const [inAppBrowser, setInAppBrowser]     = useState(false);
  const [copiedUrl, setCopiedUrl]           = useState(false);
  const [pendingInvite, setPendingInvite]   = useState<StudyInviteMeta | null>(null);
  const [error, setError]                   = useState<string | null>(null);
  const [success, setSuccess]               = useState<string | null>(initialNotice || null);

  // Surface URL auth errors if redirected back with one (e.g. expired confirmation link)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    setInAppBrowser(detectEmbeddedWebView());
    setPendingInvite(readPendingInviteMeta());

    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const search = new URLSearchParams(window.location.search);
    const errDesc = hash.get('error_description') || search.get('error_description');
    const errCode = hash.get('error_code') || search.get('error_code') || hash.get('error') || search.get('error');
    if (errDesc || errCode) {
      const rawMsg = errDesc
        ? decodeURIComponent(errDesc.replace(/\+/g, ' '))
        : String(errCode);
      setError(formatAuthError(rawMsg));
      if (String(errCode).includes('otp_expired') || rawMsg.toLowerCase().includes('expired')) {
        setShowResend(true);
      }
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setSuccess(null);
    setShowResend(false);
  };

  const handleCopyBrowserUrl = async () => {
    if (typeof window === 'undefined') return;
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {}
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setSuccess(null);
    setShowResend(false);
    setGoogleLoading(true);
    try {
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
          queryParams: {
            prompt: 'select_account',
          },
        },
      });
      if (oauthErr) throw oauthErr;
    } catch (err: any) {
      setError(formatAuthError(err?.message || 'Could not start Google Sign-In.'));
      setGoogleLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setError('Enter your email address first so we can resend the confirmation link.');
      return;
    }
    setResending(true);
    setError(null);
    try {
      const { error: resendErr } = await supabase.auth.resend({
        type: 'signup',
        email: trimmedEmail,
        options: {
          emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
        },
      });
      if (resendErr) throw resendErr;
      setSuccess(`Confirmation link resent to ${trimmedEmail}. Check your inbox & spam folder (link expires in 1 hour).`);
      setShowResend(false);
    } catch (err: any) {
      setError(formatAuthError(err?.message || 'Could not resend confirmation email.'));
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setShowResend(false);

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = fullName.trim();

    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (mode !== 'forgot' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const { data, error: err } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (err) {
          if (err.message.toLowerCase().includes('email not confirmed')) {
            setShowResend(true);
          }
          throw err;
        }
        if (data.session) {
          onAuthSuccess(data.session);
        } else {
          setError('Sign-in completed, but no active session was returned. Please try again.');
        }
      } else if (mode === 'signup') {
        const { data, error: err } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
            data: trimmedName ? { full_name: trimmedName } : undefined,
          },
        });
        if (err) throw err;

        // Supabase returns identities: [] if user already exists when email confirmation is enabled
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setError('An account with this email already exists. Try Sign In below, resend verification if unverified, or use Continue with Google.');
          setMode('login');
          setShowResend(true);
          return;
        }

        if (data.session) {
          if (trimmedName && data.session.user?.id) {
            try {
              localStorage.setItem(`workflow_name_${data.session.user.id}`, trimmedName);
              localStorage.setItem('workflow_name', trimmedName);
            } catch {}
          }
          onAuthSuccess(data.session);
        } else {
          setSuccess(`Verification email sent to ${trimmedEmail}! Tap the link inside Gmail/inbox (check Spam too) — or use Continue with Google above to enter right away.`);
          setShowResend(true);
        }
      } else {
        const { error: err } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
          redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
        });
        if (err) throw err;
        setSuccess(`Password reset link sent to ${trimmedEmail}. Open it to choose a new password.`);
      }
    } catch (err: any) {
      setError(formatAuthError(err?.message || 'Something went wrong. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const title =
    mode === 'login'
      ? 'Welcome back'
      : mode === 'signup'
      ? 'Create account'
      : 'Reset password';

  const subtitle =
    mode === 'login'
      ? 'Sign in to continue your streak.'
      : mode === 'signup'
      ? 'Join focused students across India.'
      : 'Enter your email and we will send a reset link.';

  return (
    <div
      className="min-h-[100dvh] flex flex-col lg:flex-row overflow-y-auto"
      style={{ background: 'var(--surface-0)' }}
    >
      {/* ── LEFT — Branding Panel ── */}
      <motion.div
        initial={{ opacity: 0, x: -32 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="hidden lg:flex flex-col justify-between w-[46%] p-12 relative overflow-hidden"
        style={{
          backgroundColor: 'var(--surface-1)',
          backgroundImage: 'radial-gradient(circle at 85% 15%, var(--accent-subtle), transparent 55%), radial-gradient(circle, var(--border-subtle) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 24px 24px',
          borderRight: '1px solid var(--border-default)',
        }}
      >
        <div
          className="absolute top-0 right-0 w-96 h-96 rounded-full pointer-events-none"
          style={{
            background: 'radial-gradient(circle, var(--accent-subtle) 0%, transparent 70%)',
            transform: 'translate(30%, -30%)',
          }}
        />
        <div
          className="absolute bottom-0 left-0 w-72 h-72 rounded-full pointer-events-none"
          style={{
            background: 'radial-gradient(circle, rgba(6,182,212,0.07) 0%, transparent 70%)',
            transform: 'translate(-30%, 30%)',
          }}
        />

        {/* Logo */}
        <div className="flex items-center gap-3 relative z-10">
          <img
            src="/logo.png"
            alt="Study Flow AI"
            className="w-10 h-10 rounded-xl object-cover shadow-sm"
          />
          <div>
            <span className="text-base font-bold" style={{ color: 'var(--text-1)' }}>Study Flow AI</span>
            <span
              className="ml-2 text-[10px] font-semibold uppercase tracking-widest px-1.5 py-0.5 rounded"
              style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
            >
              Beta
            </span>
          </div>
        </div>

        {/* Hero text */}
        <div className="relative z-10 space-y-6">
          <div>
            <h2
              className="font-display text-4xl xl:text-[2.65rem] font-bold leading-[1.12]"
              style={{ color: 'var(--text-1)' }}
            >
              Your cognitive<br />
              performance<br />
              <span
                style={{
                  background: 'var(--accent-grad)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text',
                }}
              >
                operating system.
              </span>
            </h2>
            <p className="mt-4 text-base leading-relaxed" style={{ color: 'var(--text-2)' }}>
              Built for JEE, NEET, CBSE &amp; UPSC aspirants who refuse to be average.
            </p>
          </div>

          <ul className="space-y-2.5">
            {FEATURES.map((f, i) => (
              <motion.li
                key={f}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.25 + i * 0.07, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="flex items-center gap-3 text-sm font-medium px-3.5 py-2 rounded-xl border w-fit"
                style={{
                  background: 'var(--surface-2)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-1)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <CheckCircle2 size={15} style={{ color: 'var(--color-success)', flexShrink: 0 }} />
                {f}
              </motion.li>
            ))}
          </ul>
        </div>

        <p className="text-xs relative z-10" style={{ color: 'var(--text-3)' }}>
          &ldquo;Success is the sum of small efforts, repeated day in and day out.&rdquo;
        </p>
      </motion.div>

      {/* ── RIGHT — Auth Form ── */}
      <div className="flex-1 flex items-center justify-center px-5 py-8 sm:p-8 md:p-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[400px]"
        >
          {/* Mobile header */}
          <div className="lg:hidden flex items-center justify-between mb-6">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="Study Flow AI"
                className="w-9 h-9 rounded-xl object-cover shadow-sm"
              />
              <div>
                <span className="font-bold text-sm block leading-tight" style={{ color: 'var(--text-1)' }}>
                  Study Flow AI
                </span>
                <span className="text-[11px]" style={{ color: 'var(--text-3)' }}>
                  Focus Operating System
                </span>
              </div>
            </div>
            <span
              className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full"
              style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
            >
              Beta
            </span>
          </div>

          {mode === 'forgot' && (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold mb-4"
              style={{ color: 'var(--text-2)' }}
            >
              <ArrowLeft size={14} /> Back to Sign In
            </button>
          )}

          {/* Title */}
          <div className="mb-6">
            <h1 className="font-display text-3xl font-bold" style={{ color: 'var(--text-1)' }}>
              {title}
            </h1>
            <p className="text-sm mt-1.5" style={{ color: 'var(--text-3)' }}>
              {subtitle}
            </p>
          </div>

          {/* Batchmate Live Study Invite Banner (when opened via ?room= or ?duel=) */}
          {pendingInvite && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-5 p-3.5 rounded-xl border flex items-start gap-3"
              style={{
                background: 'var(--accent-subtle)',
                borderColor: 'var(--accent-border)',
              }}
            >
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                style={{ background: 'var(--accent)', color: '#fff' }}
              >
                <Users size={15} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--accent)' }}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    {pendingInvite.kind === 'duel' ? '1v1 Focus Duel Invite' : 'Live Study Room Invite'}
                  </span>
                </div>
                <p className="text-xs font-bold mt-0.5" style={{ color: 'var(--text-1)' }}>
                  {pendingInvite.hostName
                    ? `${pendingInvite.hostName} invited you to lock in live`
                    : 'Your study partner invited you to lock in live'}
                </p>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-2)' }}>
                  {[
                    pendingInvite.durationMins ? `${pendingInvite.durationMins}m session` : null,
                    pendingInvite.subject || null,
                    `Room ${pendingInvite.code}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}{' '}
                  — sign in below to join their desk right away.
                </p>
              </div>
            </motion.div>
          )}

          {/* Embedded in-app browser safeguard */}
          {inAppBrowser && mode !== 'forgot' && (
            <div
              className="mb-4 px-3.5 py-2.5 rounded-xl text-xs flex items-start gap-2.5"
              style={{
                background: 'rgba(217,119,6,0.09)',
                color: '#B45309',
                border: '1px solid rgba(217,119,6,0.22)',
              }}
            >
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <div className="flex-1 space-y-1.5">
                <p className="leading-snug font-medium">
                  Opened inside an in-app browser? Tap <strong>⋮ → Open in Chrome/Safari</strong> for instant Google Sign-In, or sign in with email below.
                </p>
                <button
                  type="button"
                  onClick={handleCopyBrowserUrl}
                  className="inline-flex items-center gap-1 font-semibold underline underline-offset-2"
                >
                  {copiedUrl ? <Check size={12} /> : <Copy size={12} />}
                  {copiedUrl ? 'Link copied!' : 'Copy app link'}
                </button>
              </div>
            </div>
          )}

          {/* Error / Success */}
          <AnimatePresence mode="wait">
            {error && (
              <motion.div
                key="error"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="mb-4 px-4 py-3 rounded-xl text-sm font-medium space-y-2"
                style={{
                  background: 'rgba(220,38,38,0.08)',
                  color: 'var(--color-danger)',
                  border: '1px solid rgba(220,38,38,0.20)',
                }}
              >
                <div>{error}</div>
                {showResend && (
                  <button
                    type="button"
                    onClick={handleResendConfirmation}
                    disabled={resending}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold underline underline-offset-2"
                  >
                    <RefreshCw size={12} className={resending ? 'animate-spin' : ''} />
                    {resending ? 'Sending link...' : 'Resend verification email'}
                  </button>
                )}
              </motion.div>
            )}
            {success && (
              <motion.div
                key="success"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="mb-4 px-4 py-3 rounded-xl text-sm font-medium space-y-2"
                style={{
                  background: 'rgba(5,150,105,0.08)',
                  color: 'var(--color-success)',
                  border: '1px solid rgba(5,150,105,0.20)',
                }}
              >
                <div className="flex items-start gap-2">
                  <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                  <span>{success}</span>
                </div>
                {showResend && (
                  <button
                    type="button"
                    onClick={handleResendConfirmation}
                    disabled={resending}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold underline underline-offset-2 pl-6"
                  >
                    <RefreshCw size={12} className={resending ? 'animate-spin' : ''} />
                    {resending ? 'Resending...' : "Didn't receive it? Resend email"}
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* 1-Tap Google OAuth */}
          {mode !== 'forgot' && (
            <div className="mb-5">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleLoading || loading}
                className="w-full h-12 rounded-xl border font-semibold text-sm flex items-center justify-center gap-2.5 transition-all hover:opacity-95 active:scale-[0.99] disabled:opacity-60"
                style={{
                  background: 'var(--surface-2)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-1)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                {googleLoading ? (
                  <>
                    <motion.span
                      animate={{ rotate: 360 }}
                      transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}
                      className="inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full"
                    />
                    Redirecting to Google...
                  </>
                ) : (
                  <>
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                    Continue with Google
                  </>
                )}
              </button>

              <div className="relative my-4 flex items-center">
                <div className="flex-1 border-t" style={{ borderColor: 'var(--border-default)' }} />
                <span className="px-3 text-[11px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
                  or continue with email
                </span>
                <div className="flex-1 border-t" style={{ borderColor: 'var(--border-default)' }} />
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-2)' }}>
                  Full Name <span className="font-normal opacity-60">(optional)</span>
                </label>
                <div className="relative">
                  <User
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: 'var(--text-3)' }}
                  />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Ayush Raj"
                    className="input-premium pl-10 text-base sm:text-sm"
                    autoComplete="name"
                  />
                </div>
              </div>
            )}

            {/* Email */}
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-2)' }}>
                Email
              </label>
              <div className="relative">
                <Mail
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--text-3)' }}
                />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="you@example.com"
                  className="input-premium pl-10 text-base sm:text-sm"
                  autoComplete="email"
                  inputMode="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                />
              </div>
            </div>

            {/* Password */}
            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold" style={{ color: 'var(--text-2)' }}>
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-medium"
                      style={{ color: 'var(--accent)' }}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: 'var(--text-3)' }}
                  />
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="At least 6 characters"
                    className="input-premium pl-10 pr-11 text-base sm:text-sm"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5"
                    style={{ color: 'var(--text-3)' }}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            )}

            {/* Submit */}
            <motion.button
              type="submit"
              disabled={loading}
              whileHover={!loading ? { scale: 1.01 } : {}}
              whileTap={!loading ? { scale: 0.98 } : {}}
              className="btn-primary w-full mt-2"
              style={{ height: 48, fontSize: 15 }}
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <motion.span
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}
                    className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
                  />
                  {mode === 'login'
                    ? 'Signing in...'
                    : mode === 'signup'
                    ? 'Creating account...'
                    : 'Sending link...'}
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  {mode === 'login'
                    ? 'Sign In'
                    : mode === 'signup'
                    ? 'Create Account'
                    : 'Send Reset Link'}
                  <ArrowRight size={15} />
                </span>
              )}
            </motion.button>
          </form>

          {/* Toggle */}
          <div className="mt-6 text-center">
            <span className="text-sm" style={{ color: 'var(--text-3)' }}>
              {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
            </span>
            <button
              type="button"
              onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
              className="text-sm font-semibold"
              style={{ color: 'var(--accent)' }}
            >
              {mode === 'login' ? 'Sign up free' : 'Sign in'}
            </button>
          </div>

          <div className="text-xs text-center mt-6 space-y-2" style={{ color: 'var(--text-3)' }}>
            <p>
              By continuing you agree to our{' '}
              <a href="/terms" className="underline underline-offset-2" style={{ color: 'var(--text-2)' }}>Terms</a>
              {' '}and{' '}
              <a href="/privacy" className="underline underline-offset-2" style={{ color: 'var(--text-2)' }}>Privacy Policy</a>.
            </p>
            <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px]">
              <a href="/pricing" className="underline underline-offset-2" style={{ color: 'var(--text-2)' }}>Pricing (INR)</a>
              <span>·</span>
              <a href="/refunds" className="underline underline-offset-2" style={{ color: 'var(--text-2)' }}>Refund Policy</a>
              <span>·</span>
              <a href="mailto:workflowai070@gmail.com" className="underline underline-offset-2" style={{ color: 'var(--text-2)' }}>Contact Support</a>
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
