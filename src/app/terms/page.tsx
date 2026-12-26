import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import LegalShell from '@/components/LegalShell';

export const metadata: Metadata = {
  title: 'Terms of Service — Study Flow AI',
  description: 'Official Terms of Service for Study Flow AI web and Android Focus Shield.',
};

export default function TermsOfService() {
  return (
    <LegalShell
      badge={<><BookOpen size={13} /> Terms &amp; Conditions</>}
      title="Terms of Service"
      subtitle="Last updated: December 17, 2026 • Governs Study Flow AI web and Android Focus Shield applications."
    >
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
            <h2 className="text-xl font-bold" style={{ color: 'var(--text-1)' }}>4. Paid Subscriptions, Auto-Renewal &amp; Cancellations</h2>
            <p>
              Optional paid tiers (Flow Plus at ₹79/month and Flow Pro at ₹199/month) are billed monthly in INR on the Web via Razorpay. Full plan allowances are listed on our{' '}
              <Link href="/pricing" className="font-semibold underline" style={{ color: 'var(--accent)' }}>
                Pricing page
              </Link>. You may cancel auto-renewal anytime before your next billing date directly inside your Profile settings, keeping access through the paid period end. Refunds for duplicate or failed transactions follow our{' '}
              <Link href="/refunds" className="font-semibold underline" style={{ color: 'var(--accent)' }}>
                Cancellation &amp; Refund Policy
              </Link>.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold" style={{ color: 'var(--text-1)' }}>5. Modifications &amp; Termination</h2>
            <p>
              We may refine or update Study Flow AI features over time and reserve the right to suspend accounts that violate security or platform safety policies.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold" style={{ color: 'var(--text-1)' }}>6. Contact</h2>
            <p>
              Questions regarding these Terms can be sent to{' '}
              <a href="mailto:workflowai070@gmail.com" className="font-semibold underline" style={{ color: 'var(--accent)' }}>
                workflowai070@gmail.com
              </a>.
            </p>
          </section>
    </LegalShell>
  );
}
