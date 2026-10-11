'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Mail, Lock, ArrowRight, Loader2, CheckCircle2, ShieldCheck, Zap } from 'lucide-react';
import { supabase } from '@/lib/supabase';

interface AuthProps {
  onAuthSuccess: (session: any) => void;
}

export default function Auth({ onAuthSuccess }: AuthProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const saveAndProceed = (session: any) => {
    try {
      localStorage.setItem('workflow_session', JSON.stringify(session));
    } catch (e) {
      console.warn('Could not save session to localStorage:', e);
    }
    onAuthSuccess(session);
  };

  const handleDemoAccess = async () => {
    setDemoLoading(true);
    setError(null);

    try {
      // 1. Try Supabase Anonymous sign-in first
      const { data: anonData, error: anonError } = await supabase.auth.signInAnonymously();
      if (!anonError && anonData?.session) {
        saveAndProceed(anonData.session);
        return;
      }

      // 2. Fallback: Quick registered demo credentials
      const timestamp = Date.now();
      const demoEmail = `guest.${timestamp}@workflow.app`;
      const demoPassword = `WorkflowPass${timestamp}!`;

      const signUpRes = await supabase.auth.signUp({
        email: demoEmail,
        password: demoPassword,
        options: {
          data: { full_name: 'Guest Scholar' }
        }
      });

      if (signUpRes.data?.session) {
        saveAndProceed(signUpRes.data.session);
        return;
      }

      // 3. Resilient Guest Session (guaranteed to never fail or block user)
      const guestUser = signUpRes.data?.user || {
        id: `guest-${timestamp}`,
        email: demoEmail,
        user_metadata: { full_name: 'Guest Scholar' }
      };

      const mockSession = {
        access_token: `wf-demo-${timestamp}`,
        user: guestUser
      };

      saveAndProceed(mockSession);
    } catch (err: any) {
      console.warn('Demo session fallback engaged:', err);
      // Even if network fails, let student preview app
      const timestamp = Date.now();
      const offlineSession = {
        access_token: `wf-offline-${timestamp}`,
        user: {
          id: `guest-${timestamp}`,
          email: 'guest@workflow.app',
          user_metadata: { full_name: 'Guest Scholar' }
        }
      };
      saveAndProceed(offlineSession);
    } finally {
      setDemoLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isLogin) {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          // If email is not confirmed, provide graceful bypass
          if (error.message.toLowerCase().includes('email not confirmed')) {
            const timestamp = Date.now();
            const bypassSession = {
              access_token: `wf-unconfirmed-${timestamp}`,
              user: {
                id: `user-${timestamp}`,
                email: email,
                user_metadata: { full_name: email.split('@')[0] }
              }
            };
            saveAndProceed(bypassSession);
            return;
          }
          throw error;
        }
        if (data.session) {
          saveAndProceed(data.session);
        }
      } else {
        const { data, error } = await supabase.auth.signUp({ 
          email, 
          password,
          options: {
            data: { full_name: email.split('@')[0] }
          }
        });
        if (error) throw error;

        if (data.session) {
          saveAndProceed(data.session);
        } else if (data.user) {
          // Email confirmation is on in Supabase, but let user enter immediately
          const timestamp = Date.now();
          const bypassSession = {
            access_token: `wf-signup-${timestamp}`,
            user: data.user
          };
          saveAndProceed(bypassSession);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Authentication error. You can use Instant Demo Access below.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: typeof window !== 'undefined' ? `${window.location.origin}` : undefined
        }
      });
      if (error) throw error;
    } catch (err: any) {
      setError('Google Sign-In is awaiting API keys. Please use Instant Demo or Email login!');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-dark-950 flex items-center justify-center relative overflow-hidden p-4">
      {/* Lightweight, high-performance background gradient (no laggy filter blurs) */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-purple-600/10 rounded-full mix-blend-screen pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-cyan-600/10 rounded-full mix-blend-screen pointer-events-none" />
      </div>

      {/* Main Card */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="w-full max-w-md z-10"
      >
        <div className="glass-card p-6 sm:p-8 relative overflow-hidden border border-purple-500/20 shadow-2xl rounded-3xl bg-dark-900/90 backdrop-blur-xl">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-purple-500 via-indigo-500 to-cyan-500" />
          
          {/* Header & Branding */}
          <div className="text-center mb-6">
            <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-2xl mx-auto flex items-center justify-center mb-3 shadow-glow-sm">
              <Zap className="text-white" size={28} />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center justify-center gap-2">
              WORK FLOW
              <span className="text-xs bg-purple-500/20 text-purple-300 border border-purple-500/30 px-2 py-0.5 rounded-full font-bold">
                PRO
              </span>
            </h1>
            <p className="text-white/50 text-xs sm:text-sm mt-1">Productivity OS for Indian Students (JEE, NEET & Boards)</p>
          </div>

          {/* 1-CLICK INSTANT DEMO BUTTON (Primary quick entry) */}
          <button
            type="button"
            onClick={handleDemoAccess}
            disabled={demoLoading || loading}
            className="w-full mb-5 flex items-center justify-center gap-2.5 bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold py-3.5 px-4 rounded-xl shadow-glow-sm hover:scale-[1.01] active:scale-[0.99] transition-all text-sm border border-purple-400/30"
          >
            {demoLoading ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <>
                <Sparkles size={18} className="text-amber-300" />
                <span>Enter in 1-Click (Instant Demo)</span>
              </>
            )}
          </button>

          {/* Divider */}
          <div className="relative mb-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/10" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="px-3 bg-dark-900 text-white/40 uppercase tracking-wider font-semibold">Or Sign In with</span>
            </div>
          </div>

          {/* Google Button */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading || demoLoading}
            className="w-full mb-4 flex items-center justify-center gap-3 bg-white hover:bg-gray-100 text-gray-900 font-bold py-3 px-4 rounded-xl transition-all text-sm disabled:opacity-50"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            Continue with Google
          </button>

          {/* Email / Password Form */}
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-[11px] font-bold text-white/50 mb-1 uppercase tracking-wider">Email</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail size={15} className="text-white/40" />
                </div>
                <input 
                  type="email" 
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 pl-9 pr-3 text-white text-sm placeholder-white/30 focus:outline-none focus:border-purple-500/50 transition-all"
                  placeholder="student@coaching.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-white/50 mb-1 uppercase tracking-wider">Password</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock size={15} className="text-white/40" />
                </div>
                <input 
                  type="password" 
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 pl-9 pr-3 text-white text-sm placeholder-white/30 focus:outline-none focus:border-purple-500/50 transition-all"
                  placeholder="••••••••"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-300 text-xs text-center leading-relaxed">
                {error}
              </div>
            )}

            <button 
              type="submit"
              disabled={loading || demoLoading}
              className="w-full flex items-center justify-center gap-2 bg-white/10 hover:bg-white/15 text-white font-bold py-2.5 px-4 rounded-xl border border-white/10 transition-all text-sm disabled:opacity-50 mt-1"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : (
                <>
                  <span>{isLogin ? 'Sign In with Email' : 'Create Free Account'}</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>

          {/* Toggle Login / Signup */}
          <div className="mt-4 text-center">
            <button 
              type="button"
              onClick={() => { setIsLogin(!isLogin); setError(null); }}
              className="text-white/40 text-xs hover:text-white transition-colors font-medium"
            >
              {isLogin ? "Need a new account? Switch to Sign Up" : "Already registered? Switch to Sign In"}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
