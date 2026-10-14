'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PageId } from '@/components/Sidebar';
import { 
  BookOpen, 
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
  Rocket 
} from 'lucide-react';

interface FoundersHubProps {
  setCurrentPage: (page: PageId) => void;
}

export default function FoundersHub({ setCurrentPage }: FoundersHubProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'diary' | 'connect' | 'launcher' | 'pitch'>('diary');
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

  return (
    <>
      {/* Top Header Command Bar Trigger (Premium Three Horizontal Bars) */}
      <div className="fixed top-4 right-4 md:right-8 z-40 flex items-center gap-2">
        <motion.button
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          onClick={() => setIsOpen(true)}
          title="Menu & Founder's Hub"
          className="w-11 h-11 rounded-2xl border border-white/10 hover:border-purple-500/40 bg-dark-950/70 hover:bg-purple-950/40 backdrop-blur-xl shadow-glow-sm flex items-center justify-center transition-all text-white group"
        >
          <div className="flex flex-col gap-1.5 items-end justify-center w-5">
            <span className="w-5 h-0.5 rounded-full bg-gradient-to-r from-purple-400 to-cyan-400 group-hover:shadow-[0_0_8px_rgba(168,85,247,0.8)] transition-all"></span>
            <span className="w-3.5 h-0.5 rounded-full bg-gradient-to-r from-purple-400 to-cyan-400 group-hover:w-5 group-hover:shadow-[0_0_8px_rgba(168,85,247,0.8)] transition-all"></span>
            <span className="w-5 h-0.5 rounded-full bg-gradient-to-r from-purple-400 to-cyan-400 group-hover:shadow-[0_0_8px_rgba(168,85,247,0.8)] transition-all"></span>
          </div>
        </motion.button>
      </div>

      {/* Modal Backdrop & Drawer */}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6 overflow-y-auto">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-dark-950/80 backdrop-blur-md"
            />

            {/* Main Modal Card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: 'spring', stiffness: 300, damping: 25 }}
              className="relative w-full max-w-3xl glass-card rounded-3xl border border-purple-500/30 bg-dark-950/90 shadow-2xl overflow-hidden z-10 my-auto"
            >
              {/* Header Banner */}
              <div className="relative p-6 md:p-8 bg-gradient-to-r from-purple-900/40 via-indigo-900/30 to-dark-950 border-b border-white/10 flex items-start justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-500 via-indigo-500 to-cyan-500 flex items-center justify-center text-2xl font-black text-white shadow-glow-md border-2 border-white/20">
                    AR
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h2 className="text-xl md:text-2xl font-black text-white">Ayush Raj</h2>
                      <span className="text-[10px] font-extrabold bg-gradient-to-r from-purple-500 to-cyan-500 text-white px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                        Founder & Builder
                      </span>
                    </div>
                    <p className="text-xs md:text-sm text-purple-200/80 font-medium">
                      Class 12 JEE Aspirant • Building WORK FLOW for 30M+ Indian Students
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setIsOpen(false)}
                  className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Navigation Tabs */}
              <div className="flex bg-dark-900/90 border-b border-white/10 px-6 overflow-x-auto custom-scrollbar">
                {[
                  { id: 'diary', label: "Founder's Diary 📖" },
                  { id: 'connect', label: 'Connect & Socials 🌐' },
                  { id: 'launcher', label: 'Feature Shortcuts ⚡' },
                  { id: 'pitch', label: 'Pitch Deck Summary 📊' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`px-4 py-3.5 text-xs font-bold transition-all relative whitespace-nowrap ${
                      activeTab === tab.id ? 'text-purple-300' : 'text-white/50 hover:text-white'
                    }`}
                  >
                    {tab.label}
                    {activeTab === tab.id && (
                      <motion.div
                        layoutId="activeTabUnderline"
                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-purple-500 to-cyan-500"
                      />
                    )}
                  </button>
                ))}
              </div>

              {/* Content Body */}
              <div className="p-6 md:p-8 max-h-[60vh] overflow-y-auto custom-scrollbar">
                
                {/* 1. FOUNDER'S DIARY TAB */}
                {activeTab === 'diary' && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                    <div className="bg-gradient-to-r from-purple-900/20 to-indigo-900/20 p-5 rounded-2xl border border-purple-500/30">
                      <h3 className="text-lg font-extrabold text-white mb-3 flex items-center gap-2">
                        <Sparkles size={18} className="text-amber-400" /> Why I'm Building WORK FLOW
                      </h3>
                      <div className="text-sm text-purple-100/90 leading-relaxed space-y-4 font-normal">
                        <p>
                          "Hey! I'm Ayush, a 17-year-old student preparing for JEE. Like millions of students across India, I was constantly stuck between high academic goals and the reality of modern digital distractions."
                        </p>
                        <p>
                          Generic tools like Notion or Google Calendar weren't built for the intense reality of Indian exam prep. They don't solve mock test mistake analysis, the 75% CBSE attendance anxiety, or the constant urge to switch tabs during study sessions.
                        </p>
                        <p>
                          So I decided to build **WORK FLOW (StudyFlow)** — the personal operating system designed from actual student pain points. Every feature here — from **Error Matrix** to **The Bunk Meter** and **Zen Lock** — was engineered out of personal necessity."
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="bg-white/5 p-4 rounded-xl border border-white/5 text-center">
                        <div className="text-xs text-white/50 uppercase tracking-wider mb-1">Status</div>
                        <div className="text-base font-bold text-emerald-400">Class 12 JEE Aspirant</div>
                      </div>
                      <div className="bg-white/5 p-4 rounded-xl border border-white/5 text-center">
                        <div className="text-xs text-white/50 uppercase tracking-wider mb-1">Target Market</div>
                        <div className="text-base font-bold text-cyan-400">30M+ Indian Students</div>
                      </div>
                      <div className="bg-white/5 p-4 rounded-xl border border-white/5 text-center">
                        <div className="text-xs text-white/50 uppercase tracking-wider mb-1">Core Mission</div>
                        <div className="text-base font-bold text-purple-400">Turn Time into Progress</div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* 2. CONNECT & SOCIALS TAB */}
                {activeTab === 'connect' && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                    <p className="text-sm text-white/60">
                      Follow my journey as I build in public, balance JEE prep, and scale WORK FLOW. Let's connect!
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Twitter / X */}
                      <a
                        href="https://x.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-4 rounded-2xl bg-white/5 border border-white/10 hover:border-purple-500/50 hover:bg-white/10 transition-all flex items-center justify-between group"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-black flex items-center justify-center text-white border border-white/10">
                            <Twitter size={20} />
                          </div>
                          <div>
                            <div className="font-bold text-white text-sm">𝕏 (Twitter)</div>
                            <div className="text-xs text-white/40">Build in public & updates</div>
                          </div>
                        </div>
                        <ExternalLink size={16} className="text-white/40 group-hover:text-white transition-colors" />
                      </a>

                      {/* LinkedIn */}
                      <a
                        href="https://linkedin.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-4 rounded-2xl bg-white/5 border border-white/10 hover:border-purple-500/50 hover:bg-white/10 transition-all flex items-center justify-between group"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white">
                            <Linkedin size={20} />
                          </div>
                          <div>
                            <div className="font-bold text-white text-sm">LinkedIn</div>
                            <div className="text-xs text-white/40">Professional network</div>
                          </div>
                        </div>
                        <ExternalLink size={16} className="text-white/40 group-hover:text-white transition-colors" />
                      </a>

                      {/* Instagram */}
                      <a
                        href="https://instagram.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-4 rounded-2xl bg-white/5 border border-white/10 hover:border-purple-500/50 hover:bg-white/10 transition-all flex items-center justify-between group"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 flex items-center justify-center text-white">
                            <Instagram size={20} />
                          </div>
                          <div>
                            <div className="font-bold text-white text-sm">Instagram</div>
                            <div className="text-xs text-white/40">Behind the scenes</div>
                          </div>
                        </div>
                        <ExternalLink size={16} className="text-white/40 group-hover:text-white transition-colors" />
                      </a>

                      {/* Email Copy */}
                      <div
                        onClick={handleCopyEmail}
                        className="p-4 rounded-2xl bg-white/5 border border-white/10 hover:border-purple-500/50 hover:bg-white/10 transition-all flex items-center justify-between cursor-pointer group"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-purple-600 flex items-center justify-center text-white">
                            <Mail size={20} />
                          </div>
                          <div>
                            <div className="font-bold text-white text-sm">Email Founder</div>
                            <div className="text-xs text-purple-300 font-mono">ayushraj.builds@gmail.com</div>
                          </div>
                        </div>
                        {copiedEmail ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} className="text-white/40 group-hover:text-white transition-colors" />}
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* 3. FEATURE SHORTCUTS LAUNCHER */}
                {activeTab === 'launcher' && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                    <p className="text-sm text-white/60 mb-2">
                      Jump directly to any module in WORK FLOW:
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        { id: 'focus', title: 'Focus Mode (Zen Lock)', desc: 'Fullscreen distraction shield', icon: Target, color: 'text-cyan-400' },
                        { id: 'mistake_book', title: 'Error Matrix 🧠', desc: 'AI test mistake Spaced Revision', icon: BookMarked, color: 'text-purple-400' },
                        { id: 'attendance', title: 'The Bunk Meter 🎓', desc: '75% CBSE attendance calculator', icon: CalendarCheck, color: 'text-emerald-400' },
                        { id: 'planner', title: 'AI Task Planner', desc: 'Automated daily schedule', icon: Calendar, color: 'text-blue-400' },
                        { id: 'insights', title: 'Study Analytics', desc: 'Telemetry & Nova AI review', icon: BarChart3, color: 'text-amber-400' },
                        { id: 'leaderboard', title: 'The Arena Leaderboard', desc: 'Live XP ranking', icon: Trophy, color: 'text-rose-400' },
                      ].map((item) => (
                        <button
                          key={item.id}
                          onClick={() => handleLaunchFeature(item.id as PageId)}
                          className="p-4 rounded-xl bg-white/5 border border-white/5 hover:border-purple-500/40 hover:bg-white/10 text-left transition-all flex items-center justify-between group"
                        >
                          <div className="flex items-center gap-3">
                            <item.icon size={20} className={item.color} />
                            <div>
                              <div className="font-bold text-white text-sm">{item.title}</div>
                              <div className="text-xs text-white/40">{item.desc}</div>
                            </div>
                          </div>
                          <Zap size={16} className="text-white/20 group-hover:text-purple-400 transition-colors" />
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* 4. PITCH DECK SUMMARY TAB */}
                {activeTab === 'pitch' && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                    <div className="bg-gradient-to-r from-purple-900/30 via-indigo-900/30 to-dark-950 p-5 rounded-2xl border border-purple-500/30">
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="text-lg font-bold text-white flex items-center gap-2">
                          <Rocket size={18} className="text-purple-400" /> Executive Pitch Summary
                        </h3>
                        <span className="text-[10px] font-mono bg-purple-500/20 text-purple-300 px-2.5 py-1 rounded-full border border-purple-500/30">
                          Pre-Seed / Early Stage
                        </span>
                      </div>
                      <div className="text-sm text-purple-100/90 leading-relaxed space-y-3 font-normal">
                        <p>
                          **Product:** WORK FLOW is the personal operating system for student productivity, combining task planning, deep focus lock-in, error analysis, and attendance strategy into one hyper-retentive web platform.
                        </p>
                        <p>
                          **Target Market:** 30 Million+ JEE, NEET, CBSE, and competitive exam students in India.
                        </p>
                        <p>
                          **Business Model:** Freemium B2C (₹199/mo Pro Tier for AI Insights, Error Matrix Spaced Repetition, and Premium Workflows).
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}

              </div>

              {/* Footer */}
              <div className="p-4 md:p-6 bg-dark-900/90 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/40">
                <span>WORK FLOW v1.2 (Beta) • Built by Ayush Raj</span>
                <span className="text-purple-400 font-medium">Turn your time into progress.</span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
