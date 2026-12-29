'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Mic,
  MicOff,
  PhoneOff,
  Camera,
  CameraOff,
  Coins,
  Sparkles,
  ShieldCheck,
  ThumbsUp,
  ThumbsDown,
  AlertTriangle,
  Globe,
  Send,
  Zap,
  Clock,
  CheckCircle2,
  Brain,
  Heart,
  BookOpen,
} from 'lucide-react';
import { useTimerStore } from '@/store/useTimerStore';
import { useMistakeStore } from '@/store/useMistakeStore';
import { useCreditsStore } from '@/store/useCreditsStore';
import { getAuthedJsonHeaders } from '@/lib/auth-headers';
import { supabase } from '@/lib/supabase';
import type { PageId } from '@/components/Sidebar';

interface StudyFlowYaarProps {
  setCurrentPage?: (page: PageId) => void;
  embedded?: boolean;
}

type IntentMode = 'doubt' | 'viva' | 'mentor' | 'support';

interface CaptionLine {
  id: string;
  source: 'user' | 'model';
  text: string;
  isFinal: boolean;
}

const INTENT_OPTIONS: { id: IntentMode; label: string; desc: string; icon: React.ElementType }[] = [
  { id: 'doubt', label: 'Crack a Doubt', desc: 'No textbook jargon — simple step-by-step', icon: BookOpen },
  { id: 'viva', label: 'Feynman Viva', desc: 'Teach Nova back; get caught if you bluff', icon: Brain },
  { id: 'mentor', label: 'Real-Talk Mentor', desc: 'Backlog triage, pacing & focus hype', icon: Zap },
  { id: 'support', label: 'Vent / Unwind', desc: 'Late-night chill friend when stress peaks', icon: Heart },
];

function formatMmSs(totalSec: number): string {
  const s = Math.max(0, totalSec);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function StudyFlowYaar({ setCurrentPage, embedded = false }: StudyFlowYaarProps) {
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
  const liveSessionRef = useRef<any>(null);
  const activeSessionMetaRef = useRef<{ sessionId: string; startedAtMs: number; maxSeconds: number } | null>(null);
  const cleaningUpRef = useRef(false);

  useEffect(() => {
    void refreshWallet();
  }, [refreshWallet]);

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
    [stopCameraTracks, applyCreditBalance, refreshWallet, showNotification],
  );

  // Automatic cleanup if student closes tab or switches away from StudyFlow Yaar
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

  const executeLiveToolCall = useCallback(
    async (callId: string, name: string, argsRaw: Record<string, any>) => {
      let result: Record<string, any> = { status: 'ok' };
      try {
        if (name === 'start_focus_timer') {
          const subject = String(argsRaw?.subject || 'Physics');
          const mins = Math.min(90, Math.max(15, Number(argsRaw?.minutes) || 25));
          const topic = String(argsRaw?.topic || `Nova Sprint · ${subject}`);
          launchFocusTask({ title: topic, subject, minutes: mins });
          setActionLog((prev) => [`⏱ Queued ${mins}m ${subject} focus sprint (${topic})`, ...prev]);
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
          setActionLog((prev) => [`📋 Added "${title}" (${subject}) to Today's Planner`, ...prev]);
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

      // Dynamically load WebRTC SDK pieces ONLY when user actually enters a call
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

      // Snap <= 1 FPS compact JPEG (< 48 KiB) over DataChannel only while toggled ON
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

  return (
    <div className={embedded ? 'space-y-5' : 'page-shell space-y-6'}>
      <audio ref={audioElRef} autoPlay playsInline className="hidden" />

      {/* Header (Standalone only; embedded uses Nova unified header) */}
      {!embedded ? (
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="section-eyebrow">Nova · Zero-Lag Voice</p>
            <h1 className="page-title mt-1">Nova Live</h1>
            <p className="page-subtitle">
              Your bilingual study buddy, step-by-step teacher, mentor &amp; stress listener.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border tabular-nums"
              style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)', color: 'var(--text-1)' }}
            >
              <Coins size={14} style={{ color: 'var(--color-warning)' }} />
              {balance} FC left
            </span>
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border tabular-nums"
              style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)', color: 'var(--text-2)' }}
            >
              <Clock size={13} style={{ color: 'var(--accent)' }} />
              Today: {callsToday}/{dailyLimit} calls ({maxMins}m max)
            </span>
          </div>
        </header>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border tabular-nums"
            style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)', color: 'var(--text-2)' }}
          >
            <Clock size={13} style={{ color: 'var(--accent)' }} />
            Today: {callsToday}/{dailyLimit} live calls ({maxMins}m max)
          </span>
        </div>
      )}

      {errorMsg && (
        <div
          className="p-4 rounded-2xl border text-sm font-medium flex items-center gap-2.5"
          style={{
            background: 'rgba(220,38,38,0.08)',
            borderColor: 'rgba(220,38,38,0.22)',
            color: 'var(--color-danger)',
          }}
        >
          <AlertTriangle size={16} className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* IDLE / LOBBY */}
      {callState === 'idle' && (
        <div className="space-y-5">
          <div className="card p-5 sm:p-7 space-y-5">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
                Pick Your Vibe for This Call
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mt-3">
                {INTENT_OPTIONS.map((opt) => {
                  const active = intent === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setIntent(opt.id)}
                      className="relative p-4 rounded-2xl border text-left transition-all hover:-translate-y-0.5"
                      style={{
                        background: active ? 'var(--accent-subtle)' : 'var(--surface-1)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-default)',
                        boxShadow: active ? 'var(--shadow-sm)' : 'none',
                      }}
                    >
                      {active && (
                        <span
                          className="absolute top-3.5 right-3.5 w-2 h-2 rounded-full"
                          style={{ background: 'var(--accent)' }}
                        />
                      )}
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center mb-2.5"
                        style={{
                          background: active ? 'var(--accent)' : 'var(--surface-3)',
                          color: active ? '#fff' : 'var(--text-2)',
                        }}
                      >
                        <opt.icon size={17} />
                      </div>
                      <div className="text-sm font-bold" style={{ color: 'var(--text-1)' }}>
                        {opt.label}
                      </div>
                      <p className="text-xs mt-0.5" style={{ color: 'var(--text-2)' }}>
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              className="p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              style={{ background: 'var(--surface-0)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="space-y-1 text-xs" style={{ color: 'var(--text-2)' }}>
                <div className="font-bold text-sm flex items-center gap-1.5" style={{ color: 'var(--text-1)' }}>
                  <Sparkles size={15} style={{ color: 'var(--accent)' }} />
                  Auto-detects English, Hindi &amp; Hinglish · Estimated cost: {startCost} FC start + {minCost} FC/min
                </div>
                <p>
                  Loads only during your call and disconnects mic cleanly on hangup or tab close. Zero background drain.
                </p>
              </div>

              <button
                type="button"
                onClick={balance < startCost || callsToday >= dailyLimit ? () => setBillingModalOpen(true) : handleStartCall}
                className="btn-primary h-12 px-7 text-sm shrink-0"
              >
                <Mic size={16} />
                {callsToday >= dailyLimit || balance < startCost
                  ? 'Upgrade Plan for More Calls'
                  : 'Start Live Voice Call'}
              </button>
            </div>
          </div>

          {/* Privacy & Safety Card */}
          <div className="card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <ShieldCheck size={18} style={{ color: 'var(--color-success)' }} className="shrink-0 mt-0.5" />
              <div className="text-xs space-y-0.5" style={{ color: 'var(--text-2)' }}>
                <div className="font-bold" style={{ color: 'var(--text-1)' }}>
                  Privacy &amp; Age-Safe Protection
                </div>
                <p>
                  Private voice calls are never used to train models automatically. Emotional support mode offers friendly listening and never replaces professional medical or psychological care.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleConsent}
              className="px-3 py-2 rounded-xl border text-xs font-semibold shrink-0"
              style={{
                background: wallet?.aiImprovementConsent ? 'rgba(5,150,105,0.08)' : 'var(--surface-3)',
                borderColor: wallet?.aiImprovementConsent ? 'rgba(5,150,105,0.3)' : 'var(--border-default)',
                color: wallet?.aiImprovementConsent ? 'var(--color-success)' : 'var(--text-2)',
              }}
            >
              {wallet?.aiImprovementConsent ? 'Anon Eval Consent: ON' : 'Anon Eval Consent: OFF'}
            </button>
          </div>
        </div>
      )}

      {/* CONNECTING */}
      {callState === 'connecting' && (
        <div className="card p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center animate-pulse" style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}>
            <Mic size={22} />
          </div>
          <h2 className="text-lg font-bold" style={{ color: 'var(--text-1)' }}>
            Connecting to Nova Live...
          </h2>
          <p className="text-xs" style={{ color: 'var(--text-3)' }}>
            Allow microphone access when prompted. Starting secure voice stream.
          </p>
        </div>
      )}

      {/* LIVE CALL VIEW */}
      {callState === 'live' && (
        <div className="space-y-4">
          <div className="card-hero p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center gap-3">
                <div className="flex items-end gap-0.5 h-4 px-1.5" aria-hidden="true">
                  <span className="w-1 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="w-1 h-4 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="w-1 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                </div>
                <span className="text-sm font-bold" style={{ color: 'var(--text-1)' }}>
                  Nova Live · Speak Naturally (Interrupt Anytime)
                </span>
              </div>
              <span className="font-mono-stat text-sm font-bold px-3.5 py-1 rounded-full border" style={{ background: 'var(--surface-1)', borderColor: 'var(--border-default)', color: 'var(--accent)' }}>
                {formatMmSs(timeLeftSec)} left
              </span>
            </div>

            {cameraOn && (
              <div className="rounded-2xl overflow-hidden border max-w-xs" style={{ borderColor: 'var(--border-default)' }}>
                <video ref={videoElRef} autoPlay playsInline muted className="w-full h-40 object-cover" />
              </div>
            )}

            {/* Captions */}
            <div
              className="rounded-2xl border p-4 h-64 overflow-y-auto space-y-2.5 custom-scrollbar"
              style={{ background: 'var(--surface-0)', borderColor: 'var(--border-subtle)' }}
            >
              {captions.length === 0 ? (
                <p className="text-xs text-center pt-20" style={{ color: 'var(--text-3)' }}>
                  Say &ldquo;Hey Nova, explain Rotational Motion&rdquo; or ask in Hindi / Hinglish...
                </p>
              ) : (
                captions.map((c) => (
                  <div
                    key={c.id}
                    className={`text-sm px-3 py-2 rounded-xl max-w-[85%] ${
                      c.source === 'user' ? 'ml-auto' : ''
                    }`}
                    style={{
                      background: c.source === 'user' ? 'var(--accent)' : 'var(--surface-2)',
                      color: c.source === 'user' ? '#fff' : 'var(--text-1)',
                    }}
                  >
                    <span className="text-[10px] font-bold uppercase opacity-70 block mb-0.5">
                      {c.source === 'user' ? 'You' : 'Nova'}
                    </span>
                    {c.text}
                  </div>
                ))
              )}
            </div>

            {/* In-Call Tool Actions Log */}
            {actionLog.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {actionLog.slice(0, 4).map((entry, idx) => (
                  <span
                    key={idx}
                    className="text-xs px-3 py-1 rounded-full border font-semibold"
                    style={{ background: 'rgba(5,150,105,0.08)', borderColor: 'rgba(5,150,105,0.25)', color: 'var(--color-success)' }}
                  >
                    {entry}
                  </span>
                ))}
              </div>
            )}

            {/* Quick Text Interrupt + Voice Controls */}
            <form onSubmit={handleSendTextNudge} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={textNudge}
                onChange={(e) => setTextNudge(e.target.value)}
                placeholder="Type a quick formula or interrupt Nova silently..."
                className="input-premium flex-1 min-w-[200px] text-sm"
                style={{ height: 42 }}
              />
              <button type="submit" disabled={!textNudge.trim()} className="btn-secondary h-[42px] px-4 text-xs">
                <Send size={14} /> Send
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                className="h-[42px] px-4 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5"
                style={{
                  background: micMuted ? 'rgba(217,119,6,0.1)' : 'var(--surface-2)',
                  borderColor: micMuted ? 'rgba(217,119,6,0.35)' : 'var(--border-default)',
                  color: micMuted ? 'var(--color-warning)' : 'var(--text-1)',
                }}
              >
                {micMuted ? <MicOff size={15} /> : <Mic size={15} />}
                {micMuted ? 'Muted' : 'Mute'}
              </button>
              <button
                type="button"
                onClick={handleToggleCamera}
                className="h-[42px] px-4 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5"
                style={{
                  background: cameraOn ? 'var(--accent-subtle)' : 'var(--surface-2)',
                  borderColor: cameraOn ? 'var(--accent)' : 'var(--border-default)',
                  color: cameraOn ? 'var(--accent)' : 'var(--text-1)',
                }}
              >
                {cameraOn ? <CameraOff size={15} /> : <Camera size={15} />}
                {cameraOn ? 'Hide Cam' : 'Show Notebook'}
              </button>
              <button
                type="button"
                onClick={() => void endCallCleanly()}
                className="h-[42px] px-5 rounded-xl font-bold text-xs text-white inline-flex items-center gap-1.5"
                style={{ background: '#dc2626' }}
              >
                <PhoneOff size={15} /> End Call
              </button>
            </form>
          </div>
        </div>
      )}

      {/* POST-CALL FEEDBACK */}
      {callState === 'ended' && (
        <div className="max-w-lg mx-auto card p-6 sm:p-7 space-y-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 size={22} style={{ color: 'var(--color-success)' }} />
            <div>
              <h2 className="text-lg font-bold" style={{ color: 'var(--text-1)' }}>
                Call Ended ({formatMmSs(elapsedSec)})
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-2)' }}>
                1-tap feedback helps Nova teach better every week.
              </p>
            </div>
          </div>

          {!feedbackSent ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                {[
                  { rating: 'up' as const, issue: 'general', label: 'Clear & Helpful', icon: ThumbsUp },
                  { rating: 'down' as const, issue: 'clarity', label: 'Confusing / Boring', icon: ThumbsDown },
                  { rating: 'inaccurate' as const, issue: 'accuracy', label: 'Concept/Math Error', icon: AlertTriangle },
                  { rating: 'unresolved' as const, issue: 'language', label: 'Language / Mic Issue', icon: Globe },
                ].map((b) => (
                  <button
                    key={b.label}
                    type="button"
                    onClick={() => void handleSubmitFeedback(b.rating, b.issue)}
                    className="p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors"
                    style={{
                      background: selectedRating === b.rating ? 'var(--accent-subtle)' : 'var(--surface-3)',
                      borderColor: selectedRating === b.rating ? 'var(--accent)' : 'var(--border-default)',
                      color: 'var(--text-1)',
                    }}
                  >
                    <b.icon size={14} style={{ color: 'var(--accent)' }} />
                    {b.label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={feedbackNote}
                onChange={(e) => setFeedbackNote(e.target.value.slice(0, 200))}
                placeholder="Optional note (e.g. 'Talked too fast' or 'Great Physics analogy')"
                className="input-premium text-xs"
                style={{ height: 40 }}
              />
            </div>
          ) : (
            <p className="text-xs font-semibold" style={{ color: 'var(--color-success)' }}>
              ✓ Feedback saved—thank you!
            </p>
          )}

          <div className="flex gap-2.5 pt-2">
            {setCurrentPage && (
              <button
                type="button"
                onClick={() => setCurrentPage('timer')}
                className="btn-secondary flex-1 h-10 text-xs"
              >
                Open Focus Timer
              </button>
            )}
            <button
              type="button"
              onClick={() => setCallState('idle')}
              className="btn-primary flex-1 h-10 text-xs"
            >
              Ready for Another Call
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
