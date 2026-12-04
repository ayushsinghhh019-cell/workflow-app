import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, BookOpen } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Terms of Service — Study Flow AI',
  description: 'Official Terms of Service for Study Flow AI web and Android Focus Shield.',
};

export default function TermsOfService() {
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
              className="text-xs uppercase font-bold tracking-wider px-3 py-1 rounded-full inline-flex items-center gap-1.5"
              style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
            >
              <BookOpen size={13} /> Terms &amp; Conditions
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-2" style={{ color: 'var(--text-1)' }}>
            Terms of Service
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-3)' }}>
            Last updated: December 4, 2026 • Governs Study Flow AI web and Android Focus Shield applications.
          </p>
        </div>

        {/* Content */}
        <div className="space-y-8 leading-relaxed text-sm sm:text-base" style={{ color: 'var(--text-2)' }}>
          <section className="card p-6">
            <h2 className="text-xl font-bold mb-2" style={{ color: 'var(--text-1)' }}>1. Acceptance of Terms</h2>
            <p>
              By accessing or using Study Flow AI (&ldquo;the Service&rdquo;), including the web platform and Android Focus Shield companion app, you agree to be bound by these Terms.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold" style={{ color: 'var(--text-1)' }}>2. Acceptable Use</h2>
            <p>
              Study Flow AI is built for academic planning, distraction management, and concept review. You agree not to:
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Abuse, scrape, or automate unauthorized load against AI tutoring or synchronization endpoints.</li>
              <li>Circumvent authentication or interfere with other students&apos; Study Flow AI accounts or duels.</li>
              <li>Upload unlawful or infringing content into the Mistake Vault scanner.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold" style={{ color: 'var(--text-1)' }}>3. Academic &amp; Device Disclaimers</h2>
            <p>
              Attendance Intelligence calculators and What-If simulations are self-planning aids and do not replace your institution&apos;s official attendance records. AI Tutor and Mistake Vault explanations are supplementary learning tools and should be cross-checked with primary coursework. Android Focus Shield controls only user-consented notification and app-reminder rules and never restricts emergency calling or core OS recovery settings.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold" style={{ color: 'var(--text-1)' }}>4. Modifications &amp; Termination</h2>
            <p>
              We may refine or update Study Flow AI features over time and reserve the right to suspend accounts that violate security or platform safety policies.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold" style={{ color: 'var(--text-1)' }}>5. Contact</h2>
            <p>
              Questions regarding these Terms can be sent to{' '}
              <a href="mailto:workflowai070@gmail.com" className="font-semibold underline" style={{ color: 'var(--accent)' }}>
                workflowai070@gmail.com
              </a>.
            </p>
          </section>
        </div>

        <div className="border-t mt-12 pt-6 text-center text-xs" style={{ borderColor: 'var(--border-default)', color: 'var(--text-3)' }}>
          © 2026 Study Flow AI. All rights reserved.
        </div>
      </div>
    </main>
  );
}
