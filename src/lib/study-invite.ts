export interface StudyInviteMeta {
  kind: 'room' | 'duel';
  code: string;
  hostName?: string | null;
  subject?: string | null;
  durationMins?: number | null;
}

export const PENDING_ROOM_KEY = 'workflow_pending_room';
export const PENDING_DUEL_KEY = 'workflow_pending_duel';
export const PENDING_INVITE_META_KEY = 'workflow_pending_invite_meta';

const SUBJECT_PREFIX_MAP: Array<[RegExp, string]> = [
  [/phys/i, 'PHY'],
  [/chem/i, 'CHEM'],
  [/math/i, 'MATH'],
  [/bio/i, 'BIO'],
  [/ncert/i, 'NCERT'],
  [/eng/i, 'ENG'],
  [/deep/i, 'DEEP'],
];

export function sanitizeRoomCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
}

export function generateBatchRoomCode(subject?: string | null, rng: () => number = Math.random): string {
  const cleanSub = (subject || '').trim();
  const matched = SUBJECT_PREFIX_MAP.find(([re]) => re.test(cleanSub));
  const prefix = matched ? matched[1] : 'FLOW';
  const suffix = Math.floor(100 + rng() * 900);
  return `${prefix}-${suffix}`;
}

export function sanitizeInviteText(raw: string | null | undefined, maxLen = 40): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  if (!cleaned) return null;
  return cleaned.slice(0, maxLen);
}

export function buildStudyInviteUrl(opts: {
  origin: string;
  roomCode: string;
  hostName?: string | null;
  subject?: string | null;
  durationMins?: number | null;
}): string {
  const code = sanitizeRoomCode(opts.roomCode) || 'FLOW-101';
  const url = new URL('/', opts.origin);
  url.searchParams.set('room', code);
  const host = sanitizeInviteText(opts.hostName, 24);
  const sub = sanitizeInviteText(opts.subject, 24);
  if (host) url.searchParams.set('host', host);
  if (sub) url.searchParams.set('sub', sub);
  if (opts.durationMins && Number.isFinite(opts.durationMins) && opts.durationMins >= 5 && opts.durationMins <= 240) {
    url.searchParams.set('mins', String(Math.round(opts.durationMins)));
  }
  return url.toString();
}

export function buildStudyInviteMessage(opts: {
  roomCode: string;
  url: string;
  hostName?: string | null;
  subject?: string | null;
  durationMins?: number | null;
}): string {
  const code = sanitizeRoomCode(opts.roomCode) || 'FLOW-101';
  const minsPart = opts.durationMins ? `${Math.round(opts.durationMins)}m ` : '';
  const subPart = sanitizeInviteText(opts.subject, 24);
  const focusDesc = subPart ? `${minsPart}${subPart}` : minsPart ? `${minsPart.trim()} focus` : 'deep focus';
  return `Join me live on Study Flow AI (${focusDesc} · Room ${code}) — quiet Study With Me room, zero distractions:\n${opts.url}`;
}

export function parseInviteParamsFromSearch(search: string): StudyInviteMeta | null {
  const params = new URLSearchParams(search);
  const rawRoom = params.get('room');
  const rawDuel = params.get('duel');
  const hostName = sanitizeInviteText(params.get('host'), 28);
  const subject = sanitizeInviteText(params.get('sub'), 28);
  const rawMins = Number(params.get('mins'));
  const durationMins =
    Number.isFinite(rawMins) && rawMins >= 5 && rawMins <= 240 ? Math.round(rawMins) : null;

  if (rawRoom) {
    const code = sanitizeRoomCode(rawRoom);
    if (!code) return null;
    return { kind: 'room', code, hostName, subject, durationMins };
  }
  if (rawDuel) {
    const code = sanitizeRoomCode(rawDuel);
    if (!code) return null;
    return { kind: 'duel', code, hostName, subject, durationMins };
  }
  return null;
}

export function captureInviteParamsFromWindow(): StudyInviteMeta | null {
  if (typeof window === 'undefined') return null;
  const fromUrl = parseInviteParamsFromSearch(window.location.search);
  try {
    if (fromUrl) {
      if (fromUrl.kind === 'room') {
        sessionStorage.setItem(PENDING_ROOM_KEY, fromUrl.code);
        sessionStorage.removeItem(PENDING_DUEL_KEY);
      } else {
        sessionStorage.setItem(PENDING_DUEL_KEY, fromUrl.code);
        sessionStorage.removeItem(PENDING_ROOM_KEY);
      }
      sessionStorage.setItem(PENDING_INVITE_META_KEY, JSON.stringify(fromUrl));
      return fromUrl;
    }

    const storedRoom = sessionStorage.getItem(PENDING_ROOM_KEY);
    const storedDuel = sessionStorage.getItem(PENDING_DUEL_KEY);
    const storedMetaRaw = sessionStorage.getItem(PENDING_INVITE_META_KEY);
    if (storedMetaRaw) {
      const parsed = JSON.parse(storedMetaRaw) as StudyInviteMeta;
      if (parsed?.code && (parsed.kind === 'room' || parsed.kind === 'duel')) {
        return parsed;
      }
    }
    if (storedRoom) return { kind: 'room', code: sanitizeRoomCode(storedRoom) };
    if (storedDuel) return { kind: 'duel', code: sanitizeRoomCode(storedDuel) };
  } catch {
    return fromUrl;
  }
  return null;
}

export function readPendingInviteMeta(): StudyInviteMeta | null {
  if (typeof window === 'undefined') return null;
  const fromUrl = parseInviteParamsFromSearch(window.location.search);
  if (fromUrl) return fromUrl;
  try {
    const raw = sessionStorage.getItem(PENDING_INVITE_META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StudyInviteMeta;
      if (parsed?.code && (parsed.kind === 'room' || parsed.kind === 'duel')) {
        return parsed;
      }
    }
    const storedRoom = sessionStorage.getItem(PENDING_ROOM_KEY);
    if (storedRoom) return { kind: 'room', code: sanitizeRoomCode(storedRoom) };
    const storedDuel = sessionStorage.getItem(PENDING_DUEL_KEY);
    if (storedDuel) return { kind: 'duel', code: sanitizeRoomCode(storedDuel) };
  } catch {
    return null;
  }
  return null;
}

export function clearPendingInviteMeta(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(PENDING_ROOM_KEY);
    sessionStorage.removeItem(PENDING_DUEL_KEY);
    sessionStorage.removeItem(PENDING_INVITE_META_KEY);
  } catch {}
}

export async function shareStudyInvite(opts: {
  roomCode: string;
  hostName?: string | null;
  subject?: string | null;
  durationMins?: number | null;
}): Promise<{ outcome: 'shared' | 'copied' | 'cancelled' | 'unsupported'; url: string; message: string }> {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://studyflow-silk-three.vercel.app';
  const url = buildStudyInviteUrl({ origin, ...opts });
  const message = buildStudyInviteMessage({ ...opts, url });

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: `Study With Me · Room ${sanitizeRoomCode(opts.roomCode)}`,
        text: message.replace(`\n${url}`, ''),
        url,
      });
      return { outcome: 'shared', url, message };
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        return { outcome: 'cancelled', url, message };
      }
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(message);
      return { outcome: 'copied', url, message };
    } catch {
      return { outcome: 'unsupported', url, message };
    }
  }

  return { outcome: 'unsupported', url, message };
}
