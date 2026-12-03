import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, BookOpen, ShieldCheck, AlertCircle } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Terms of Service — Study Flow AI',
  description: 'Official Terms of Service for Study Flow AI.',
};

export default function TermsOfService() {
  return (
    <main className="min-h-screen bg-[#030014] text-white selection:bg-purple-500 selection:text-white py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        {/* Back Link */}
        <Link 
          href="/" 
          className="inline-flex items-center gap-2 text-sm text-purple-400 hover:text-purple-300 transition-colors mb-8 group"
        >
          <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" />
          Back to Work Flow AI
        </Link>

        {/* Header */}
        <div className="border-b border-white/10 pb-8 mb-8">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <BookOpen size={22} />
            </div>
            <span className="text-xs uppercase font-extrabold tracking-wider bg-purple-500/10 text-purple-300 px-3 py-1 rounded-full border border-purple-500/20">
              Terms & Conditions
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white mb-2">
            Terms of Service
          </h1>
          <p className="text-white/60 text-sm">
            Last updated: October 14, 2026 • Governs your use of Work Flow AI web and mobile applications.
          </p>
        </div>

        {/* Content */}
        <div className="space-y-8 text-white/80 leading-relaxed text-sm sm:text-base">
          <section className="bg-white/5 border border-white/10 rounded-2xl p-6 backdrop-blur-xl">
            <h2 className="text-xl font-bold text-white mb-2">1. Acceptance of Terms</h2>
            <p>
              By accessing or using Work Flow AI ("the Service"), you agree to be bound by these Terms. If you do not agree, please do not use the application.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-white">2. Acceptable Use</h2>
            <p className="text-white/70">
              Work Flow AI is designed for academic, productivity, and focus enhancement. You agree not to:
            </p>
            <ul className="list-disc pl-5 text-white/70 space-y-1.5">
              <li>Reverse engineer, disassemble, or tamper with core focus tracking mechanisms.</li>
              <li>Attempt to scrape, overload, or disrupt our AI API endpoints or database infrastructure.</li>
              <li>Upload malicious, infringing, or illegal imagery through the mistake scanner.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-white">3. Academic & Informational Disclaimer</h2>
            <p className="text-white/70">
              The "Bunk Meter" and attendance calculations are mathematical aids designed to assist self-study planning. They do not override your institution's official administrative guidelines. AI tutoring and mistake feedback are intended as academic supplementary guidance and should be verified with official textbook solutions.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-white">4. Modifications & Termination</h2>
            <p className="text-white/70">
              We reserve the right to improve, update, or discontinue features of Work Flow AI at any time. We may suspend access for accounts that violate safety guidelines or abuse automated endpoints.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-white">5. Contact</h2>
            <p className="text-white/70">
              Questions regarding these Terms can be addressed to: <span className="text-purple-300 font-semibold">ayushraj.builds@gmail.com</span>.
            </p>
          </section>
        </div>

        {/* Footer */}
        <div className="border-t border-white/10 mt-12 pt-6 text-center text-xs text-white/40">
          © 2026 Work Flow AI. All rights reserved.
        </div>
      </div>
    </main>
  );
}
