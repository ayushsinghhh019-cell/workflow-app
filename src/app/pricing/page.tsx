import type { Metadata } from 'next';
import Link from 'next/link';
import { Coins, ShieldCheck } from 'lucide-react';
import LegalShell from '@/components/LegalShell';
import PricingPlansGrid, { type PublicPlanItem } from '@/components/PricingPlansGrid';

export const metadata: Metadata = {
  title: 'Pricing & Plans — Study Flow AI',
  description: 'Transparent INR pricing for Study Flow AI: Free tier, Flow Plus (₹79/mo), and Flow Pro (₹199/mo).',
};

const PLANS: PublicPlanItem[] = [
  {
    id: 'free',
    name: 'Free',
    price: '₹0',
    period: '/month',
    badge: 'Core Always Free',
    tagline: 'Everything needed to build daily deep-work habits',
    features: [
      '7-day free trial of Cozy Window & Focus Music',
      'Focus Studio timer, Pomodoro & classic soundscapes',
      'Daily Planner, Journal & Attendance Bunk Meter',
      'Mistake Vault & Live Study With Me Co-Focus Rooms',
      '60 Flow Credits / month for Nova AI',
      'Up to 3 Nova Live voice calls/day (5m max)',
    ],
  },
  {
    id: 'plus',
    name: 'Flow Plus',
    price: '₹79',
    period: '/month',
    badge: 'Most Popular',
    highlight: true,
    tagline: 'Best for daily aspirants — unlock all scenes, music & AI headroom',
    features: [
      '200 Flow Credits / month (~100 Nova chats or ~24m live voice)',
      'Up to 6 Nova Live bilingual voice calls/day (8m max)',
      'Midnight Hearth, 5 AM Dawn & Monsoon Focus Scenes',
      'Velvet Rhodes, Theta Drift & Kyoto Piano + Dual Audio Mix',
      'Detailed AI Mistake Breakdown & Vision OCR',
      'Cancel auto-renewal anytime before next cycle',
    ],
  },
  {
    id: 'pro',
    name: 'Flow Pro',
    price: '₹199',
    period: '/month',
    badge: 'Heavy Exam Prep',
    tagline: 'Built for 8–12 hr JEE/NEET grind + long Feynman viva calls',
    features: [
      '600 Flow Credits / month (~300 Nova chats or ~74m live voice)',
      'Up to 15 Nova Live bilingual voice calls/day (15m max)',
      'All Cozy Window Scenes & Deep-Focus Music + Dual Mix',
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
      subtitle="Core study tools stay ad-free forever. Click any plan card to compare — subscriptions power high-volume Nova AI & Cozy Focus Music."
    >
      <PricingPlansGrid plans={PLANS} />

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
