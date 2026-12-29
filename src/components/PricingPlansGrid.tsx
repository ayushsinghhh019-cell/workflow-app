'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { CheckCircle2, Sparkles } from 'lucide-react';

export interface PublicPlanItem {
  id: string;
  name: string;
  price: string;
  period: string;
  badge: string;
  highlight?: boolean;
  tagline: string;
  features: string[];
}

export default function PricingPlansGrid({ plans }: { plans: PublicPlanItem[] }) {
  const [selectedId, setSelectedId] = useState<string>('plus');

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch pt-1">
      {plans.map((plan) => {
        const isSelected = selectedId === plan.id;
        return (
          <motion.div
            key={plan.id}
            role="button"
            tabIndex={0}
            aria-pressed={isSelected}
            onClick={() => setSelectedId(plan.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSelectedId(plan.id);
              }
            }}
            animate={{
              scale: isSelected ? 1.03 : 0.985,
              y: isSelected ? -4 : 0,
              opacity: isSelected ? 1 : 0.92,
            }}
            whileHover={{ scale: isSelected ? 1.04 : 1.015, y: -5 }}
            whileTap={{ scale: 0.985 }}
            transition={{ type: 'spring', stiffness: 360, damping: 26 }}
            className={`relative p-6 rounded-2xl border flex flex-col justify-between gap-5 cursor-pointer select-none ${
              isSelected || plan.highlight ? 'card-hero' : 'card'
            }`}
            style={{
              borderColor: isSelected ? 'var(--accent)' : 'var(--border-default)',
              boxShadow: isSelected
                ? '0 18px 42px var(--accent-glow), inset 0 1px 0 rgba(255,255,255,0.22)'
                : 'var(--shadow-sm)',
              zIndex: isSelected ? 10 : 1,
            }}
          >
            {isSelected && (
              <motion.div
                layoutId="public-pricing-active-bar"
                className="absolute top-0 inset-x-6 h-1 rounded-b-full"
                style={{ background: 'var(--accent-grad)' }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              />
            )}

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-base" style={{ color: 'var(--text-1)' }}>
                  {plan.name}
                </h2>
                <span
                  className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                  style={{
                    background: isSelected || plan.highlight ? 'var(--accent)' : 'var(--surface-3)',
                    color: isSelected || plan.highlight ? '#fff' : 'var(--text-2)',
                  }}
                >
                  {isSelected ? 'Selected' : plan.badge}
                </span>
              </div>

              <div>
                <div className="font-mono-stat text-3xl font-black" style={{ color: 'var(--text-1)' }}>
                  {plan.price}
                  <span className="text-xs font-normal opacity-60">{plan.period}</span>
                </div>
                <p className="text-[11px] mt-1 font-medium" style={{ color: 'var(--accent)' }}>
                  {plan.tagline}
                </p>
              </div>

              <ul className="space-y-2 text-xs" style={{ color: 'var(--text-2)' }}>
                {plan.features.map((f, idx) => (
                  <motion.li
                    key={f}
                    animate={{ x: isSelected ? 2 : 0 }}
                    transition={{ duration: 0.18, delay: isSelected ? idx * 0.025 : 0 }}
                    className="flex items-start gap-2"
                  >
                    <CheckCircle2 size={14} className="shrink-0 mt-0.5" style={{ color: 'var(--color-success)' }} />
                    <span>{f}</span>
                  </motion.li>
                ))}
              </ul>
            </div>

            <Link
              href="/"
              onClick={(e) => e.stopPropagation()}
              className={
                isSelected || plan.highlight
                  ? 'btn-primary h-10 text-xs font-bold w-full'
                  : 'btn-secondary h-10 text-xs font-bold w-full'
              }
            >
              <Sparkles size={13} />
              {plan.price === '₹0' ? 'Start Free in App' : `Get ${plan.name} in App`}
            </Link>
          </motion.div>
        );
      })}
    </div>
  );
}
