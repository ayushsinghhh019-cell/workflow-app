'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PageId } from '@/components/Sidebar';
import {
  X,
  ExternalLink,
  Twitter,
  Linkedin,
  Instagram,
  Mail,
  Copy,
  Check,
} from 'lucide-react';

interface FoundersHubProps {
  setCurrentPage?: (page: PageId) => void;
}

export default function FoundersHub({}: FoundersHubProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleCopyEmail = () => {
    navigator.clipboard.writeText('ayushraj.builds@gmail.com');
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2000);
  };

  return (
    <>
      {/* Top Header Three-Bar Trigger */}
      <div className="fixed top-3.5 right-3.5 md:top-4 md:right-8 z-40 flex items-center gap-2">
        <motion.button
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setIsOpen(true)}
          title="Connect with Founder"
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

      {/* Connect with Founder Modal */}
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
              className="relative w-full max-w-xl max-h-[90dvh] flex flex-col rounded-3xl overflow-hidden z-10"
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
                  <img
                    src="/logo.png"
                    alt="Study Flow AI"
                    className="w-12 h-12 rounded-2xl object-cover shrink-0 shadow-sm"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-0.5">
                      <h2 className="text-lg sm:text-xl font-bold" style={{ color: 'var(--text-1)' }}>
                        Connect with Founder
                      </h2>
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider"
                        style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
                      >
                        Ayush Raj
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-medium" style={{ color: 'var(--text-3)' }}>
                      Study Flow AI • Reach out anytime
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

              {/* Connect Cards */}
              <div className="p-5 sm:p-6 overflow-y-auto custom-scrollbar flex-1 space-y-4">
                <p className="text-sm" style={{ color: 'var(--text-2)' }}>
                  Follow the Study Flow AI journey or send feedback directly:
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
