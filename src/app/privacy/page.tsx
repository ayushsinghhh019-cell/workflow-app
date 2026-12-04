import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Shield, Lock, Eye, Trash2, Mail, CheckCircle2, Smartphone } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Privacy Policy — Study Flow AI',
  description: 'Official Privacy Policy, Android Focus Shield Disclosures, and Data Safety Policy for Study Flow AI.',
};

export default function PrivacyPolicy() {
  return (
    <main
      className="min-h-screen py-12 px-4 sm:px-6 lg:px-8"
      style={{ background: 'var(--surface-0)', color: 'var(--text-1)' }}
    >
      <div className="max-w-4xl mx-auto">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-semibold mb-8 transition-opacity hover:opacity-80"
          style={{ color: 'var(--accent)' }}
        >
          <ArrowLeft size={16} />
          Back to Study Flow AI
        </Link>

        {/* Header */}
        <div className="border-b pb-8 mb-8" style={{ borderColor: 'var(--border-default)' }}>
          <div className="flex items-center gap-3 mb-4">
            <img
              src="/logo.png"
              alt="Study Flow AI"
              className="w-10 h-10 rounded-xl object-cover shadow-sm"
            />
            <span
              className="text-xs uppercase font-bold tracking-wider px-3 py-1 rounded-full"
              style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
            >
              Legal &amp; Google Play Compliance
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-2" style={{ color: 'var(--text-1)' }}>
            Privacy Policy
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-3)' }}>
            Last updated: December 4, 2026 • Effective for Study Flow AI Web and Android Focus Shield.
          </p>
        </div>

        {/* Content */}
        <div className="space-y-8 leading-relaxed text-sm sm:text-base" style={{ color: 'var(--text-2)' }}>
          <section className="card p-6">
            <h2 className="text-xl font-bold mb-3 flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
              <Eye size={20} style={{ color: 'var(--accent)' }} /> 1. Overview &amp; Commitment
            </h2>
            <p>
              Study Flow AI (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;the app&rdquo;), built by Ayush Raj, is dedicated to protecting student and user privacy. We build software to support focused learning, not to harvest or monetize personal data. We never sell personal data to advertisers or data brokers.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
              <Lock size={20} style={{ color: 'var(--accent)' }} /> 2. Information We Collect
            </h2>
            <ul className="space-y-3 list-disc pl-5">
              <li>
                <strong style={{ color: 'var(--text-1)' }}>Account Information:</strong> Email address, display name, and Supabase authentication identifier when you sign up or sign in. On Android, authentication tokens are stored locally using Android Keystore <code className="text-xs px-1.5 py-0.5 rounded" style={{ background: 'var(--surface-3)' }}>EncryptedSharedPreferences</code>; plaintext passwords are never saved on device.
              </li>
              <li>
                <strong style={{ color: 'var(--text-1)' }}>Study &amp; Focus Telemetry:</strong> Session subject, optional study goal, planned/actual duration, timestamps, completion status, attendance counts, planner tasks, and Mistake Vault entries created by you.
              </li>
              <li>
                <strong style={{ color: 'var(--text-1)' }}>Uploaded Test Questions:</strong> When you invoke the AI Mistake Scanner, images you explicitly select are processed solely to parse text and explanations.
              </li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
              <Smartphone size={20} style={{ color: 'var(--accent)' }} /> 3. Android Focus Shield Permissions &amp; Data Safety
            </h2>
            <p>
              Focus Shield for Android uses only standard, user-consented permissions and operates strictly with minimal on-device data:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="card p-4">
                <h3 className="font-semibold mb-1" style={{ color: 'var(--text-1)' }}>Do Not Disturb Access</h3>
                <p className="text-xs">
                  <code className="px-1 py-0.5 rounded" style={{ background: 'var(--surface-3)' }}>ACCESS_NOTIFICATION_POLICY</code> — Silences distracting chimes during an active session and automatically restores your exact prior setting when the session ends or is cancelled.
                </p>
              </div>
              <div className="card p-4">
                <h3 className="font-semibold mb-1" style={{ color: 'var(--text-1)' }}>Usage Access (App Guard)</h3>
                <p className="text-xs">
                  <code className="px-1 py-0.5 rounded" style={{ background: 'var(--surface-3)' }}>PACKAGE_USAGE_STATS</code> — Observes foreground package transitions strictly while a study session is active and the screen is on. Your Allowed/Restricted app list stays <strong>100% on your device</strong> and is never uploaded.
                </p>
              </div>
              <div className="card p-4">
                <h3 className="font-semibold mb-1" style={{ color: 'var(--text-1)' }}>Reminder Overlay (Optional)</h3>
                <p className="text-xs">
                  <code className="px-1 py-0.5 rounded" style={{ background: 'var(--surface-3)' }}>SYSTEM_ALERT_WINDOW</code> — Displays a calm &ldquo;Take a breath&rdquo; prompt if you open a restricted app mid-session. Declining degrades safely to a quiet reminder notification.
                </p>
              </div>
              <div className="card p-4">
                <h3 className="font-semibold mb-1" style={{ color: 'var(--text-1)' }}>What We Explicitly Do NOT Collect</h3>
                <p className="text-xs">
                  Focus Shield does <strong>not</strong> use <code className="px-1 py-0.5 rounded" style={{ background: 'var(--surface-3)' }}>AccessibilityService</code>, <code className="px-1 py-0.5 rounded" style={{ background: 'var(--surface-3)' }}>NotificationListenerService</code>, or <code className="px-1 py-0.5 rounded" style={{ background: 'var(--surface-3)' }}>QUERY_ALL_PACKAGES</code>. We never read private messages, screen contents, or upload app inventories. Essential calling, emergency, and settings apps can never be restricted.
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
              <Shield size={20} style={{ color: 'var(--accent)' }} /> 4. AI Processing &amp; Third Parties
            </h2>
            <p>
              Study Flow AI uses Google Gemini API models for AI Tutor clarifications, Mistake Vault explanations, and planner generation. Academic prompts are processed solely to return answers to you and are not sold or shared with third-party data brokers.
            </p>
          </section>

          <section
            className="rounded-2xl p-6 border"
            style={{ background: 'rgba(220, 38, 38, 0.05)', borderColor: 'rgba(220, 38, 38, 0.2)' }}
          >
            <h2 className="text-xl font-bold mb-2 flex items-center gap-2" style={{ color: '#b91c1c' }}>
              <Trash2 size={20} /> 5. Data Retention &amp; Account Deletion
            </h2>
            <p className="text-sm mb-3">
              In compliance with GDPR, CCPA, DPDP, and Google Play Developer Policies:
            </p>
            <ul className="list-disc pl-5 text-xs sm:text-sm space-y-2">
              <li>
                <strong>In-App Deletion:</strong> You can delete your Study Flow AI sessions, mistakes, attendance data, and account records directly from your Profile settings.
              </li>
              <li>
                <strong>Revoking Android Access &amp; Uninstalling:</strong> All Android permissions can be toggled off anytime inside Focus Shield &rarr; Permission Setup or Android App Info, and uninstalling removes all local app data immediately.
              </li>
              <li>
                <strong>Email Erasure Request:</strong> Send an email from your registered address to{' '}
                <a href="mailto:workflowai070@gmail.com" className="font-bold underline" style={{ color: 'var(--text-1)' }}>
                  workflowai070@gmail.com
                </a>{' '}
                with subject <em>&ldquo;Account Deletion Request&rdquo;</em> for complete server erasure within 7 business days.
              </li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
              <Mail size={20} style={{ color: 'var(--accent)' }} /> 6. Contact
            </h2>
            <div className="card p-4 inline-block text-sm">
              <p className="font-bold" style={{ color: 'var(--text-1)' }}>Ayush Raj — Founder &amp; Developer</p>
              <p>
                Email:{' '}
                <a href="mailto:workflowai070@gmail.com" className="underline" style={{ color: 'var(--accent)' }}>
                  workflowai070@gmail.com
                </a>
              </p>
              <p className="text-xs mt-1" style={{ color: 'var(--text-3)' }}>Study Flow AI • Student Focus &amp; Learning Systems</p>
            </div>
          </section>
        </div>

        <div className="border-t mt-12 pt-6 text-center text-xs" style={{ borderColor: 'var(--border-default)', color: 'var(--text-3)' }}>
          © 2026 Study Flow AI. All rights reserved.
        </div>
      </div>
    </main>
  );
}
