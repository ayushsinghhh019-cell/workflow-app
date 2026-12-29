'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Mic,
  MicOff,
  PhoneOff,
  Camera,
  CameraOff,
  Coins,
  ShieldCheck,
  ThumbsUp,
  ThumbsDown,
  AlertTriangle,
  Globe,
  Send,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import NovaCrest from '@/components/NovaCrest';
import { useTimerStore } from '@/store/useTimerStore';
import { useMistakeStore } from '@/store/useMistakeStore';
import { useCreditsStore } from '@/store/useCreditsStore';
import { getAuthedJsonHeaders } from '@/lib/auth-headers';
import { supabase } from '@/lib/supabase';
import type { PageId } from '@/components/Sidebar';

interface StudyFlowYaarProps {
  setCurrentPage?: (page: PageId) => void;
  embedded?: boolean;
  onBackToChat?: () => void;
}

type IntentMode = 'doubt' | 'viva' | 'mentor' | 'support';

interface CaptionLine {
  id: string;
  source: 'user' | 'model';
  text: string;
  isFinal: boolean;
}

const INTENT_OPTIONS: { id: IntentMode; label: string; shortHint: string }[] = [
  { id: 'doubt', label: 'Teach Doubt', shortHint: 'Step-by-step · English, Hindi & Hinglish' },
  { id: 'viva', label: 'Feynman Viva', shortHint: 'Explain back aloud; Nova catches gaps' },
  { id: 'mentor', label: 'Pep Talk', shortHint: 'Backlog triage & honest focus hype' },
  { id: 'support', label: 'Real Talk', shortHint: 'Late-night chill listener · zero judgment' },
];

function formatMmSs(totalSec: number): string {
  const s = Math.max(0, totalSec);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function StudyFlowYaar({ setCurrentPage, embedded = false, onBackToChat }: StudyFlowYaarProps) {
  const {
    user,
    sessions,
    currentStreak,
    launchFocusTask,
    showNotification,
  } = useTimerStore();
  const { mistakes, addMistake } = useMistakeStore();
  const { wallet, costs, refreshWallet, applyCreditBalance, setBillingModalOpen } = useCreditsStore();

  const [intent, setIntent] = useState<IntentMode>('doubt');
  const [callState, setCallState] = useState<'idle' | 'connecting' | 'live' | 'ended'>('idle');
  const [micMuted, setMicMuted] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [timeLeftSec, setTimeLeftSec] = useState(300);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [captions, setCaptions] = useState<CaptionLine[]>([]);
  const [actionLog, setActionLog] = useState<string[]>([]);
  const [textNudge, setTextNudge] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Post-call continuous improvement feedback
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [feedbackNote, setFeedbackNote] = useState('');
  const [selectedRating, setSelectedRating] = useState<'up' | 'down' | 'inaccurate' | 'unresolved' | null>(null);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const videoStreamRef = useRef<MediaStream | null>(null);
  const videoIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioRafRef = useRef<number | null>(null);
  const liveSessionRef = useRef<any>(null);
  const activeSessionMetaRef = useRef<{ sessionId: string; startedAtMs: number; maxSeconds: number } | null>(null);
  const cleaningUpRef = useRef(false);

  useEffect(() => {
    void refreshWallet();
  }, [refreshWallet]);

  const stopAudioMeter = useCallback(() => {
    if (audioRafRef.current !== null) {
      cancelAnimationFrame(audioRafRef.current);
      audioRafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const stopCameraTracks = useCallback(() => {
    if (videoIntervalRef.current) {
      clearInterval(videoIntervalRef.current);
      videoIntervalRef.current = null;
    }
    if (videoStreamRef.current) {
      videoStreamRef.current.getTracks().forEach((t) => t.stop());
      videoStreamRef.current = null;
    }
    if (videoElRef.current) {
      videoElRef.current.srcObject = null;
    }
    setCameraOn(false);
  }, []);

  const endCallCleanly = useCallback(
    async (reason?: string, showFeedbackAfter = true) => {
      if (cleaningUpRef.current) return;
      cleaningUpRef.current = true;

      stopAudioMeter();
      stopCameraTracks();

      if (audioStreamRef.current) {
        audioStreamRef.current.getTracks().forEach((t) => t.stop());
        audioStreamRef.current = null;
      }

      const sessionObj = liveSessionRef.current;
      liveSessionRef.current = null;
      if (sessionObj) {
        try {
          if (typeof sessionObj.complete === 'function') {
            await Promise.race([
              sessionObj.complete().catch(() => {}),
              new Promise((r) => setTimeout(r, 900)),
            ]);
          } else if (typeof sessionObj.detach === 'function') {
            sessionObj.detach();
          }
        } catch {}
      }

      const meta = activeSessionMetaRef.current;
      activeSessionMetaRef.current = null;
      if (meta) {
        const totalElapsed = Math.max(0, Math.round((Date.now() - meta.startedAtMs) / 1000));
        setElapsedSec(totalElapsed);
        try {
          const headers = await getAuthedJsonHeaders();
          const res = await fetch('/api/live/yaar/end', {
            method: 'POST',
            headers,
            keepalive: true,
            body: JSON.stringify({
              sessionId: meta.sessionId,
              elapsedSeconds: totalElapsed,
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (Number.isFinite(data?.creditsRemaining)) {
            applyCreditBalance(Number(data.creditsRemaining));
          }
        } catch {}
      }

      void refreshWallet();
      setMicMuted(false);
      setCallState(showFeedbackAfter ? 'ended' : 'idle');
      if (reason) {
        showNotification('Nova Live', reason, 'warning');
      }
      cleaningUpRef.current = false;
    },
    [stopAudioMeter, stopCameraTracks, applyCreditBalance, refreshWallet, showNotification],
  );

  // Automatic cleanup if student closes tab or navigates away
  useEffect(() => {
    const onPageHide = () => {
      if (activeSessionMetaRef.current) {
        void endCallCleanly(undefined, false);
      }
    };
    window.addEventListener('beforeunload', onPageHide);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('beforeunload', onPageHide);
      window.removeEventListener('pagehide', onPageHide);
      if (activeSessionMetaRef.current || audioStreamRef.current) {
        void endCallCleanly(undefined, false);
      }
    };
  }, [endCallCleanly]);

  // Countdown tick while live — automatically terminates call at limit
  useEffect(() => {
    if (callState !== 'live') return;
    const id = setInterval(() => {
      const meta = activeSessionMetaRef.current;
      if (!meta) return;
      const used = Math.floor((Date.now() - meta.startedAtMs) / 1000);
      const left = Math.max(0, meta.maxSeconds - used);
      setElapsedSec(used);
      setTimeLeftSec(left);
      if (left <= 0) {
        void endCallCleanly('Session limit reached—disconnecting cleanly.');
      }
    }, 1000);
    return () => clearInterval(id);
  }, [callState, endCallCleanly]);

  const attachAudioMeter = useCallback((stream: MediaStream) => {
    try {
      const AudioContextCtor = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextCtor) return;
      const ctx = new AudioContextCtor();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      src.connect(analyser);
      const bins = new Uint8Array(analyser.frequencyBinCount);
      let lastTick = 0;

      const sample = (now: number) => {
        if (!audioCtxRef.current) return;
        if (now - lastTick >= 60) {
          analyser.getByteFrequencyData(bins);
          let sum = 0;
          for (let i = 0; i < bins.length; i++) sum += bins[i];
          const avg = sum / Math.max(1, bins.length);
          setAudioLevel(Math.min(1, avg / 95));
          lastTick = now;
        }
        audioRafRef.current = requestAnimationFrame(sample);
      };
      audioRafRef.current = requestAnimationFrame(sample);
    } catch {}
  }, []);

  const executeLiveToolCall = useCallback(
    async (callId: string, name: string, argsRaw: Record<string, any>) => {
      let result: Record<string, any> = { status: 'ok' };
      try {
        if (name === 'start_focus_timer') {
          const subject = String(argsRaw?.subject || 'Physics');
          const mins = Math.min(90, Math.max(15, Number(argsRaw?.minutes) || 25));
          const topic = String(argsRaw?.topic || `Nova Sprint · ${subject}`);
          launchFocusTask({ title: topic, subject, minutes: mins });
          setActionLog((prev) => [`⏱ Queued ${mins}m ${subject} focus sprint`, ...prev]);
          result = { status: 'queued', subject, minutes: mins, topic };
        } else if (name === 'add_planner_task') {
          const title = String(argsRaw?.title || 'Focused revision block').trim();
          const subject = String(argsRaw?.subject || 'Physics');
          const now = new Date();
          const due = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
          if (user && !user.id.startsWith('guest-')) {
            await supabase.from('tasks').insert({
              user_id: user.id,
              title: `[${subject}] ${title}`,
              completed: false,
              due_date: due,
            });
          }
          setActionLog((prev) => [`📋 Added "${title}" (${subject})`, ...prev]);
          result = { status: 'added', title, due_date: due };
        } else if (name === 'save_mistake_note' && user) {
          const reason = ['conceptual', 'calculation', 'time', 'misread', 'formula'].includes(
            String(argsRaw?.error_reason),
          )
            ? (argsRaw.error_reason as 'conceptual' | 'calculation' | 'time' | 'misread' | 'formula')
            : 'conceptual';
          await addMistake(user.id, {
            subject: String(argsRaw?.subject || 'Physics'),
            chapter: String(argsRaw?.chapter || 'Concept Note'),
            question_text: String(argsRaw?.question_summary || 'Logged from Nova Live'),
            error_reason: reason,
            ai_takeaway: String(argsRaw?.takeaway || ''),
          });
          setActionLog((prev) => [`📓 Saved slip in Mistake Vault (${argsRaw?.chapter || argsRaw?.subject})`, ...prev]);
          result = { status: 'saved' };
        }
      } catch (e: any) {
        result = { status: 'error', message: e?.message || 'Action could not complete' };
      }

      if (liveSessionRef.current) {
        try {
          await liveSessionRef.current.send({
            event_type: 'function_result',
            call_id: callId,
            name,
            is_error: result.status === 'error',
            result: JSON.stringify(result),
          });
        } catch {}
      }
    },
    [launchFocusTask, user, addMistake],
  );

  const handleStartCall = async () => {
    setErrorMsg(null);
    setCaptions([]);
    setActionLog([]);
    setFeedbackSent(false);
    setSelectedRating(null);
    setFeedbackNote('');
    setCallState('connecting');

    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      audioStreamRef.current = mediaStream;
      attachAudioMeter(mediaStream);

      const weeklyMins = sessions.slice(0, 30).reduce((a, s) => a + (s.duration_minutes || 0), 0);
      const weakList = mistakes
        .slice(0, 3)
        .map((m) => `${m.subject}:${m.chapter || m.error_reason}`)
        .join(', ');
      const firstName =
        (typeof window !== 'undefined' &&
          (localStorage.getItem(user?.id ? `workflow_name_${user.id}` : 'workflow_name') ||
            localStorage.getItem('workflow_name'))) ||
        user?.user_metadata?.full_name ||
        'friend';
      const exam =
        (typeof window !== 'undefined' &&
          (localStorage.getItem(user?.id ? `workflow_exam_${user.id}` : 'workflow_exam') ||
            localStorage.getItem('workflow_exam'))) ||
        'JEE/NEET';

      const reqId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
      const headers = await getAuthedJsonHeaders(reqId);
      const res = await fetch('/api/live/yaar/session', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          intent,
          exam,
          firstName,
          streakDays: currentStreak,
          weeklyHours: `${Math.round(weeklyMins / 60)}h`,
          weakTopics: weakList,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        if (Number.isFinite(payload?.creditsRemaining)) {
          applyCreditBalance(Number(payload.creditsRemaining));
        }
        throw new Error(payload?.error || 'Could not start Nova Live call.');
      }

      if (Number.isFinite(payload?.creditsRemaining)) {
        applyCreditBalance(Number(payload.creditsRemaining));
      }

      const maxSeconds = Number(payload.maxDurationSeconds) || 300;
      activeSessionMetaRef.current = {
        sessionId: payload.sessionId,
        startedAtMs: Date.now(),
        maxSeconds,
      };
      setTimeLeftSec(maxSeconds);
      setElapsedSec(0);

      // Dynamically load WebRTC SDK pieces ONLY when user enters a call
      const { GoogleGenAI, InteractionWebRTCTransport } = await import('@google/genai');
      const clientAi = new GoogleGenAI({ apiKey: payload.authToken, apiVersion: 'v1beta' });
      const transport = new InteractionWebRTCTransport({
        mediaStream,
        audioElement: audioElRef.current ?? undefined,
      });

      const session = await clientAi.interactions.connect(
        payload.interactionId,
        { transport, api_version: 'v1beta' },
        { timeout_ms: 25_000 },
      );
      liveSessionRef.current = session;
      setCallState('live');

      void (async () => {
        try {
          for await (const event of session.receive() as AsyncIterable<any>) {
            if (!liveSessionRef.current) break;
            const et = event?.event_type;

            if (et === 'output.transcript.start' || et === 'output.transcript.delta' || et === 'output.transcript.stop') {
              const tId = String(event.transcript_id || `${event.source || 'model'}_live`);
              const source: 'user' | 'model' = event.source === 'user' ? 'user' : 'model';
              const chunk = String(event.text || '');
              const isFinal = et === 'output.transcript.stop' || event.transcription_type === 'final';

              setCaptions((prev) => {
                const idx = prev.findIndex((c) => c.id === tId);
                if (idx === -1) {
                  if (!chunk.trim()) return prev;
                  return [...prev.slice(-11), { id: tId, source, text: chunk, isFinal }];
                }
                const updated = [...prev];
                const existing = updated[idx];
                updated[idx] = {
                  ...existing,
                  text: event.text && et === 'output.transcript.stop' ? chunk || existing.text : existing.text + chunk,
                  isFinal,
                };
                return updated;
              });
            } else if (et === 'function_call') {
              void executeLiveToolCall(String(event.call_id), String(event.name), event.arguments || {});
            } else if (et === 'interaction.requires_reconnection') {
              session.detach();
              void endCallCleanly('Connection dropped—please start again cleanly.');
              break;
            } else if (et === 'interaction.completed' || et === 'interaction.cancelled') {
              void endCallCleanly();
              break;
            } else if (et === 'error') {
              setErrorMsg(event?.error?.message || 'Live voice hit a rate/connection limit.');
              void endCallCleanly();
              break;
            }
          }
        } catch (streamErr: any) {
          if (liveSessionRef.current) {
            setErrorMsg(streamErr?.message || 'Voice stream interrupted.');
            void endCallCleanly();
          }
        }
      })();
    } catch (err: any) {
      stopAudioMeter();
      if (audioStreamRef.current) {
        audioStreamRef.current.getTracks().forEach((t) => t.stop());
        audioStreamRef.current = null;
      }
      const failedMeta = activeSessionMetaRef.current;
      activeSessionMetaRef.current = null;
      if (failedMeta) {
        try {
          const headers = await getAuthedJsonHeaders();
          await fetch('/api/live/yaar/end', {
            method: 'POST',
            headers,
            body: JSON.stringify({
              sessionId: failedMeta.sessionId,
              elapsedSeconds: 0,
              failedHandshake: true,
            }),
          });
        } catch {}
      }
      setErrorMsg(err?.message || 'Microphone access or connection failed.');
      setCallState('idle');
      void refreshWallet();
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !micMuted;
    setMicMuted(nextMuted);
    if (liveSessionRef.current?.transport?.setAudioEnabled) {
      liveSessionRef.current.transport.setAudioEnabled(!nextMuted);
    } else if (audioStreamRef.current) {
      audioStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted;
      });
    }
  };

  const handleToggleCamera = async () => {
    if (cameraOn) {
      stopCameraTracks();
      return;
    }
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240, facingMode: 'environment' },
      });
      videoStreamRef.current = camStream;
      if (videoElRef.current) {
        videoElRef.current.srcObject = camStream;
      }
      setCameraOn(true);

      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = 240;
      const ctx = canvas.getContext('2d');

      videoIntervalRef.current = setInterval(() => {
        if (!liveSessionRef.current || !videoElRef.current || !ctx || videoElRef.current.readyState < 2) return;
        ctx.drawImage(videoElRef.current, 0, 0, 320, 240);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.65);
        const b64 = dataUrl.split(',')[1];
        if (b64 && b64.length < 60_000) {
          void liveSessionRef.current
            .send({
              event_type: 'input.video.append',
              data: b64,
              mime_type: 'image/jpeg',
            })
            .catch(() => {});
        }
      }, 1200);
    } catch {
      showNotification('Camera Unavailable', 'Grant camera permission to show your notebook.', 'warning');
      stopCameraTracks();
    }
  };

  const handleSendTextNudge = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = textNudge.trim();
    if (!clean || !liveSessionRef.current) return;
    setTextNudge('');
    setCaptions((prev) => [
      ...prev.slice(-11),
      { id: `txt_${Date.now()}`, source: 'user', text: clean, isFinal: true },
    ]);
    try {
      await liveSessionRef.current.send({
        event_type: 'input',
        content: [{ type: 'text', text: clean }],
        mode: 'immediate',
      });
    } catch {}
  };

  const handleToggleConsent = async () => {
    const nextConsent = !(wallet?.aiImprovementConsent ?? false);
    try {
      const headers = await getAuthedJsonHeaders();
      await fetch('/api/credits/wallet', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          aiImprovementConsent: nextConsent,
          isUnderageSafe: true,
        }),
      });
      await refreshWallet();
      showNotification(
        nextConsent ? 'Anonymized Eval Opt-In Enabled' : 'Eval Opt-In Paused',
        nextConsent
          ? 'Only stripped, consented quality snippets can help refine Nova.'
          : 'No conversation text will be stored for dataset evaluation.',
        'success',
      );
    } catch {}
  };

  const handleSubmitFeedback = async (
    rating: 'up' | 'down' | 'inaccurate' | 'unresolved',
    issueCategory = 'general',
  ) => {
    setSelectedRating(rating);
    try {
      const headers = await getAuthedJsonHeaders();
      const lastModelLine = [...captions].reverse().find((c) => c.source === 'model')?.text || '';
      const lastUserLine = [...captions].reverse().find((c) => c.source === 'user')?.text || '';
      await fetch('/api/ai/feedback', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          feature: 'yaar_live',
          rating,
          issueCategory,
          topic: intent,
          latencyMs: elapsedSec * 1000,
          studentNote: feedbackNote,
          promptSnippet: lastUserLine,
          responseSnippet: lastModelLine,
          consentedForEval: Boolean(wallet?.aiImprovementConsent),
        }),
      });
      setFeedbackSent(true);
    } catch {
      setFeedbackSent(true);
    }
  };

  const startCost = costs.yaar_start?.credits ?? 10;
  const minCost = costs.yaar_minute?.credits ?? 8;
  const callsToday = wallet?.yaarCallsToday ?? 0;
  const dailyLimit = wallet?.yaarDailyLimit ?? 3;
  const maxMins = wallet?.yaarMaxMinutes ?? 5;
  const balance = wallet?.creditsRemaining ?? 60;
  const needsUpgrade = callsToday >= dailyLimit || balance < startCost;

  const activeIntentMeta = INTENT_OPTIONS.find((o) => o.id === intent) || INTENT_OPTIONS[0];
  const latestCaption = captions[captions.length - 1] || null;
  const prevCaption = captions.length > 1 ? captions[captions.length - 2] : null;
  const isModelSpeaking = latestCaption?.source === 'model' && !latestCaption.isFinal;

  return (
    <div className="page-shell">
      <audio ref={audioElRef} autoPlay playsInline className="hidden" />

      {/* Serene Dark Obsidian-Indigo Voice Orb Stage */}
      <div
        className="min-h-[calc(100dvh-196px)] rounded-3xl border flex flex-col justify-between p-4 sm:p-8 relative overflow-hidden"
        style={{
          backgroundColor: '#0D111A',
          backgroundImage: 'radial-gradient(circle at 50% 42%, rgba(79,70,229,0.34), rgba(14,165,233,0.12) 38%, #0D111A 74%)',
          borderColor: 'rgba(255,255,255,0.09)',
          boxShadow: 'var(--shadow-lg)',
          color: '#FFFFFF',
        }}
      >
        {/* Top Minimal Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 relative z-10">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-2 font-display text-sm font-bold tracking-tight" style={{ color: '#FFFFFF' }}>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Nova · Live Voice
            </span>
            <button
              type="button"
              onClick={() => setBillingModalOpen(true)}
              className="font-mono-stat inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors hover:border-indigo-400"
              style={{
                background: 'rgba(255,255,255,0.08)',
                borderColor: 'rgba(255,255,255,0.16)',
                color: '#E0E7FF',
              }}
              title="Flow Credits & call limits"
            >
              <Coins size={11} style={{ color: '#FBBF24' }} />
              <span>{balance} FC</span>
              <span className="opacity-50">·</span>
              <span>
                {callsToday}/{dailyLimit} ({maxMins}m)
              </span>
            </button>
          </div>

          {/* Compact Vibe Pill Switcher */}
          <div
            className="flex flex-wrap sm:flex-nowrap items-center justify-center p-1 rounded-2xl sm:rounded-full border max-w-full"
            style={{
              background: 'rgba(255,255,255,0.06)',
              borderColor: 'rgba(255,255,255,0.14)',
            }}
          >
            {INTENT_OPTIONS.map((opt) => {
              const active = intent === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={callState !== 'idle'}
                  onClick={() => setIntent(opt.id)}
                  className="relative px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold shrink-0 transition-colors disabled:opacity-60"
                  style={{ color: active ? '#ffffff' : '#CBD5E1' }}
                >
                  {active && (
                    <motion.span
                      layoutId="voice-vibe-pill"
                      className="absolute inset-0 rounded-full"
                      style={{ background: '#4F46E5' }}
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* Back to Chat / Live Countdown */}
          <div className="flex items-center gap-2">
            {callState === 'live' ? (
              <span
                className="font-mono-stat text-xs font-bold px-3 py-1 rounded-full border"
                style={{
                  background: 'rgba(14,165,233,0.14)',
                  borderColor: 'rgba(56,189,248,0.35)',
                  color: '#7DD3FC',
                }}
              >
                {formatMmSs(timeLeftSec)} left
              </span>
            ) : (onBackToChat || setCurrentPage) ? (
              <button
                type="button"
                onClick={() => {
                  if (onBackToChat) onBackToChat();
                  else setCurrentPage?.('tutor');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors hover:bg-white/10"
                style={{
                  borderColor: 'rgba(255,255,255,0.16)',
                  color: '#E5E7EB',
                }}
              >
                <ArrowLeft size={13} />
                <span>Back to Chat</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Error Toast Banner */}
        {errorMsg && (
          <div
            className="max-w-lg mx-auto w-full px-4 py-3 rounded-2xl border text-xs font-medium flex items-center gap-2.5"
            style={{
              background: 'rgba(220,38,38,0.16)',
              borderColor: 'rgba(248,113,113,0.35)',
              color: '#FECACA',
            }}
          >
            <AlertTriangle size={15} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* IDLE ORB LAUNCHER */}
        {callState === 'idle' && (
          <>
            <div className="flex flex-col items-center text-center space-y-5 my-8 relative z-10">
              <button
                type="button"
                onClick={needsUpgrade ? () => setBillingModalOpen(true) : handleStartCall}
                className="group flex flex-col items-center gap-4 focus:outline-none"
              >
                <div className="transition-transform duration-300 group-hover:scale-105">
                  <NovaCrest
                    size="orb"
                    state="idle"
                    tone={intent === 'support' ? 'counselor' : 'accent'}
                  />
                </div>
                <span
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold shadow-lg transition-transform group-hover:scale-[1.03]"
                  style={{ background: needsUpgrade ? '#4F46E5' : 'var(--accent-grad)', color: '#FFFFFF' }}
                >
                  <Mic size={15} />
                  <span>{needsUpgrade ? 'Upgrade Plan for More Calls' : 'Tap to Start Live Voice'}</span>
                </span>
              </button>

              <div className="space-y-1 max-w-md">
                <div className="text-sm font-bold" style={{ color: '#FFFFFF' }}>{activeIntentMeta.label}</div>
                <p className="text-xs" style={{ color: '#A1A1AA' }}>
                  {activeIntentMeta.shortHint} · {startCost} FC start + {minCost} FC/min
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 relative z-10">
              <button
                type="button"
                onClick={handleToggleConsent}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-medium transition-colors"
                style={{
                  background: wallet?.aiImprovementConsent
                    ? 'rgba(16,185,129,0.12)'
                    : 'rgba(255,255,255,0.04)',
                  borderColor: wallet?.aiImprovementConsent
                    ? 'rgba(52,211,153,0.4)'
                    : 'rgba(255,255,255,0.1)',
                  color: wallet?.aiImprovementConsent ? '#6EE7B7' : '#D1D5DB',
                }}
              >
                <ShieldCheck size={13} />
                <span>
                  Private Call · Anon Eval: {wallet?.aiImprovementConsent ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          </>
        )}

        {/* CONNECTING */}
        {callState === 'connecting' && (
          <div className="flex flex-col items-center text-center space-y-5 my-10 relative z-10">
            <NovaCrest size="orb" state="thinking" />
            <div className="space-y-1">
              <h2 className="text-lg font-bold" style={{ color: '#FFFFFF' }}>Connecting Nova Live...</h2>
              <p className="text-xs" style={{ color: '#A1A1AA' }}>Allow microphone access to start talking.</p>
            </div>
          </div>
        )}

        {/* LIVE ACTIVE CALL STAGE */}
        {callState === 'live' && (
          <>
            <div className="flex flex-col items-center text-center space-y-5 my-4 relative z-10">
              {cameraOn && (
                <div
                  className="rounded-2xl overflow-hidden border max-w-[220px] shadow-lg"
                  style={{ borderColor: 'rgba(255,255,255,0.18)' }}
                >
                  <video ref={videoElRef} autoPlay playsInline muted className="w-full h-32 object-cover" />
                </div>
              )}

              <NovaCrest
                size="orb"
                state={isModelSpeaking ? 'speaking' : 'listening'}
                audioLevel={micMuted ? 0 : audioLevel}
                tone={intent === 'support' ? 'counselor' : 'accent'}
              />

              <div className="space-y-2 max-w-xl px-2">
                <div
                  className="text-[11px] font-bold uppercase tracking-widest"
                  style={{ color: isModelSpeaking ? '#67E8F9' : '#34D399' }}
                >
                  {micMuted
                    ? 'Mic Muted · Type Below'
                    : isModelSpeaking
                    ? 'Nova Speaking · Interrupt Anytime'
                    : 'Listening · Speak Naturally'}
                </div>

                {prevCaption && (
                  <p className="text-xs text-zinc-400 line-clamp-1 opacity-75">
                    {prevCaption.source === 'user' ? 'You: ' : 'Nova: '}
                    {prevCaption.text}
                  </p>
                )}

                <p className="text-base sm:text-xl font-medium leading-snug min-h-[3.25rem]" style={{ color: '#FFFFFF' }}>
                  {latestCaption
                    ? latestCaption.text
                    : '“Say Hey Nova, explain Rotational Motion — or ask in Hindi / Hinglish.”'}
                </p>

                {actionLog.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                    {actionLog.slice(0, 3).map((entry, idx) => (
                      <span
                        key={idx}
                        className="text-[11px] px-3 py-1 rounded-full font-semibold"
                        style={{
                          background: 'rgba(16,185,129,0.14)',
                          border: '1px solid rgba(52,211,153,0.35)',
                          color: '#6EE7B7',
                        }}
                      >
                        {entry}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Floating Glass Call Dock */}
            <form
              onSubmit={handleSendTextNudge}
              className="max-w-xl w-full mx-auto flex flex-wrap items-center gap-2 p-2 rounded-2xl border relative z-10"
              style={{
                background: 'rgba(255,255,255,0.06)',
                borderColor: 'rgba(255,255,255,0.14)',
              }}
            >
              <input
                type="text"
                value={textNudge}
                onChange={(e) => setTextNudge(e.target.value)}
                placeholder="Type formula or interrupt silently..."
                className="flex-1 min-w-[170px] bg-transparent outline-none px-2.5 text-sm"
                style={{ color: '#FFFFFF' }}
              />
              {textNudge.trim() && (
                <button
                  type="submit"
                  className="h-9 px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1"
                  style={{ background: '#4F46E5', color: '#FFFFFF' }}
                >
                  <Send size={13} />
                </button>
              )}
              <button
                type="button"
                onClick={handleToggleMute}
                className="h-9 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5"
                style={{
                  background: micMuted ? 'rgba(217,119,6,0.22)' : 'rgba(255,255,255,0.08)',
                  borderColor: micMuted ? 'rgba(251,191,36,0.45)' : 'rgba(255,255,255,0.14)',
                  color: micMuted ? '#FCD34D' : '#FFFFFF',
                }}
              >
                {micMuted ? <MicOff size={14} /> : <Mic size={14} />}
                <span>{micMuted ? 'Muted' : 'Mute'}</span>
              </button>
              <button
                type="button"
                onClick={handleToggleCamera}
                className="h-9 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5"
                style={{
                  background: cameraOn ? 'rgba(79,70,229,0.35)' : 'rgba(255,255,255,0.08)',
                  borderColor: cameraOn ? 'rgba(129,140,248,0.55)' : 'rgba(255,255,255,0.14)',
                  color: '#FFFFFF',
                }}
              >
                {cameraOn ? <CameraOff size={14} /> : <Camera size={14} />}
                <span>{cameraOn ? 'Hide Cam' : 'Notebook'}</span>
              </button>
              <button
                type="button"
                onClick={() => void endCallCleanly()}
                className="h-9 px-4 rounded-xl font-bold text-xs inline-flex items-center gap-1.5"
                style={{ background: '#dc2626', color: '#FFFFFF' }}
              >
                <PhoneOff size={14} />
                <span>End</span>
              </button>
            </form>
          </>
        )}

        {/* POST-CALL FEEDBACK */}
        {callState === 'ended' && (
          <div className="max-w-md w-full mx-auto rounded-2xl border p-6 space-y-4 my-auto relative z-10" style={{ background: 'rgba(255,255,255,0.06)', borderColor: 'rgba(255,255,255,0.14)' }}>
            <div className="flex items-center gap-3">
              <CheckCircle2 size={22} style={{ color: '#34D399' }} className="shrink-0" />
              <div>
                <h2 className="text-base font-bold" style={{ color: '#FFFFFF' }}>Call Ended ({formatMmSs(elapsedSec)})</h2>
                <p className="text-xs" style={{ color: '#A1A1AA' }}>1-tap feedback refines Nova’s pacing.</p>
              </div>
            </div>

            {!feedbackSent ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { rating: 'up' as const, issue: 'general', label: 'Clear & Helpful', icon: ThumbsUp },
                    { rating: 'down' as const, issue: 'clarity', label: 'Confusing', icon: ThumbsDown },
                    { rating: 'inaccurate' as const, issue: 'accuracy', label: 'Math Error', icon: AlertTriangle },
                    { rating: 'unresolved' as const, issue: 'language', label: 'Mic / Language', icon: Globe },
                  ].map((b) => (
                    <button
                      key={b.label}
                      type="button"
                      onClick={() => void handleSubmitFeedback(b.rating, b.issue)}
                      className="p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors"
                      style={{
                        background:
                          selectedRating === b.rating ? 'rgba(79,70,229,0.28)' : 'rgba(255,255,255,0.05)',
                        borderColor:
                          selectedRating === b.rating ? '#818CF8' : 'rgba(255,255,255,0.12)',
                        color: '#F4F4F5',
                      }}
                    >
                      <b.icon size={13} className="text-indigo-300" />
                      <span>{b.label}</span>
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={feedbackNote}
                  onChange={(e) => setFeedbackNote(e.target.value.slice(0, 200))}
                  placeholder="Optional note..."
                  className="w-full h-9 px-3 rounded-xl border bg-transparent text-xs text-white placeholder:text-zinc-500 outline-none"
                  style={{ borderColor: 'rgba(255,255,255,0.14)' }}
                />
              </div>
            ) : (
              <p className="text-xs font-semibold text-emerald-400">✓ Feedback saved — thank you!</p>
            )}

            <div className="flex gap-2.5 pt-1">
              {setCurrentPage && (
                <button
                  type="button"
                  onClick={() => setCurrentPage('timer')}
                  className="flex-1 h-10 rounded-xl border text-xs font-bold"
                  style={{ borderColor: 'rgba(255,255,255,0.18)', background: 'rgba(255,255,255,0.08)', color: '#FFFFFF' }}
                >
                  Focus Timer
                </button>
              )}
              <button
                type="button"
                onClick={() => setCallState('idle')}
                className="flex-1 h-10 rounded-xl text-xs font-bold"
                style={{ background: 'var(--accent-grad)', color: '#FFFFFF' }}
              >
                New Call
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
