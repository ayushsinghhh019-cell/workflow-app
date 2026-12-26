import type { Metadata } from 'next';
import Link from 'next/link';
import { RefreshCw, ShieldCheck, Mail } from 'lucide-react';
import LegalShell from '@/components/LegalShell';

export const metadata: Metadata = {
  title: 'Cancellation & Refund Policy — Study Flow AI',
  description: 'Official subscription cancellation, auto-renewal, and refund policy for Study Flow AI.',
};

export default function RefundPolicy() {
  return (
    <LegalShell
      badge={<><RefreshCw size={13} /> Billing &amp; Refunds</>}
      title="Cancellation & Refund Policy"
      subtitle="Last updated: December 26, 2026 • Applies to Flow Plus and Flow Pro web subscriptions on Study Flow AI."
    >
      <section className="card p-6 space-y-2">
        <h2 className="text-xl font-bold flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
          <ShieldCheck size={20} style={{ color: 'var(--color-success)' }} /> 1. Cancel Anytime
        </h2>
        <p>
          You may cancel your monthly auto-renewal at any time from <strong>Profile → Settings &amp; Legal → Manage Plan</strong> inside Study Flow AI. Your paid Flow Plus or Flow Pro access and remaining monthly Flow Credits stay active until the end of your current paid billing period, with no further recurring charges.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold" style={{ color: 'var(--text-1)' }}>2. Refund Eligibility</h2>
        <p>
          Because Flow Credits and AI voice sessions incur immediate third-party compute costs upon activation, monthly subscription fees for active billing periods where credits have already been provisioned are generally non-refundable once started.
        </p>
        <p>
          However, we gladly issue full refunds within <strong>5–7 business days</strong> back to your original UPI/card payment method in the following cases:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Duplicate or accidental double charge for the same billing cycle.</li>
          <li>Payment debited from your bank/UPI without subscription activation or credit provisioning due to a verified technical error.</li>
          <li>Unwanted renewal charged within 48 hours of a documented cancellation request that failed to process.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold" style={{ color: 'var(--text-1)' }}>3. Free Companion App &amp; Pricing</h2>
        <p>
          Android Focus Shield is a free companion application on Google Play. Web subscription pricing is listed transparently in Indian Rupees (INR) on our{' '}
          <Link href="/pricing" className="font-semibold underline" style={{ color: 'var(--accent)' }}>
            Pricing page
          </Link>.
        </p>
      </section>

      <section className="card p-6 space-y-2">
        <h2 className="text-xl font-bold flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
          <Mail size={18} style={{ color: 'var(--accent)' }} /> 4. Requesting a Refund or Billing Help
        </h2>
        <p>
          Email your registered Study Flow AI email address and Razorpay payment/subscription ID to{' '}
          <a href="mailto:workflowai070@gmail.com" className="font-semibold underline" style={{ color: 'var(--accent)' }}>
            workflowai070@gmail.com
          </a>{' '}
          within 7 days of the transaction. We respond within 48 hours.
        </p>
      </section>
    </LegalShell>
  );
}
