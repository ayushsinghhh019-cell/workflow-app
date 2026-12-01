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
} from 'lucide-react';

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
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please check your credentials or reset your password.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please verify your email first. Check your inbox (and spam folder) or resend the link below.';
  }
  if (lower.includes('user already registered')) {
    return 'An account with this email already exists. Switch to Sign In instead.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Too many attempts. Please wait a minute and try again.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Network error. Please check your internet connection and try again.';
  }
  return msg;
}

export default function Auth({ onAuthSuccess }: { onAuthSuccess: (session: any) => void }) {
  const [mode, setMode]                     = useState<AuthMode>('login');
  const [fullName, setFullName]             = useState('');
  const [email, setEmail]                   = useState('');
  const [password, setPassword]             = useState('');
  const [showPass, setShowPass]             = useState(false);
  const [loading, setLoading]               = useState(false);
  const [resending, setResending]           = useState(false);
  const [showResend, setShowResend]         = useState(false);
  const [error, setError]                   = useState<string | null>(null);
  const [success, setSuccess]               = useState<string | null>(null);

  // Surface URL auth errors if redirected back with one (e.g. expired confirmation link)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const search = new URLSearchParams(window.location.search);
    const errDesc = hash.get('error_description') || search.get('error_description');
    if (errDesc) {
      setError(formatAuthError(decodeURIComponent(errDesc.replace(/\+/g, ' '))));
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setSuccess(null);
    setShowResend(false);
  };

  const handleResendConfirmation = async () => {
    const trimmedEmail = email.trim();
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
      setSuccess(`Confirmation link resent to ${trimmedEmail}. Check your inbox & spam folder.`);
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

    if (!trimmedEmail) {
      setError('Please enter your email address.');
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
          try {
            localStorage.setItem('workflow_session', JSON.stringify(data.session));
          } catch {}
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

        // Supabase returns identities: [] if user already exists and email confirmation is enabled
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setError('An account with this email already exists. Please sign in instead.');
          setMode('login');
          return;
        }

        if (trimmedName) {
          try {
            localStorage.setItem('workflow_name', trimmedName);
          } catch {}
        }

        if (data.session) {
          try {
            localStorage.setItem('workflow_session', JSON.stringify(data.session));
          } catch {}
          onAuthSuccess(data.session);
        } else {
          setSuccess(`Account created for ${trimmedEmail}! Check your email to verify, then sign in.`);
          setShowResend(true);
        }
      } else {
        const { error: err } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
          redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
        });
        if (err) throw err;
        setSuccess(`Password reset link sent to ${trimmedEmail}. Check your inbox.`);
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
        style={{ background: 'var(--surface-1)', borderRight: '1px solid var(--border-default)' }}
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
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shadow-sm"
            style={{ background: 'var(--accent)' }}
          >
            <Zap size={20} className="text-white" fill="white" />
          </div>
          <div>
            <span className="text-base font-bold" style={{ color: 'var(--text-1)' }}>Work Flow AI</span>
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
              className="text-4xl font-bold leading-[1.15]"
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
            <p className="mt-4 text-base leading-relaxed" style={{ color: 'var(--text-3)' }}>
              Built for JEE, NEET, CBSE &amp; UPSC aspirants who refuse to be average.
            </p>
          </div>

          <ul className="space-y-3">
            {FEATURES.map((f, i) => (
              <motion.li
                key={f}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.25 + i * 0.07, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="flex items-center gap-3 text-sm font-medium"
                style={{ color: 'var(--text-2)' }}
              >
                <CheckCircle2 size={16} style={{ color: 'var(--color-success)', flexShrink: 0 }} />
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
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shadow-sm" style={{ background: 'var(--accent)' }}>
                <Zap size={17} className="text-white" fill="white" />
              </div>
              <div>
                <span className="font-bold text-sm block leading-tight" style={{ color: 'var(--text-1)' }}>
                  Work Flow AI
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
            <h1 className="text-2xl sm:text-[26px] font-bold" style={{ color: 'var(--text-1)' }}>
              {title}
            </h1>
            <p className="text-sm mt-1.5" style={{ color: 'var(--text-3)' }}>
              {subtitle}
            </p>
          </div>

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

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-2)' }}>
                  Full Name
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
                    required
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

          <p className="text-xs text-center mt-6" style={{ color: 'var(--text-3)' }}>
            By continuing you agree to our{' '}
            <a href="/terms" className="underline underline-offset-2" style={{ color: 'var(--text-2)' }}>Terms</a>
            {' '}and{' '}
            <a href="/privacy" className="underline underline-offset-2" style={{ color: 'var(--text-2)' }}>Privacy Policy</a>.
          </p>
        </motion.div>
      </div>
    </div>
  );
}
