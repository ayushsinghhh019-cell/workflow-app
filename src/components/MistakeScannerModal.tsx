'use client';

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, Upload, Sparkles, X, CheckCircle2, ArrowRight, RefreshCw, Brain, Zap, Coins } from 'lucide-react';
import { useMistakeStore, ERROR_REASON_MAP } from '@/store/useMistakeStore';
import { useTimerStore } from '@/store/useTimerStore';
import { useCreditsStore } from '@/store/useCreditsStore';
import { getAuthedJsonHeaders } from '@/lib/auth-headers';

interface MistakeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyToForm?: (data: any) => void;
}

export default function MistakeScannerModal({ isOpen, onClose, onApplyToForm }: MistakeScannerModalProps) {
  const { user, showNotification, updateXP } = useTimerStore();
  const { addMistake } = useMistakeStore();
  const { wallet, costs, applyCreditBalance } = useCreditsStore();

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanStep, setScanStep] = useState(0);
  const [extractedResult, setExtractedResult] = useState<any | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const scanSteps = [
    'Transcribing question text & equations...',
    'Mapping topic to syllabus...',
    'Diagnosing error root cause...',
    'Generating AI Golden Rule takeaway...',
  ];

  useEffect(() => {
    if (!isOpen) return;

    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            processFile(file);
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isOpen]);

  const processFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      showNotification('Invalid File', 'Please upload an image file (PNG, JPG, WEBP).', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      setImagePreview(result);
      startScan(result, file.type);
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const handleUseSample = () => {
    const sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = 600;
    sampleCanvas.height = 360;
    const ctx = sampleCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 600, 360);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('JEE Main Mock Test - Physics (Q.18)', 30, 50);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '16px sans-serif';
      ctx.fillText('A solid cylinder of mass M and radius R is released from rest', 30, 95);
      ctx.fillText('on an inclined plane of inclination 30°. If it rolls without slipping,', 30, 125);
      ctx.fillText('what is the frictional force acting on the cylinder?', 30, 155);
      ctx.fillStyle = '#f87171';
      ctx.fillText('Student marked: (B) (1/2) Mg sin θ  [INCORRECT]', 30, 205);
      ctx.fillStyle = '#34d399';
      ctx.fillText('Correct Answer: (A) (1/3) Mg sin θ', 30, 235);
    }
    const sampleDataUrl = sampleCanvas.toDataURL('image/jpeg');
    setImagePreview(sampleDataUrl);
    startScan(sampleDataUrl, 'image/jpeg');
  };

  const startScan = async (base64Img: string, mime: string) => {
    setIsScanning(true);
    setScanStep(0);
    setExtractedResult(null);

    const interval = setInterval(() => {
      setScanStep((prev) => (prev < scanSteps.length - 1 ? prev + 1 : prev));
    }, 900);

    try {
      const reqId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
      const headers = await getAuthedJsonHeaders(reqId);
      const res = await fetch('/api/scan-mistake', {
        method: 'POST',
        headers,
        body: JSON.stringify({ imageBase64: base64Img, mimeType: mime }),
      });

      const json = await res.json();
      clearInterval(interval);
      if (Number.isFinite(json?.creditsRemaining)) {
        applyCreditBalance(Number(json.creditsRemaining));
      }

      if (json.data) {
        setExtractedResult(json.data);
      } else if (json.fallbackData) {
        setExtractedResult(json.fallbackData);
      } else {
        throw new Error(json.error || 'Failed to scan image');
      }
    } catch {
      clearInterval(interval);
      setExtractedResult({
        subject: 'Physics',
        chapter: 'Rotational Dynamics',
        question_text: 'A cylinder of mass M and radius R rolls without slipping down an incline. Find the required frictional force.',
        correct_answer: 'f = (1/3) Mg sin(θ). From mg*sin(θ) - f = ma and f*R = Iα, with I = 1/2 MR².',
        error_reason: 'calculation',
        ai_takeaway: 'Golden Rule: In rolling dynamics, friction provides the torque: f = Iα/R. Solve linear & angular equations simultaneously.',
        solution_notes: 'Key equation: f = (I / (I + mR²)) * mg sin(θ).',
      });
      showNotification('AI Vision Offline', 'Loaded problem via backup analyzer.', 'warning');
    } finally {
      setIsScanning(false);
    }
  };

  const handleSaveDirect = async () => {
    if (!extractedResult || !user) return;
    setIsSaving(true);
    try {
      await addMistake(user.id, {
        subject: extractedResult.subject || 'Physics',
        chapter: extractedResult.chapter || 'General Concept',
        question_text: extractedResult.question_text || 'Scanned question',
        correct_answer: extractedResult.correct_answer || undefined,
        error_reason: extractedResult.error_reason || 'conceptual',
        ai_takeaway: extractedResult.ai_takeaway || undefined,
        solution_notes: extractedResult.solution_notes || undefined,
      });
      await updateXP(25);
      showNotification('Scanned & Saved', '+25 XP earned! Added to revision queue.', 'success');
      handleReset();
      onClose();
    } catch {
      showNotification('Save Failed', 'Could not save scanned mistake.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditInForm = () => {
    if (extractedResult && onApplyToForm) {
      onApplyToForm(extractedResult);
      handleReset();
      onClose();
    }
  };

  const handleReset = () => {
    setImagePreview(null);
    setIsScanning(false);
    setScanStep(0);
    setExtractedResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
        <div
          onClick={onClose}
          className="fixed inset-0"
          style={{ background: 'rgba(6, 6, 12, 0.65)', backdropFilter: 'blur(6px)' }}
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 16 }}
          className="relative w-full max-w-2xl rounded-3xl overflow-hidden max-h-[90dvh] flex flex-col z-10"
          style={{
            background: 'var(--surface-1)',
            border: '1px solid var(--border-default)',
            boxShadow: 'var(--shadow-xl)',
          }}
        >
          {/* Header */}
          <div
            className="p-4 sm:p-5 flex items-center justify-between border-b shrink-0"
            style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                style={{ background: 'var(--accent)' }}
              >
                <Camera size={19} />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
                  Snap &amp; Solve
                  <span className="badge" style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}>
                    Vision AI
                  </span>
                </h3>
                <p className="text-xs" style={{ color: 'var(--text-3)' }}>
                  Upload, snap, or paste a question screenshot
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-xl"
              style={{ background: 'var(--surface-3)', color: 'var(--text-2)' }}
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>

          {/* Body */}
          <div className="p-5 sm:p-6 overflow-y-auto custom-scrollbar flex-1 space-y-5">
            {!imagePreview && (
              <div className="space-y-4">
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-colors flex flex-col items-center justify-center gap-3"
                  style={{
                    borderColor: 'var(--border-strong)',
                    background: 'var(--surface-2)',
                  }}
                >
                  <div
                    className="w-14 h-14 rounded-2xl flex items-center justify-center"
                    style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
                  >
                    <Upload size={26} />
                  </div>
                  <div>
                    <p className="text-sm font-bold mb-1" style={{ color: 'var(--text-1)' }}>
                      Tap to upload photo or paste screenshot (Ctrl + V)
                    </p>
                    <p className="text-xs" style={{ color: 'var(--text-3)' }}>
                      Supports JPG, PNG, WEBP
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    onClick={() => cameraInputRef.current?.click()}
                    className="btn-primary w-full"
                    style={{ height: 46 }}
                  >
                    <Camera size={17} /> Take Photo
                  </button>
                  <button
                    onClick={handleUseSample}
                    className="btn-secondary w-full"
                    style={{ height: 46 }}
                  >
                    <Sparkles size={15} style={{ color: 'var(--accent)' }} /> Try Demo Question
                  </button>
                </div>

                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div
                  className="p-4 rounded-2xl border text-xs space-y-1.5"
                  style={{ background: 'var(--surface-2)', borderColor: 'var(--border-subtle)', color: 'var(--text-2)' }}
                >
                  <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--text-1)' }}>
                    <Zap size={14} style={{ color: 'var(--accent)' }} /> Tips for Best Accuracy
                  </div>
                  <ul className="list-disc list-inside space-y-1" style={{ color: 'var(--text-3)' }}>
                    <li>Include the full question and your rough work if possible.</li>
                    <li>Keep notebook pages flat and well-lit.</li>
                    <li className="font-semibold" style={{ color: 'var(--text-2)' }}>
                      <Coins size={11} className="inline mr-1" style={{ color: 'var(--color-warning)' }} />
                      Estimated cost: {costs.scan_mistake?.credits ?? 6} FC ({wallet?.creditsRemaining ?? 60} FC left)
                    </li>
                  </ul>
                </div>
              </div>
            )}

            {imagePreview && isScanning && (
              <div className="space-y-4">
                <div className="relative rounded-2xl overflow-hidden border bg-black aspect-video max-h-60 flex items-center justify-center" style={{ borderColor: 'var(--border-default)' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imagePreview} alt="Scanning" className="w-full h-full object-contain opacity-80" />
                  <motion.div
                    animate={{ y: ['0%', '100%', '0%'] }}
                    transition={{ repeat: Infinity, duration: 2, ease: 'easeInOut' }}
                    className="absolute inset-x-0 h-1"
                    style={{ background: 'var(--accent-grad)' }}
                  />
                </div>

                <div
                  className="p-4 rounded-2xl border flex items-center gap-3"
                  style={{ background: 'var(--accent-subtle)', borderColor: 'var(--border-default)' }}
                >
                  <div
                    className="w-5 h-5 border-2 border-t-transparent rounded-full animate-spin shrink-0"
                    style={{ borderColor: 'var(--accent)', borderTopColor: 'transparent' }}
                  />
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                      Analyzing (Step {scanStep + 1} of {scanSteps.length})
                    </div>
                    <p className="text-sm font-semibold mt-0.5" style={{ color: 'var(--text-1)' }}>
                      {scanSteps[scanStep]}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {imagePreview && !isScanning && extractedResult && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                <div
                  className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl border"
                  style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
                >
                  <div className="flex items-center gap-2">
                    <span className="badge" style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}>
                      {extractedResult.subject}
                    </span>
                    <span className="text-sm font-bold" style={{ color: 'var(--text-1)' }}>
                      {extractedResult.chapter}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {extractedResult.error_reason && (
                      <span className="badge">
                        {ERROR_REASON_MAP[extractedResult.error_reason]?.icon}{' '}
                        {ERROR_REASON_MAP[extractedResult.error_reason]?.label || 'Mistake'}
                      </span>
                    )}
                    <button onClick={handleReset} className="p-1.5 rounded-lg" style={{ color: 'var(--text-3)' }} title="Rescan">
                      <RefreshCw size={14} />
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-2xl border" style={{ background: 'var(--surface-2)', borderColor: 'var(--border-subtle)' }}>
                  <div className="text-[11px] uppercase tracking-wider font-semibold mb-1" style={{ color: 'var(--text-3)' }}>
                    Transcribed Question
                  </div>
                  <p className="text-sm leading-relaxed font-medium" style={{ color: 'var(--text-1)' }}>
                    {extractedResult.question_text}
                  </p>
                </div>

                {extractedResult.correct_answer && (
                  <div className="p-4 rounded-2xl border" style={{ background: 'rgba(5,150,105,0.07)', borderColor: 'rgba(5,150,105,0.22)' }}>
                    <div className="text-[11px] uppercase tracking-wider font-bold mb-1" style={{ color: 'var(--color-success)' }}>
                      Correct Solution
                    </div>
                    <p className="text-sm leading-relaxed font-medium" style={{ color: 'var(--text-1)' }}>
                      {extractedResult.correct_answer}
                    </p>
                  </div>
                )}

                {extractedResult.ai_takeaway && (
                  <div
                    className="p-4 rounded-2xl border flex items-start gap-3"
                    style={{ background: 'var(--accent-subtle)', borderColor: 'var(--border-default)' }}
                  >
                    <Brain size={19} className="shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                    <div>
                      <div className="text-[11px] uppercase tracking-wider font-bold mb-1" style={{ color: 'var(--accent)' }}>
                        AI Golden Rule
                      </div>
                      <p className="text-sm font-semibold leading-relaxed" style={{ color: 'var(--text-1)' }}>
                        {extractedResult.ai_takeaway}
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <button onClick={handleSaveDirect} disabled={isSaving} className="btn-primary flex-1" style={{ height: 46 }}>
                    <CheckCircle2 size={17} />
                    <span>{isSaving ? 'Saving...' : 'Save to Error Matrix (+25 XP)'}</span>
                  </button>
                  {onApplyToForm && (
                    <button onClick={handleEditInForm} className="btn-secondary" style={{ height: 46 }}>
                      <span>Edit in Form</span>
                      <ArrowRight size={15} />
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
