'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PageId } from '@/components/Sidebar';
import {
  X,
  Sparkles,
  ExternalLink,
  Twitter,
  Linkedin,
  Instagram,
  Mail,
  Target,
  CalendarCheck,
  BookMarked,
  BarChart3,
  Trophy,
  Calendar,
  Zap,
  Copy,
  Check,
  Rocket,
} from 'lucide-react';

interface FoundersHubProps {
  setCurrentPage: (page: PageId) => void;
}

export default function FoundersHub({ setCurrentPage }: FoundersHubProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'diary' | 'launcher' | 'connect' | 'pitch'>('diary');
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleCopyEmail = () => {
    navigator.clipboard.writeText('ayushraj.builds@gmail.com');
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2000);
  };

  const handleLaunchFeature = (pageId: PageId) => {
    setCurrentPage(pageId);
    setIsOpen(false);
  };

  const tabs: { id: 'diary' | 'launcher' | 'connect' | 'pitch'; label: string }[] = [
    { id: 'diary', label: "Founder's Diary 📖" },
    { id: 'launcher', label: 'Shortcuts ⚡' },
    { id: 'connect', label: 'Connect 🌐' },
    { id: 'pitch', label: 'Pitch Summary 🚀' },
  ];

  return (
    <>
      {/* Top Header Command Bar Trigger */}
      <div className="fixed top-3.5 right-3.5 md:top-4 md:right-8 z-40 flex items-center gap-2">
        <motion.button
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setIsOpen(true)}
          title="Menu & Founder's Hub"
          aria-label="Open menu"
          className="w-9 h-9 rounded-xl flex items-center justify-center transition-all shadow-sm"
          style={{
            background: 'var(--surface-2)',
            border: '1px solid var(--border-default)',
            color: 'var(--text-1)',
          }}
        >
          <div className="flex flex-col gap-1 items-end justify-center w-4">
            <span className="w-4 h-0.5 rounded-full" style={{ background: 'var(--text-1)' }}></span>
            <span className="w-3 h-0.5 rounded-full" style={{ background: 'var(--text-2)' }}></span>
            <span className="w-4 h-0.5 rounded-full" style={{ background: 'var(--text-1)' }}></span>
          </div>
        </motion.button>
      </div>

      {/* Modal Backdrop & Drawer */}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0"
              style={{ background: 'rgba(6, 6, 12, 0.65)', backdropFilter: 'blur(6px)' }}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 16 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="relative w-full max-w-3xl max-h-[90dvh] flex flex-col rounded-3xl overflow-hidden z-10"
              style={{
                background: 'var(--surface-1)',
                border: '1px solid var(--border-default)',
                boxShadow: 'var(--shadow-xl)',
              }}
            >
              {/* Header */}
              <div
                className="p-5 sm:p-6 flex items-start justify-between shrink-0"
                style={{
                  background: 'var(--surface-2)',
                  borderBottom: '1px solid var(--border-default)',
                }}
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center text-lg font-extrabold text-white shrink-0 shadow-sm"
                    style={{ background: 'var(--accent-grad)' }}
                  >
                    AR
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-0.5">
                      <h2 className="text-lg sm:text-xl font-bold" style={{ color: 'var(--text-1)' }}>
                        Ayush Raj
                      </h2>
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider"
                        style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
                      >
                        Founder &amp; Builder
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-medium" style={{ color: 'var(--text-3)' }}>
                      Building Study Flow AI for 30M+ Indian Students
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setIsOpen(false)}
                  className="p-2 rounded-xl transition-colors"
                  style={{ background: 'var(--surface-3)', color: 'var(--text-2)' }}
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Navigation Tabs */}
              <div
                className="flex px-4 sm:px-6 overflow-x-auto no-scrollbar shrink-0"
                style={{
                  background: 'var(--surface-2)',
                  borderBottom: '1px solid var(--border-default)',
                }}
              >
                {tabs.map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className="px-3.5 py-3 text-xs font-semibold relative whitespace-nowrap transition-colors"
                      style={{ color: active ? 'var(--accent)' : 'var(--text-3)' }}
                    >
                      {tab.label}
                      {active && (
                        <motion.div
                          layoutId="founderTabUnderline"
                          className="absolute bottom-0 left-0 right-0 h-0.5"
                          style={{ background: 'var(--accent)' }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Content Body */}
              <div className="p-5 sm:p-6 overflow-y-auto custom-scrollbar flex-1">
                {/* 1. FOUNDER'S DIARY TAB */}
                {activeTab === 'diary' && (
                  <div className="space-y-5">
                    <div
                      className="p-5 rounded-2xl border"
                      style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
                    >
                      <h3 className="text-base font-bold mb-3 flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
                        <Sparkles size={16} style={{ color: 'var(--accent)' }} /> Why I&apos;m Building Study Flow AI
                      </h3>
                      <div className="text-sm leading-relaxed space-y-3" style={{ color: 'var(--text-2)' }}>
                        <p>
                          &ldquo;Hey! I&apos;m Ayush, a 17-year-old student preparing for JEE. Like millions of students across India, I was stuck between high academic goals and modern digital distractions.&rdquo;
                        </p>
                        <p>
                          Generic tools weren&apos;t built for Indian exam prep—they don&apos;t solve mock test mistake analysis, the 75% attendance anxiety, or staying focused without switching tabs.
                        </p>
                        <p>
                          So I built <strong>Study Flow AI</strong> — a personal operating system designed around real student pain points: Mistake Vault, Attendance Intelligence, Focus Duel, Focus Studio, and Android Focus Shield.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {[
                        { label: 'Founder', value: 'Class 12 JEE Aspirant', color: 'var(--color-success)' },
                        { label: 'Market', value: '30M+ Indian Students', color: 'var(--color-info)' },
                        { label: 'Mission', value: 'Turn Time into Progress', color: 'var(--accent)' },
                      ].map((card) => (
                        <div
                          key={card.label}
                          className="p-4 rounded-2xl border text-center"
                          style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
                        >
                          <div className="text-[11px] uppercase tracking-wider font-semibold mb-1" style={{ color: 'var(--text-3)' }}>
                            {card.label}
                          </div>
                          <div className="text-sm font-bold" style={{ color: card.color }}>
                            {card.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 2. FEATURE SHORTCUTS LAUNCHER */}
                {activeTab === 'launcher' && (
                  <div className="space-y-3">
                    <p className="text-sm" style={{ color: 'var(--text-2)' }}>
                      Jump directly to any module in Study Flow AI:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        { id: 'focus', title: 'Focus Mode (Zen Lock)', desc: 'Fullscreen distraction shield', icon: Target, color: '#0284c7' },
                        { id: 'mistake_book', title: 'Mistake Vault', desc: 'Spaced repetition & AI rules', icon: BookMarked, color: '#7c3aed' },
                        { id: 'attendance', title: 'Attendance Intelligence', desc: '75% planner & what-if simulator', icon: CalendarCheck, color: '#059669' },
                        { id: 'planner', title: 'Daily Planner', desc: 'Tasks connected to your focus timer', icon: Calendar, color: '#2563eb' },
                        { id: 'insights', title: 'Study Analytics', desc: 'Weekly focus telemetry', icon: BarChart3, color: '#d97706' },
                        { id: 'leaderboard', title: 'Leaderboard', desc: 'Live XP ranking', icon: Trophy, color: '#e11d48' },
                      ].map((item) => (
                        <button
                          key={item.id}
                          onClick={() => handleLaunchFeature(item.id as PageId)}
                          className="card-hover p-3.5 text-left flex items-center justify-between"
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                              style={{ background: `${item.color}15` }}
                            >
                              <item.icon size={18} style={{ color: item.color }} />
                            </div>
                            <div>
                              <div className="font-bold text-sm" style={{ color: 'var(--text-1)' }}>{item.title}</div>
                              <div className="text-xs" style={{ color: 'var(--text-3)' }}>{item.desc}</div>
                            </div>
                          </div>
                          <Zap size={15} style={{ color: 'var(--text-3)' }} />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. CONNECT & SOCIALS TAB */}
                {activeTab === 'connect' && (
                  <div className="space-y-4">
                    <p className="text-sm" style={{ color: 'var(--text-2)' }}>
                      Follow the build-in-public journey and reach out anytime:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <a
                        href="https://x.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="card-hover p-4 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-black flex items-center justify-center text-white">
                            <Twitter size={18} />
                          </div>
                          <div>
                            <div className="font-bold text-sm" style={{ color: 'var(--text-1)' }}>X (Twitter)</div>
                            <div className="text-xs" style={{ color: 'var(--text-3)' }}>Build in public updates</div>
                          </div>
                        </div>
                        <ExternalLink size={15} style={{ color: 'var(--text-3)' }} />
                      </a>

                      <a
                        href="https://linkedin.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="card-hover p-4 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white">
                            <Linkedin size={18} />
                          </div>
                          <div>
                            <div className="font-bold text-sm" style={{ color: 'var(--text-1)' }}>LinkedIn</div>
                            <div className="text-xs" style={{ color: 'var(--text-3)' }}>Founder profile</div>
                          </div>
                        </div>
                        <ExternalLink size={15} style={{ color: 'var(--text-3)' }} />
                      </a>

                      <a
                        href="https://instagram.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="card-hover p-4 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 flex items-center justify-center text-white">
                            <Instagram size={18} />
                          </div>
                          <div>
                            <div className="font-bold text-sm" style={{ color: 'var(--text-1)' }}>Instagram</div>
                            <div className="text-xs" style={{ color: 'var(--text-3)' }}>Behind the scenes</div>
                          </div>
                        </div>
                        <ExternalLink size={15} style={{ color: 'var(--text-3)' }} />
                      </a>

                      <button
                        onClick={handleCopyEmail}
                        className="card-hover p-4 flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                            style={{ background: 'var(--accent)' }}
                          >
                            <Mail size={18} />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-sm" style={{ color: 'var(--text-1)' }}>Email Founder</div>
                            <div className="text-xs font-mono truncate" style={{ color: 'var(--accent)' }}>
                              ayushraj.builds@gmail.com
                            </div>
                          </div>
                        </div>
                        {copiedEmail ? (
                          <Check size={16} style={{ color: 'var(--color-success)' }} />
                        ) : (
                          <Copy size={15} style={{ color: 'var(--text-3)' }} />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* 4. PITCH DECK SUMMARY TAB */}
                {activeTab === 'pitch' && (
                  <div
                    className="p-5 rounded-2xl border space-y-3"
                    style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
                        <Rocket size={17} style={{ color: 'var(--accent)' }} /> Executive Summary
                      </h3>
                      <span className="badge">Pre-Seed</span>
                    </div>
                    <div className="text-sm leading-relaxed space-y-2.5" style={{ color: 'var(--text-2)' }}>
                      <p>
                        <strong>Product:</strong> Study Flow AI is a cognitive performance OS combining deep focus lock-in, Mistake Vault spaced repetition, attendance planning, 1v1 accountability duels, and Android Focus Shield.
                      </p>
                      <p>
                        <strong>Market:</strong> 30M+ JEE, NEET, CBSE, and competitive exam students in India.
                      </p>
                      <p>
                        <strong>Business Model:</strong> Freemium B2C (₹199/mo Pro Tier for unlimited AI Insights &amp; Mistake Vault scanning).
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div
                className="px-5 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs shrink-0"
                style={{
                  background: 'var(--surface-2)',
                  borderTop: '1px solid var(--border-default)',
                  color: 'var(--text-3)',
                }}
              >
                <span>Study Flow AI • Built by Ayush Raj</span>
                <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                  Turn your time into progress.
                </span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
