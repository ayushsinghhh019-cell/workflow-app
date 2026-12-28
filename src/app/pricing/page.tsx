import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, Coins, ShieldCheck, Sparkles } from 'lucide-react';
import LegalShell from '@/components/LegalShell';

export const metadata: Metadata = {
  title: 'Pricing & Plans — Study Flow AI',
  description: 'Transparent INR pricing for Study Flow AI: Free tier, Flow Plus (₹79/mo), and Flow Pro (₹199/mo).',
};

const PLANS = [
  {
    name: 'Free',
    price: '₹0',
    period: '/month',
    badge: 'Core Always Free',
    features: [
      '7-day free trial of Cozy Rainy Study Window',
      'Focus Studio timer, Pomodoro & soundscapes',
      'Daily Planner, Journal & Attendance Bunk Meter',
      'Mistake Vault with spaced repetition',
      '60 Flow Credits / month for Nova AI',
      'Up to 3 Nova Live voice calls/day (5m max)',
    ],
  },
  {
    name: 'Flow Plus',
    price: '₹79',
    period: '/month',
    badge: 'Most Popular',
    highlight: true,
    features: [
      '200 Flow Credits / month (~100 Nova chats or ~24m live voice)',
      'Up to 6 Nova Live bilingual voice calls/day (8m max)',
      'Cozy Rainy Study Window & Ambient Scenes',
      'Detailed AI Mistake Breakdown & Vision OCR',
      'AI Daily Study Schedule Generation',
      'Cancel auto-renewal anytime before next cycle',
    ],
  },
  {
    name: 'Flow Pro',
    price: '₹199',
    period: '/month',
    badge: 'Heavy Exam Prep',
    features: [
      '600 Flow Credits / month (~300 Nova chats or ~74m live voice)',
      'Up to 15 Nova Live bilingual voice calls/day (15m max)',
      'All Cozy Window & Realistic Focus Scenes',
      'Extended Vision OCR & Feynman Viva Coaching',
      'Full Progress Telemetry & Priority AI Capacity',
      'Cancel auto-renewal anytime before next cycle',
    ],
  },
];

export default function PricingPage() {
  return (
    <LegalShell
      badge={<><Coins size={13} /> Transparent INR Pricing</>}
      title="Simple, Student-First Plans"
      subtitle="Core study tools stay ad-free forever. Subscriptions power high-volume Nova AI tutoring & Live Voice."
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {PLANS.map((plan) => (
          <div
            key={plan.name}
            className={`p-6 rounded-2xl border flex flex-col justify-between gap-5 ${plan.highlight ? 'card-hero' : 'card'}`}
            style={{ borderColor: plan.highlight ? 'var(--accent)' : 'var(--border-default)' }}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-base" style={{ color: 'var(--text-1)' }}>
                  {plan.name}
                </h2>
                <span
                  className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                  style={{
                    background: plan.highlight ? 'var(--accent)' : 'var(--surface-3)',
                    color: plan.highlight ? '#fff' : 'var(--text-2)',
                  }}
                >
                  {plan.badge}
                </span>
              </div>
              <div className="font-mono-stat text-3xl font-black" style={{ color: 'var(--text-1)' }}>
                {plan.price}
                <span className="text-xs font-normal opacity-60">{plan.period}</span>
              </div>
              <ul className="space-y-2 text-xs" style={{ color: 'var(--text-2)' }}>
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <CheckCircle2 size={14} className="shrink-0 mt-0.5" style={{ color: 'var(--color-success)' }} />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href="/"
              className={plan.highlight ? 'btn-primary h-10 text-xs font-bold w-full' : 'btn-secondary h-10 text-xs font-bold w-full'}
            >
              <Sparkles size={13} />
              {plan.price === '₹0' ? 'Start Free in App' : `Upgrade inside Study Flow AI`}
            </Link>
          </div>
        ))}
      </div>

      <section className="card p-6 space-y-3">
        <h2 className="text-lg font-bold flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
          <ShieldCheck size={18} style={{ color: 'var(--color-success)' }} /> Billing, Currency &amp; Fair Use
        </h2>
        <p className="text-sm" style={{ color: 'var(--text-2)' }}>
          All paid plans are billed monthly in Indian Rupees (INR) via Razorpay (UPI AutoPay and supported debit/credit cards). Flow Credits rates per action: Nova Chat reply (`2 FC`), AI Day Plan (`4 FC`), Mistake Photo OCR (`6 FC`), Nova Live Voice (`10 FC` start + `8 FC/min`).
        </p>
        <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold" style={{ color: 'var(--accent)' }}>
          <Link href="/refunds" className="underline">Cancellation &amp; Refund Policy</Link>
          <Link href="/terms" className="underline">Terms of Service</Link>
          <Link href="/privacy" className="underline">Privacy Policy</Link>
          <a href="mailto:workflowai070@gmail.com" className="underline">Support: workflowai070@gmail.com</a>
        </div>
      </section>
    </LegalShell>
  );
}
