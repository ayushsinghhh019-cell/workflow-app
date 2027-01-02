'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, Coins, Loader2, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useCreditsStore } from '@/store/useCreditsStore';
import { useTimerStore } from '@/store/useTimerStore';
import { getAuthedJsonHeaders } from '@/lib/auth-headers';
import confetti from 'canvas-confetti';

declare global {
  interface Window {
    Razorpay?: any;
  }
}

const FALLBACK_TIERS = [
  {
    id: 'free',
    name: 'Free',
    price_inr: 0,
    monthly_credits: 60,
    yaar_daily_sessions: 3,
    yaar_max_minutes: 5,
    features: [
      '60 Flow Credits / month',
      'Up to 3 Nova Live calls/day (5m max)',
      'Focus Studio, Planner & Mistake Vault',
    ],
  },
  {
    id: 'plus',
    name: 'Flow Plus',
    price_inr: 79,
    monthly_credits: 200,
    yaar_daily_sessions: 6,
    yaar_max_minutes: 8,
    features: [
      '200 Flow Credits / month',
      'Up to 6 Nova Live calls/day (8m max)',
      'Midnight Hearth, 5 AM Dawn & Monsoon Window',
      'Velvet Rhodes, Theta Drift & Kyoto Piano + Mix',
    ],
  },
  {
    id: 'pro',
    name: 'Flow Pro',
    price_inr: 199,
    monthly_credits: 600,
    yaar_daily_sessions: 15,
    yaar_max_minutes: 15,
    features: [
      '600 Flow Credits / month',
      'Up to 15 Nova Live calls/day (15m max)',
      'All Cozy Scenes, Focus Music & Dual Mix',
      'Extended Vision OCR & Priority AI',
    ],
  },
];

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function BillingModal() {
  const {
    wallet,
    subscription,
    tiers,
    costs,
    paymentsEnabled,
    checkoutMode,
    paymentMode,
    billingModalOpen,
    setBillingModalOpen,
    refreshWallet,
  } = useCreditsStore();
  const user = useTimerStore((s) => s.user);
  const showNotification = useTimerStore((s) => s.showNotification);

  const [selectedCard, setSelectedCard] = useState<string>('plus');
  const [busyTier, setBusyTier] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const displayTiers = tiers.length > 0 ? tiers : FALLBACK_TIERS;
  const activeTierId = wallet?.tierId || 'free';
  const hasActivePaidSub =
    activeTierId !== 'free' &&
    Boolean(subscription?.razorpaySubscriptionId) &&
    subscription?.status !== 'halted' &&
    subscription?.status !== 'expired';

  const handleOrderCheckout = async (tierId: string, tierName: string, priceInr: number) => {
    setErrorMsg(null);
    setBusyTier(tierId);
    try {
      const publicKey = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
      if (!publicKey) {
        throw new Error('NEXT_PUBLIC_RAZORPAY_KEY_ID is not configured.');
      }

      const headers = await getAuthedJsonHeaders();
      const amountPaise = Math.max(100, Math.round(priceInr * 100));
      const orderRes = await fetch('/api/create-order', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: `sf_${tierId}_${Date.now().toString().slice(-8)}`,
          tierId,
        }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        throw new Error(orderData?.error || 'Could not create payment order.');
      }

      const loaded = await loadRazorpayCheckoutScript();
      if (!loaded || !window.Razorpay) {
        throw new Error('Could not load Razorpay Checkout. Check your connection and retry.');
      }

      const rzp = new window.Razorpay({
        key: publicKey,
        amount: orderData.amount,
        currency: orderData.currency,
        order_id: orderData.order_id,
        name: 'Study Flow AI',
        description: `${tierName} · 30-Day Pass`,
        image: '/logo.png',
        prefill: {
          name: String(user?.user_metadata?.full_name || 'Scholar'),
          email: String(user?.email || ''),
        },
        theme: {
          color: '#312e81',
        },
        handler: async (response: any) => {
          try {
            const verifyHeaders = await getAuthedJsonHeaders();
            const verifyRes = await fetch('/api/verify-payment', {
              method: 'POST',
              headers: verifyHeaders,
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                tierId,
              }),
            });
            const verifyPayload = await verifyRes.json();
            if (!verifyRes.ok) {
              throw new Error(verifyPayload?.error || 'Payment verification failed.');
            }
            await refreshWallet();
            confetti({ particleCount: 70, spread: 60, origin: { y: 0.65 } });
            showNotification(
              `${tierName} Activated`,
              'Payment verified! Your Flow Credits and Pro features are unlocked.',
              'success',
            );
            setBillingModalOpen(false);
          } catch (verifyErr: any) {
            setErrorMsg(verifyErr?.message || 'Payment verification error.');
          } finally {
            setBusyTier(null);
          }
        },
        modal: {
          ondismiss: () => {
            setBusyTier(null);
            setErrorMsg('Payment cancelled. You were not charged.');
          },
        },
      });
      rzp.on('payment.failed', (failEvent: any) => {
        setErrorMsg(failEvent?.error?.description || 'Payment failed. Please retry with another UPI or card.');
        setBusyTier(null);
      });
      rzp.open();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to start Razorpay checkout.');
      setBusyTier(null);
    }
  };

  const handleSubscribe = async (tierId: string, tierName: string) => {
    setErrorMsg(null);
    setBusyTier(tierId);
    try {
      const headers = await getAuthedJsonHeaders();
      const res = await fetch('/api/billing/subscribe', {
        method: 'POST',
        headers,
        body: JSON.stringify({ tierId }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not initiate checkout.');
      }

      const loaded = await loadRazorpayCheckoutScript();
      if (!loaded || !window.Razorpay) {
        throw new Error('Could not load Razorpay Checkout. Check your connection and retry.');
      }

      const rzp = new window.Razorpay({
        key: data.keyId,
        subscription_id: data.subscriptionId,
        name: 'Study Flow AI',
        description: `${tierName} Monthly Subscription`,
        image: '/logo.png',
        prefill: {
          name: data.userName || 'Scholar',
          email: data.userEmail || '',
        },
        theme: {
          color: '#312e81',
        },
        handler: async (response: any) => {
          try {
            const verifyHeaders = await getAuthedJsonHeaders();
            const verifyRes = await fetch('/api/billing/verify', {
              method: 'POST',
              headers: verifyHeaders,
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_subscription_id: response.razorpay_subscription_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            const verifyPayload = await verifyRes.json();
            if (!verifyRes.ok) {
              throw new Error(verifyPayload?.error || 'Payment verification failed.');
            }
            await refreshWallet();
            confetti({ particleCount: 70, spread: 60, origin: { y: 0.65 } });
            showNotification(
              `${tierName} Activated`,
              'Your Flow Credits and Nova Live limits are upgraded.',
              'success',
            );
            setBillingModalOpen(false);
          } catch (verifyErr: any) {
            setErrorMsg(verifyErr?.message || 'Payment verification error.');
          } finally {
            setBusyTier(null);
          }
        },
        modal: {
          ondismiss: () => {
            setBusyTier(null);
          },
        },
      });
      rzp.on('payment.failed', (failEvent: any) => {
        setErrorMsg(failEvent?.error?.description || 'Payment failed. Please retry with another UPI or card.');
        setBusyTier(null);
      });
      rzp.open();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to start Razorpay subscription.');
      setBusyTier(null);
    }
  };

  const handleCancelSubscription = async () => {
    setErrorMsg(null);
    setCancelling(true);
    try {
      const headers = await getAuthedJsonHeaders();
      const res = await fetch('/api/billing/cancel', {
        method: 'POST',
        headers,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not cancel subscription.');
      }
      await refreshWallet();
      showNotification(
        'Auto-Renewal Cancelled',
        'You will keep your active benefits until the end of this billing period.',
        'success',
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Cancellation failed.');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <AnimatePresence>
      {billingModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(10, 12, 20, 0.65)', backdropFilter: 'blur(6px)' }}
          onClick={() => setBillingModalOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="w-full max-w-3xl max-h-[90dvh] overflow-y-auto rounded-3xl border p-6 space-y-5"
            style={{ background: 'var(--surface-1)', borderColor: 'var(--border-default)', boxShadow: 'var(--shadow-xl)' }}
            onClick={(e) => e.stopPropagation()}
          >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
                <Coins size={13} style={{ color: 'var(--color-warning)' }} />
                Flow Credits · {wallet?.creditsRemaining ?? 60} / {wallet?.creditsAllowance ?? 60} FC Remaining
              </p>
              {paymentsEnabled && paymentMode === 'test' && (
                <span
                  className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full"
                  style={{ background: 'rgba(217,119,6,0.12)', color: 'var(--color-warning)' }}
                >
                  Test Mode
                </span>
              )}
            </div>
            <h2 className="font-display text-2xl font-bold mt-1" style={{ color: 'var(--text-1)' }}>
              StudyFlow Premium Plans
            </h2>
            <p className="text-xs mt-1" style={{ color: 'var(--text-2)' }}>
              Core timer, Planner, Journal, Attendance &amp; Mistake Vault stay free forever. Upgrade for higher Nova AI, Live Voice &amp; Cozy Rainy Window scenes after your 7-day trial.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setBillingModalOpen(false)}
            className="p-2 rounded-xl border"
            style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)', color: 'var(--text-2)' }}
            aria-label="Close plans"
          >
            <X size={16} />
          </button>
        </div>

        {errorMsg && (
          <div
            className="p-3.5 rounded-2xl border text-xs font-semibold"
            style={{ background: 'rgba(220,38,38,0.08)', borderColor: 'rgba(220,38,38,0.25)', color: 'var(--color-danger)' }}
          >
            {errorMsg}
          </div>
        )}

        {hasActivePaidSub && (
          <div
            className="p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 text-xs"
            style={{ background: 'var(--accent-subtle)', borderColor: 'var(--accent)' }}
          >
            <div className="space-y-0.5">
              <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--text-1)' }}>
                <Sparkles size={14} style={{ color: 'var(--accent)' }} />
                Active {wallet?.tierName} Subscription
              </div>
              <div style={{ color: 'var(--text-2)' }}>
                {subscription?.cancelAtPeriodEnd
                  ? `Cancels on ${subscription.currentPeriodEnd ? new Date(subscription.currentPeriodEnd).toLocaleDateString('en-IN') : 'period end'} (access remains active).`
                  : `Renews automatically${subscription?.currentPeriodEnd ? ` on ${new Date(subscription.currentPeriodEnd).toLocaleDateString('en-IN')}` : ''}.`}
              </div>
            </div>
            {!subscription?.cancelAtPeriodEnd && (
              <button
                type="button"
                onClick={handleCancelSubscription}
                disabled={cancelling}
                className="btn-secondary h-9 px-3.5 text-xs font-semibold"
              >
                {cancelling ? 'Cancelling...' : 'Cancel Auto-Renewal'}
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          {displayTiers.map((t) => {
            const isCurrent = activeTierId === t.id;
            const isPaid = t.price_inr > 0;
            const isBusy = busyTier === t.id;
            const isFocused = selectedCard === t.id;

            return (
              <motion.div
                key={t.id}
                role="button"
                tabIndex={0}
                aria-pressed={isFocused}
                onClick={() => setSelectedCard(t.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedCard(t.id);
                  }
                }}
                animate={{
                  scale: isFocused ? 1.035 : 0.985,
                  y: isFocused ? -4 : 0,
                  opacity: isFocused ? 1 : 0.9,
                }}
                whileHover={{ scale: isFocused ? 1.045 : 1.015, y: -5 }}
                whileTap={{ scale: 0.98 }}
                transition={{ type: 'spring', stiffness: 360, damping: 25 }}
                className={`relative p-5 rounded-2xl border flex flex-col justify-between gap-4 cursor-pointer select-none ${
                  isFocused || t.id === 'plus' ? 'card-hero' : ''
                }`}
                style={{
                  background: isCurrent || isFocused ? 'var(--accent-subtle)' : 'var(--surface-2)',
                  borderColor: isFocused || isCurrent ? 'var(--accent)' : 'var(--border-default)',
                  boxShadow: isFocused
                    ? '0 16px 38px var(--accent-glow), inset 0 1px 0 rgba(255,255,255,0.22)'
                    : 'var(--shadow-sm)',
                  zIndex: isFocused ? 10 : 1,
                }}
              >
                {isFocused && (
                  <motion.div
                    layoutId="billing-card-active-bar"
                    className="absolute top-0 inset-x-5 h-1 rounded-b-full"
                    style={{ background: 'var(--accent-grad)' }}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm" style={{ color: 'var(--text-1)' }}>
                      {t.name}
                    </span>
                    {isCurrent ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: 'var(--accent)', color: '#fff' }}>
                        Active
                      </span>
                    ) : isFocused ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1" style={{ background: 'var(--accent)', color: '#fff' }}>
                        <Sparkles size={9} /> Selected
                      </span>
                    ) : t.id === 'plus' ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}>
                        Popular
                      </span>
                    ) : null}
                  </div>
                  <div className="font-mono-stat text-3xl font-black" style={{ color: 'var(--text-1)' }}>
                    ₹{t.price_inr}
                    <span className="text-xs font-normal opacity-60">/mo</span>
                  </div>
                  <ul className="space-y-1.5 text-xs pt-1" style={{ color: 'var(--text-2)' }}>
                    {t.features.map((f, i) => (
                      <motion.li
                        key={i}
                        animate={{ x: isFocused ? 2 : 0 }}
                        transition={{ duration: 0.16, delay: isFocused ? i * 0.025 : 0 }}
                        className="flex items-start gap-1.5"
                      >
                        <CheckCircle2 size={13} className="shrink-0 mt-0.5" style={{ color: 'var(--color-success)' }} />
                        <span>{f}</span>
                      </motion.li>
                    ))}
                  </ul>
                </div>

                {isCurrent ? (
                  <button
                    type="button"
                    disabled
                    onClick={(e) => e.stopPropagation()}
                    className="w-full py-2.5 rounded-xl text-xs font-semibold border opacity-75"
                    style={{ background: 'var(--surface-3)', borderColor: 'var(--border-default)', color: 'var(--text-2)' }}
                  >
                    Current Plan
                  </button>
                ) : !isPaid ? (
                  <button
                    type="button"
                    disabled
                    onClick={(e) => e.stopPropagation()}
                    className="w-full py-2.5 rounded-xl text-xs font-semibold border opacity-60"
                    style={{ background: 'var(--surface-3)', borderColor: 'var(--border-default)', color: 'var(--text-3)' }}
                  >
                    Default Tier
                  </button>
                ) : paymentsEnabled ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (checkoutMode === 'order') {
                        void handleOrderCheckout(t.id, t.name, t.price_inr);
                      } else {
                        void handleSubscribe(t.id, t.name);
                      }
                    }}
                    disabled={Boolean(busyTier)}
                    className="btn-primary w-full h-10 text-xs font-bold"
                  >
                    {isBusy ? (
                      <>
                        <Loader2 size={14} className="animate-spin" /> Opening Checkout...
                      </>
                    ) : checkoutMode === 'order' ? (
                      `Pay ₹${t.price_inr} · ${t.name}`
                    ) : (
                      `Subscribe · ₹${t.price_inr}/mo`
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    onClick={(e) => e.stopPropagation()}
                    className="w-full py-2.5 rounded-xl text-xs font-semibold border opacity-80"
                    style={{ background: 'var(--surface-3)', borderColor: 'var(--border-default)', color: 'var(--text-2)' }}
                  >
                    Gateway Pending Verification
                  </button>
                )}
              </motion.div>
            );
          })}
        </div>

        <div className="p-3.5 rounded-2xl border text-xs space-y-1.5" style={{ background: 'var(--surface-2)', borderColor: 'var(--border-subtle)', color: 'var(--text-2)' }}>
          <div className="font-bold flex items-center justify-between flex-wrap gap-2" style={{ color: 'var(--text-1)' }}>
            <span>Transparent Flow Credit Rates</span>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium" style={{ color: 'var(--color-success)' }}>
              <ShieldCheck size={13} /> Secured by Razorpay · Cancel anytime
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono-stat text-[11px]">
            <span>Nova Chat: <strong>{costs.chat_tutor?.credits ?? 2} FC</strong></span>
            <span>AI Day Plan: <strong>{costs.generate_plan?.credits ?? 4} FC</strong></span>
            <span>OCR Scan: <strong>{costs.scan_mistake?.credits ?? 6} FC</strong></span>
            <span>Nova Live: <strong>{costs.yaar_start?.credits ?? 10} FC + {costs.yaar_minute?.credits ?? 8} FC/m</strong></span>
          </div>
          <div className="pt-1 flex flex-wrap gap-3 text-[11px]" style={{ color: 'var(--text-3)' }}>
            <Link href="/pricing" className="underline hover:opacity-80">Full Pricing</Link>
            <Link href="/refunds" className="underline hover:opacity-80">Refund &amp; Cancellation Policy</Link>
            <Link href="/terms" className="underline hover:opacity-80">Terms of Service</Link>
          </div>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
