import type { StudySessionRecord } from '@/store/useTimerStore';
import type { MistakeLog } from '@/store/useMistakeStore';

export interface WeakTopicSummary {
  subject: string;
  chapter: string;
  errorReason: string;
  dueNow: boolean;
}

export interface StudentMemorySummary {
  firstName: string;
  exam: string;
  streakDays: number;
  weeklyMinutes: number;
  topSubjects: { subject: string; minutes: number }[];
  activeSubject?: string;
  activeTopic?: string;
  weakTopics: WeakTopicSummary[];
  dueCount: number;
}

const VALID_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
const MAX_DIMENSION = 1400;

export function buildStudentMemorySummary(params: {
  user: any;
  sessions: StudySessionRecord[];
  mistakes: MistakeLog[];
  streakDays: number;
  selectedSubject?: string;
  topic?: string;
}): StudentMemorySummary {
  let storedName = '';
  let storedExam = '';
  if (typeof window !== 'undefined') {
    try {
      storedName = localStorage.getItem('workflow_name') || '';
      storedExam = localStorage.getItem('workflow_exam') || '';
    } catch {}
  }

  const rawName =
    storedName ||
    params.user?.user_metadata?.full_name ||
    params.user?.email?.split('@')[0] ||
    'Student';
  const firstName = String(rawName).trim().split(/\s+/)[0].slice(0, 24) || 'Student';
  const exam = String(storedExam || 'Competitive Exams').trim().slice(0, 48);

  const cutoffMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const subjectTotals = new Map<string, number>();
  let weeklyMinutes = 0;

  for (const s of params.sessions || []) {
    const ts = new Date(s.created_at).getTime();
    if (!Number.isFinite(ts) || ts < cutoffMs) continue;
    const mins = Math.max(0, Number(s.duration_minutes) || 0);
    weeklyMinutes += mins;
    const subj = (s.subject || 'General').trim();
    subjectTotals.set(subj, (subjectTotals.get(subj) || 0) + mins);
  }

  const topSubjects = Array.from(subjectTotals.entries())
    .map(([subject, minutes]) => ({ subject, minutes }))
    .sort((a, b) => b.minutes - a.minutes)
    .slice(0, 4);

  const nowMs = Date.now();
  const realMistakes = (params.mistakes || []).filter((m) => !String(m.id || '').startsWith('sample-'));
  const sourceMistakes = realMistakes.length > 0 ? realMistakes : params.mistakes || [];

  const sortedMistakes = [...sourceMistakes].sort((a, b) => {
    const aDue = new Date(a.next_review_at).getTime() <= nowMs ? 0 : 1;
    const bDue = new Date(b.next_review_at).getTime() <= nowMs ? 0 : 1;
    if (aDue !== bDue) return aDue - bDue;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  const dueCount = sourceMistakes.filter((m) => new Date(m.next_review_at).getTime() <= nowMs).length;

  const weakTopics: WeakTopicSummary[] = sortedMistakes.slice(0, 4).map((m) => ({
    subject: (m.subject || 'Physics').slice(0, 32),
    chapter: (m.chapter || 'Concept Revision').slice(0, 48),
    errorReason: (m.error_reason || 'conceptual').slice(0, 20),
    dueNow: new Date(m.next_review_at).getTime() <= nowMs,
  }));

  return {
    firstName,
    exam,
    streakDays: Math.max(0, Math.round(params.streakDays || 0)),
    weeklyMinutes: Math.round(weeklyMinutes),
    topSubjects,
    activeSubject: params.selectedSubject?.trim().slice(0, 32) || undefined,
    activeTopic: params.topic?.trim().slice(0, 80) || undefined,
    weakTopics,
    dueCount,
  };
}

export interface PreparedChatImage {
  dataUrl: string;
  base64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  sizeLabel: string;
}

/**
 * Normalizes and downsizes phone camera / screenshot photos before sending to Nova Chat,
 * keeping math notation crisp while ensuring fast mobile uploads under API payload limits.
 */
export async function prepareChatImageFile(file: File): Promise<PreparedChatImage> {
  if (!file || (!file.type.startsWith('image/') && !VALID_IMAGE_TYPES.has(file.type))) {
    throw new Error('Please choose a valid image (JPG, PNG, or WEBP).');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Unsupported image format. Please use JPG, PNG, or WEBP.'));
    el.src = rawDataUrl;
  });

  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height, 1));

  // Keep modest native PNG/WEBP as-is if already small
  const keepNative =
    scale === 1 &&
    (file.type === 'image/png' || file.type === 'image/webp') &&
    rawDataUrl.length < 1_200_000;

  let finalDataUrl = rawDataUrl;
  let finalMime: 'image/jpeg' | 'image/png' | 'image/webp' =
    file.type === 'image/png' ? 'image/png' : file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';

  if (!keepNative) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      finalMime = file.type === 'image/png' && scale === 1 ? 'image/png' : 'image/jpeg';
      finalDataUrl = canvas.toDataURL(finalMime, finalMime === 'image/jpeg' ? 0.86 : undefined);
    }
  }

  const base64 = finalDataUrl.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
  const approxKb = Math.max(1, Math.round((base64.length * 3) / 4 / 1024));

  return {
    dataUrl: finalDataUrl,
    base64,
    mimeType: finalMime,
    sizeLabel: approxKb >= 1024 ? `${(approxKb / 1024).toFixed(1)} MB` : `${approxKb} KB`,
  };
}

export function extractMistakeDraftFromReply(params: {
  questionPrompt: string;
  aiReply: string;
  fallbackSubject?: string;
}): {
  subject: string;
  chapter: string;
  question_text: string;
  correct_answer: string;
  error_reason: 'conceptual' | 'calculation' | 'time' | 'misread' | 'formula';
  ai_takeaway: string;
} {
  const reply = params.aiReply || '';
  const knownSubjects = ['Physics', 'Chemistry', 'Mathematics', 'Biology'];

  // Look for explicit Subject & Chapter pattern or subject keyword
  const subMatch = reply.match(/\*\*Subject(?:\s*&\s*Chapter)?:\*\*\s*([^\n]+)/i);
  let subject = params.fallbackSubject && knownSubjects.includes(params.fallbackSubject)
    ? params.fallbackSubject
    : 'Physics';
  let chapter = 'Snap & Solve Doubt';

  if (subMatch?.[1]) {
    const rawLine = subMatch[1].trim();
    for (const s of knownSubjects) {
      if (rawLine.toLowerCase().includes(s.toLowerCase())) {
        subject = s;
        break;
      }
    }
    const split = rawLine.split(/[-—–:|]/);
    if (split.length >= 2) {
      chapter = split.slice(1).join(' ').replace(/[*`]/g, '').trim().slice(0, 60) || chapter;
    }
  } else {
    for (const s of knownSubjects) {
      if (new RegExp(`\\b${s}\\b`, 'i').test(reply) || new RegExp(`\\b${s}\\b`, 'i').test(params.questionPrompt)) {
        subject = s;
        break;
      }
    }
  }

  const takeawayMatch = reply.match(/\*\*(?:Golden Rule|Key Takeaway|Memory Anchor):\*\*\s*([^\n]+)/i);
  const ai_takeaway = takeawayMatch?.[1]?.replace(/[*`]/g, '').trim().slice(0, 220) ||
    `Review the core boundary step in ${subject} (${chapter}) before substituting values.`;

  const lower = reply.toLowerCase();
  let error_reason: 'conceptual' | 'calculation' | 'time' | 'misread' | 'formula' = 'conceptual';
  if (lower.includes('sign') || lower.includes('arithmetic') || lower.includes('calculation slip')) {
    error_reason = 'calculation';
  } else if (lower.includes('formula')) {
    error_reason = 'formula';
  } else if (lower.includes('misread') || lower.includes('unit')) {
    error_reason = 'misread';
  }

  const cleanQuestion = params.questionPrompt
    .replace(/^\[Attached question image\]\s*/i, '')
    .trim()
    .slice(0, 600);

  return {
    subject,
    chapter,
    question_text: cleanQuestion || 'Solved via Nova Snap & Solve',
    correct_answer: reply.slice(0, 1200),
    error_reason,
    ai_takeaway,
  };
}
