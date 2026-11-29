'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '@/lib/supabase';
import { Mail, Lock, Eye, EyeOff, Zap, ArrowRight, CheckCircle2 } from 'lucide-react';

const FEATURES = [
  'AI-powered study planner',
  'Focus Duel 1v1 arena',
  'Smart attendance tracker',
  'Error Matrix with OCR',
  'Streak & XP gamification',
];

export default function Auth({ onAuthSuccess }: { onAuthSuccess: (session: any) => void }) {
  const [isLogin, setIsLogin]       = useState(true);
  const [email, setEmail]           = useState('');
  const [password, setPassword]     = useState('');
  const [showPass, setShowPass]     = useState(false);
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState<string | null>(null);
  const [success, setSuccess]       = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      if (isLogin) {
        const { data, error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
        if (data.session) onAuthSuccess(data.session);
      } else {
        const { error: err } = await supabase.auth.signUp({ email, password });
        if (err) throw err;
        setSuccess('Account created! Check your email to confirm, then sign in.');
      }
    } catch (err: any) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex"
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
        {/* Subtle radial glow — not a blob, just a soft ambient */}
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
              <span style={{
                background: 'var(--accent-grad)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}>
                operating system.
              </span>
            </h2>
            <p className="mt-4 text-base leading-relaxed" style={{ color: 'var(--text-3)' }}>
              Built for JEE, NEET, CBSE & UPSC aspirants who refuse to be average.
            </p>
          </div>

          {/* Feature list */}
          <ul className="space-y-3">
            {FEATURES.map((f, i) => (
              <motion.li
                key={f}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + i * 0.08, duration: 0.4, ease: [0.22,1,0.36,1] }}
                className="flex items-center gap-3 text-sm font-medium"
                style={{ color: 'var(--text-2)' }}
              >
                <CheckCircle2 size={16} style={{ color: 'var(--color-success)', flexShrink: 0 }} />
                {f}
              </motion.li>
            ))}
          </ul>
        </div>

        {/* Footer quote */}
        <p className="text-xs relative z-10" style={{ color: 'var(--text-3)' }}>
          "Success is the sum of small efforts, repeated day in and day out."
        </p>
      </motion.div>

      {/* ── RIGHT — Auth Form ── */}
      <div className="flex-1 flex items-center justify-center p-6 md:p-12">
        <motion.div
          initial={{ opacity: 0, y: 24, filter: 'blur(8px)' }}
          animate={{ opacity: 1, y: 0,  filter: 'blur(0px)' }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
          className="w-full max-w-[380px]"
        >
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center gap-2 mb-8">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'var(--accent)' }}>
              <Zap size={16} className="text-white" fill="white" />
            </div>
            <span className="font-bold text-sm" style={{ color: 'var(--text-1)' }}>Work Flow AI</span>
          </div>

          {/* Title */}
          <div className="mb-7">
            <h1 className="text-2xl font-bold" style={{ color: 'var(--text-1)' }}>
              {isLogin ? 'Welcome back' : 'Create account'}
            </h1>
            <p className="text-sm mt-1.5" style={{ color: 'var(--text-3)' }}>
              {isLogin ? 'Sign in to continue your streak.' : 'Join thousands of focused students.'}
            </p>
          </div>

          {/* Error / Success */}
          <AnimatePresence mode="wait">
            {error && (
              <motion.div
                key="error"
                initial={{ opacity: 0, y: -6, height: 0 }}
                animate={{ opacity: 1, y: 0,  height: 'auto' }}
                exit={{ opacity: 0, y: -6, height: 0 }}
                className="mb-4 px-4 py-3 rounded-xl text-sm font-medium"
                style={{ background: 'rgba(220,38,38,0.08)', color: 'var(--color-danger)', border: '1px solid rgba(220,38,38,0.20)' }}
              >
                {error}
              </motion.div>
            )}
            {success && (
              <motion.div
                key="success"
                initial={{ opacity: 0, y: -6, height: 0 }}
                animate={{ opacity: 1, y: 0,  height: 'auto' }}
                exit={{ opacity: 0, y: -6, height: 0 }}
                className="mb-4 px-4 py-3 rounded-xl text-sm font-medium flex items-center gap-2"
                style={{ background: 'rgba(5,150,105,0.08)', color: 'var(--color-success)', border: '1px solid rgba(5,150,105,0.20)' }}
              >
                <CheckCircle2 size={15} />
                {success}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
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
                  onChange={e => setEmail(e.target.value)}
                  required
                  placeholder="you@example.com"
                  className="input-premium pl-10"
                  autoComplete="email"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-2)' }}>
                Password
              </label>
              <div className="relative">
                <Lock
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--text-3)' }}
                />
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="input-premium pl-10 pr-11"
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  minLength={6}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 p-0.5"
                  style={{ color: 'var(--text-3)' }}
                  tabIndex={-1}
                >
                  {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {/* Submit */}
            <motion.button
              type="submit"
              disabled={loading}
              whileHover={!loading ? { scale: 1.02 } : {}}
              whileTap={!loading ? { scale: 0.98 } : {}}
              className="btn-primary w-full mt-1"
              style={{ height: 48, fontSize: 15 }}
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <motion.span
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}
                    className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
                  />
                  {isLogin ? 'Signing in...' : 'Creating account...'}
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  {isLogin ? 'Sign In' : 'Create Account'}
                  <ArrowRight size={15} />
                </span>
              )}
            </motion.button>
          </form>

          {/* Toggle */}
          <div className="mt-6 text-center">
            <span className="text-sm" style={{ color: 'var(--text-3)' }}>
              {isLogin ? "Don't have an account? " : 'Already have an account? '}
            </span>
            <button
              onClick={() => { setIsLogin(!isLogin); setError(null); setSuccess(null); }}
              className="text-sm font-semibold"
              style={{ color: 'var(--accent)' }}
            >
              {isLogin ? 'Sign up free' : 'Sign in'}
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
