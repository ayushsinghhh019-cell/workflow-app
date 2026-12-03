import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Shield, Lock, Eye, Trash2, Mail, CheckCircle2 } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Privacy Policy — Study Flow AI',
  description: 'Official Privacy Policy and Data Safety disclosures for Study Flow AI.',
};

export default function PrivacyPolicy() {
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
              <Shield size={22} />
            </div>
            <span className="text-xs uppercase font-extrabold tracking-wider bg-purple-500/10 text-purple-300 px-3 py-1 rounded-full border border-purple-500/20">
              Legal & Compliance
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white mb-2">
            Privacy Policy
          </h1>
          <p className="text-white/60 text-sm">
            Last updated: October 14, 2026 • Effective immediately for Work Flow AI users globally.
          </p>
        </div>

        {/* Content */}
        <div className="space-y-8 text-white/80 leading-relaxed text-sm sm:text-base">
          <section className="bg-white/5 border border-white/10 rounded-2xl p-6 backdrop-blur-xl">
            <h2 className="text-xl font-bold text-white mb-3 flex items-center gap-2">
              <Eye size={20} className="text-cyan-400" /> 1. Overview & Commitment
            </h2>
            <p>
              Work Flow AI ("we", "our", or "the app"), founded by Ayush Raj, is dedicated to protecting student and user privacy. We build software to empower deep cognitive focus and learning, not to harvest or monetize personal data. We do not sell personal data to data brokers or advertisers.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Lock size={20} className="text-purple-400" /> 2. Information We Collect
            </h2>
            <ul className="space-y-3 list-disc pl-5 text-white/70">
              <li>
                <strong className="text-white">Account Information:</strong> When you register or sign in via Google OAuth or email, we receive your email address, display name, and unique authentication identifier securely managed through Supabase.
              </li>
              <li>
                <strong className="text-white">Productivity & Study Metrics:</strong> Focus timer durations, subjects, streaks, level XP, attendance logs, and mistake notebook entries created by you.
              </li>
              <li>
                <strong className="text-white">Uploaded Test Images:</strong> When you use the "Snap & Solve" AI mistake scanner, images of academic test questions you upload or photograph are processed ephemerally to parse text and equations.
              </li>
              <li>
                <strong className="text-white">Technical Telemetry:</strong> Device type, browser user-agent, and anonymized performance metrics to ensure 60 FPS performance and prevent crashes.
              </li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <CheckCircle2 size={20} className="text-emerald-400" /> 3. Device Permissions & Usage
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                <h3 className="font-semibold text-white mb-1">Camera Permission</h3>
                <p className="text-xs text-white/60">
                  Used solely when you explicitly tap the camera button to take a picture of a handwritten or printed exam question. No background photos are ever taken.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                <h3 className="font-semibold text-white mb-1">Photo Library / Storage</h3>
                <p className="text-xs text-white/60">
                  Used strictly to allow you to select a saved screenshot or test photo for academic OCR diagnosis.
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Shield size={20} className="text-amber-400" /> 4. AI Processing & Third Parties
            </h2>
            <p className="text-white/70">
              Work Flow AI interfaces with Google Gemini API models to deliver AI tutoring, study schedule generation, and mistake OCR. Prompts and uploaded exam snippets sent to the API are processed according to Google Cloud enterprise data privacy standards and are not retained to train public third-party foundation models.
            </p>
          </section>

          <section className="bg-red-500/10 border border-red-500/20 rounded-2xl p-6">
            <h2 className="text-xl font-bold text-red-200 mb-2 flex items-center gap-2">
              <Trash2 size={20} className="text-red-400" /> 5. Data Retention & Account Deletion Policy
            </h2>
            <p className="text-white/80 text-sm mb-3">
              In strict accordance with Google Play Developer Policies and global privacy regulations (GDPR / CCPA / DPDP), you retain full control over your data:
            </p>
            <ul className="list-disc pl-5 text-xs sm:text-sm text-white/70 space-y-2 mb-4">
              <li>
                <strong>In-App Deletion:</strong> You can delete all local session data and clear your account directly inside the Profile settings of Work Flow AI.
              </li>
              <li>
                <strong>Complete Server Erasure:</strong> To request a permanent deletion of your Supabase authentication record, profile, and all associated study logs, send an email from your registered address to <strong className="text-white">ayushraj.builds@gmail.com</strong> with the subject line <em>"Account Deletion Request"</em>. Requests are executed within 7 business days.
              </li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Mail size={20} className="text-blue-400" /> 6. Contact Us
            </h2>
            <p className="text-white/70">
              If you have any questions or feedback regarding this Privacy Policy or your data, please contact the founder directly:
            </p>
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 inline-block text-sm">
              <p className="font-bold text-white">Ayush Raj — Founder & Lead Developer</p>
              <p className="text-purple-300">Email: ayushraj.builds@gmail.com</p>
              <p className="text-white/50 text-xs mt-1">Work Flow AI • Global Student Performance Systems</p>
            </div>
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
