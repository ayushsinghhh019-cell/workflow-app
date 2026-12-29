'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Pause,
  RotateCcw,
  Plus,
  Minus,
  Maximize2,
  Minimize2,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX,
  Coffee,
  Eye,
  EyeOff,
  Lock,
  Music,
  Check,
  Edit3,
  BookMarked,
  X,
  Trees,
  Radio,
  CloudRain,
  Wind,
  Activity,
  SkipBack,
  SkipForward,
  LogOut,
  Feather,
  Users,
  Share2,
  Copy,
  Flame,
  Sunrise,
  Layers,
  Moon,
} from 'lucide-react';
import type { PageId } from '@/components/Sidebar';
import { supabase } from '@/lib/supabase';
import {
  sanitizeRoomCode,
  generateBatchRoomCode,
  buildStudyInviteUrl,
  buildStudyInviteMessage,
  shareStudyInvite,
} from '@/lib/study-invite';
import { useTimerStore, AtmosphereId } from '@/store/useTimerStore';
import { useCreditsStore } from '@/store/useCreditsStore';
import { useJournalStore } from '@/store/useJournalStore';
import { subscribeNovaSpeech, triggerNovaCompletionAlarm, stopNovaAlarm } from '@/lib/nova-alarm';
import { ATMOSPHERES, getSanctuaryMaturity } from '@/components/GrowingTreePot';
import { CozyWindowCanvas, AtelierMinimalChrono } from '@/components/CozyWindowCanvas';
import {
  isSpotifyOAuthConfigured,
  startSpotifyLogin,
  getValidSpotifyToken,
  disconnectSpotify,
  fetchSpotifyMe,
  fetchSpotifyPlaylists,
  fetchSpotifyPlayback,
  spotifyPlayContext,
  spotifySetPlayState,
  spotifySkipTrack,
  type SpotifyUserProfile,
  type SpotifyPlaylistItem,
  type SpotifyNowPlaying,
} from '@/lib/spotify';

const DEFAULT_SUBJECTS = ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'English', 'Deep Work'];
const PRESETS = [25, 45, 60, 90];

const SOUNDSCAPES: { id: string; label: string; icon: React.ElementType; premium?: boolean; hint?: string }[] = [
  { id: 'lofi_warm', label: 'Velvet Rhodes', icon: Music, premium: true, hint: 'Warm dreamy Maj7 Lo-Fi chords + tape warmth' },
  { id: 'deep_space', label: 'Theta Drift', icon: Moon, premium: true, hint: 'Slow D-Dorian cello pad + 4.5Hz Theta calm' },
  { id: 'zen_piano', label: 'Kyoto Piano', icon: Feather, premium: true, hint: 'Whisper-soft felt piano in spacious stillness' },
  { id: 'rain', label: 'Cozy Rain', icon: CloudRain, hint: 'Steady rainfall for instant calm' },
  { id: 'fireplace', label: 'Hearth', icon: Flame, premium: true, hint: 'Warm hearth embers + subtle cedar crackle' },
  { id: 'dawn', label: '5 AM Dawn', icon: Sunrise, premium: true, hint: 'Crisp early morning breeze & harmonic air' },
  { id: 'gamma40', label: '40Hz Gamma', icon: Activity, hint: '40Hz binaural focus entrainment' },
  { id: 'alpha10', label: '10Hz Alpha', icon: Radio, hint: '10Hz relaxed reading state' },
  { id: 'brown', label: 'Brown Noise', icon: Wind, hint: 'Deep low-frequency focus blanket' },
];

const CURATED_SPOTIFY = [
  { label: 'Lofi Beats', url: 'https://open.spotify.com/embed/playlist/0vvXsWCC9xrXsKd4FyS8kM' },
  { label: 'Deep Focus', url: 'https://open.spotify.com/embed/playlist/37i9dQZF1DWZeKCadgRdKQ' },
  { label: 'Calm Piano', url: 'https://open.spotify.com/embed/playlist/37i9dQZF1DX4sWSpwq3LiO' },
];

function parseSpotifyEmbedUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    if (!u.hostname.endsWith('spotify.com')) return null;
    const match = u.pathname.match(/\/(?:embed\/)?(playlist|track|album|episode)\/([a-zA-Z0-9]+)/);
    if (!match) return null;
    return `https://open.spotify.com/embed/${match[1]}/${match[2]}`;
  } catch {
    return null;
  }
}

export default function FocusSanctuary({
  isFullscreenMode,
  setCurrentPage,
}: {
  isFullscreenMode: boolean;
  setCurrentPage: (page: PageId) => void;
}) {
  const {
    user,
    mode,
    initialTime,
    timeLeft,
    elapsedSeconds,
    isActive,
    selectedSubject,
    topic,
    atmosphere,
    activeSound,
    layeredSound,
    volume,
    novaVoiceEnabled,
    softPeekNav,
    spotifyOpen,
    spotifyUrl,
    zenMode,
    penalties,
    coopRoomCode,
    lastSessionSummary,
    focusGarden,
    toggleTimer,
    toggleZenMode,
    setZenMode,
    addPenalty,
    resetTimer,
    setMode,
    setPreset,
    setSubject,
    setTopic,
    setAtmosphere,
    setSound,
    setLayeredSound,
    setVolume,
    setNovaVoiceEnabled,
    setSoftPeekNav,
    setSpotifyOpen,
    setSpotifyUrl,
    setCoopRoomCode,
    setCoopPeerCount,
    clearLastSessionSummary,
    hydrateSettings,
    finishEarly,
    showNotification,
  } = useTimerStore();

  const { wallet, setBillingModalOpen } = useCreditsStore();
  const hasSanctuaryAccess = wallet?.hasSanctuaryAccess ?? true;
  const isTrialActive = Boolean(wallet?.isTrialActive);
  const trialDaysLeft = wallet?.trialDaysLeft ?? 7;

  const [subjects, setSubjects] = useState<string[]>(DEFAULT_SUBJECTS);
  const [editingBoard, setEditingBoard] = useState(false);
  const [topicDraft, setTopicDraft] = useState('');
  const [spotifyInput, setSpotifyInput] = useState('');
  const [spotifyErr, setSpotifyErr] = useState<string | null>(null);
  const [isIdle, setIsIdle] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [jotOpen, setJotOpen] = useState(false);
  const [jotDraft, setJotDraft] = useState('');
  const [savingJot, setSavingJot] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [coopRoomInput, setCoopRoomInput] = useState('');
  const [coopPeers, setCoopPeers] = useState<Array<{ key: string; name: string; subject: string; status: string }>>([]);
  const [copiedCoop, setCopiedCoop] = useState(false);
  const [mixMode, setMixMode] = useState(false);
  const [novaSpeaking, setNovaSpeaking] = useState(false);

  const coopChannelRef = useRef<any>(null);
  const coopClientKeyRef = useRef<string>(`studio_${Math.random().toString(36).slice(2, 10)}`);
  const focusStartedAtRef = useRef<number | null>(null);

  const studioPlayerName =
    (typeof window !== 'undefined' &&
      (localStorage.getItem(user?.id ? `workflow_name_${user.id}` : 'workflow_name') ||
        localStorage.getItem('workflow_name'))) ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'Scholar';

  const studioPlayerExam =
    (typeof window !== 'undefined' &&
      (localStorage.getItem(user?.id ? `workflow_exam_${user.id}` : 'workflow_exam') ||
        localStorage.getItem('workflow_exam'))) ||
    user?.user_metadata?.target_exam ||
    '';

  useEffect(() => {
    if (isActive && !focusStartedAtRef.current) {
      focusStartedAtRef.current = Date.now() - elapsedSeconds * 1000;
    } else if (!isActive) {
      focusStartedAtRef.current = null;
    }
  }, [isActive, elapsedSeconds]);

  // Quiet live Supabase Realtime Presence sync inside Focus Studio
  useEffect(() => {
    if (!coopRoomCode) {
      if (coopChannelRef.current) {
        void coopChannelRef.current.untrack();
        supabase.removeChannel(coopChannelRef.current);
        coopChannelRef.current = null;
      }
      setCoopPeers([]);
      setCoopPeerCount(0);
      return;
    }

    const myKey = user?.id ? `studio_${user.id}` : coopClientKeyRef.current;
    coopClientKeyRef.current = myKey;
    const channel = supabase.channel(`library_room_${coopRoomCode}`, {
      config: { presence: { key: myKey } },
    });

    const buildPresence = () => ({
      clientKey: myKey,
      name: studioPlayerName,
      exam: studioPlayerExam,
      subject: selectedSubject,
      goal: topic || '',
      status: isActive ? 'focusing' : 'lobby',
      startedAtMs: isActive ? focusStartedAtRef.current || Date.now() : null,
      durationMins: Math.max(5, Math.min(240, Math.round(initialTime / 60))),
      strictPact: zenMode,
      tabSlips: penalties,
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState() as Record<string, any[]>;
        const list: Array<{ key: string; name: string; subject: string; status: string }> = [];
        Object.entries(state).forEach(([key, arr]) => {
          if (key !== myKey && Array.isArray(arr) && arr.length > 0) {
            list.push({
              key,
              name: String(arr[0]?.name || 'Scholar'),
              subject: String(arr[0]?.subject || 'Focus'),
              status: String(arr[0]?.status || 'lobby'),
            });
          }
        });
        setCoopPeers(list);
        setCoopPeerCount(list.length);
      })
      .subscribe(async (subStatus) => {
        if (subStatus === 'SUBSCRIBED') {
          await channel.track(buildPresence());
        }
      });

    coopChannelRef.current = channel;
    return () => {
      void channel.untrack();
      supabase.removeChannel(channel);
      coopChannelRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coopRoomCode]);

  useEffect(() => {
    if (!coopChannelRef.current || !coopRoomCode) return;
    const myKey = coopClientKeyRef.current;
    const t = setTimeout(() => {
      if (!coopChannelRef.current) return;
      void coopChannelRef.current.track({
        clientKey: myKey,
        name: studioPlayerName,
        exam: studioPlayerExam,
        subject: selectedSubject,
        goal: topic || '',
        status: isActive ? 'focusing' : 'lobby',
        startedAtMs: isActive ? focusStartedAtRef.current || Date.now() : null,
        durationMins: Math.max(5, Math.min(240, Math.round(initialTime / 60))),
        strictPact: zenMode,
        tabSlips: penalties,
      });
    }, 400);
    return () => clearTimeout(t);
  }, [
    coopRoomCode,
    studioPlayerName,
    studioPlayerExam,
    selectedSubject,
    topic,
    isActive,
    initialTime,
    zenMode,
    penalties,
  ]);

  useEffect(() => {
    return subscribeNovaSpeech(setNovaSpeaking);
  }, []);

  // Native Spotify OAuth & Playback state
  const [spotifyUser, setSpotifyUser] = useState<SpotifyUserProfile | null>(null);
  const [spotifyPlaylists, setSpotifyPlaylists] = useState<SpotifyPlaylistItem[]>([]);
  const [nowPlaying, setNowPlaying] = useState<SpotifyNowPlaying | null>(null);
  const [spotifyDeviceId, setSpotifyDeviceId] = useState<string | null>(null);
  const [showEmbedFallback, setShowEmbedFallback] = useState(false);
  const sdkPlayerRef = useRef<any>(null);

  const idleTimerRef = useRef<NodeJS.Timeout | null>(null);
  const theme = ATMOSPHERES[atmosphere] || ATMOSPHERES.emerald;
  const oauthConfigured = isSpotifyOAuthConfigured();

  // Hydrate onboarding subjects & saved settings on mount
  useEffect(() => {
    hydrateSettings();
    try {
      const saved = localStorage.getItem('workflow_subjects');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSubjects(Array.from(new Set([...parsed, 'Deep Work'])));
        }
      }
    } catch {}
  }, [hydrateSettings]);

  useEffect(() => {
    setTopicDraft(topic);
  }, [topic]);

  // Load Spotify profile, playlists, & currently playing if connected
  const loadSpotifyState = useCallback(async () => {
    const token = await getValidSpotifyToken();
    if (!token) {
      setSpotifyUser(null);
      return;
    }
    try {
      const [me, playlists, playback] = await Promise.all([
        fetchSpotifyMe(token),
        fetchSpotifyPlaylists(token),
        fetchSpotifyPlayback(token),
      ]);
      setSpotifyUser(me);
      setSpotifyPlaylists(playlists);
      setNowPlaying(playback);
    } catch {
      setSpotifyUser(null);
    }
  }, []);

  useEffect(() => {
    loadSpotifyState();
  }, [loadSpotifyState]);

  // Lazily mount Spotify Web Playback SDK when user is connected with Premium
  useEffect(() => {
    if (!spotifyUser || spotifyUser.product !== 'premium' || sdkPlayerRef.current) return;

    const initPlayer = () => {
      const SpotifySDK = (window as any).Spotify;
      if (!SpotifySDK?.Player) return;

      const player = new SpotifySDK.Player({
        name: 'Study Flow AI — Focus Studio',
        getOAuthToken: async (cb: (t: string) => void) => {
          const fresh = await getValidSpotifyToken();
          if (fresh) cb(fresh);
        },
        volume: 0.6,
      });

      player.addListener('ready', ({ device_id }: { device_id: string }) => {
        setSpotifyDeviceId(device_id);
      });

      player.addListener('player_state_changed', (state: any) => {
        if (!state?.track_window?.current_track) return;
        const tr = state.track_window.current_track;
        setNowPlaying({
          is_playing: !state.paused,
          track_name: tr.name,
          artist_name: (tr.artists || []).map((a: any) => a.name).join(', '),
          album_art: tr.album?.images?.[0]?.url,
        });
      });

      player.connect();
      sdkPlayerRef.current = player;
    };

    if ((window as any).Spotify?.Player) {
      initPlayer();
    } else {
      (window as any).onSpotifyWebPlaybackSDKReady = initPlayer;
      if (!document.getElementById('spotify-web-playback-sdk')) {
        const script = document.createElement('script');
        script.id = 'spotify-web-playback-sdk';
        script.src = 'https://sdk.scdn.co/spotify-player.js';
        script.async = true;
        document.body.appendChild(script);
      }
    }

    return () => {
      if (sdkPlayerRef.current) {
        sdkPlayerRef.current.disconnect?.();
        sdkPlayerRef.current = null;
      }
    };
  }, [spotifyUser]);

  // Native Fullscreen management
  useEffect(() => {
    if (!isFullscreenMode) return;
    if (zenMode) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  }, [zenMode, isFullscreenMode]);

  // Tab switch & fullscreen escape anti-cheat
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && zenMode && isActive) {
        addPenalty();
        showNotification('Focus Broken', 'Zen Lock recorded a tab switch (-5 XP). Stay locked in!', 'error');
      }
    };
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && zenMode && isActive && isFullscreenMode) {
        addPenalty();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [zenMode, isActive, isFullscreenMode, addPenalty, showNotification]);

  // Idle HUD auto-fade in fullscreen mode
  const wakeHud = useCallback(() => {
    setIsIdle(false);
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    if (isFullscreenMode && isActive) {
      idleTimerRef.current = setTimeout(() => setIsIdle(true), 4500);
    }
  }, [isFullscreenMode, isActive]);

  useEffect(() => {
    wakeHud();
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, [wakeHud]);

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return {
      h: h.toString().padStart(2, '0'),
      m: m.toString().padStart(2, '0'),
      s: s.toString().padStart(2, '0'),
    };
  };

  const { h, m, s } = formatTime(timeLeft);

  const progress =
    mode === 'stopwatch'
      ? Math.min(100, (elapsedSeconds / 3600) * 100)
      : initialTime > 0
      ? ((initialTime - timeLeft) / initialTime) * 100
      : 0;

  const isUrgent = mode === 'focus' && timeLeft <= 300 && isActive;

  const adjustTime = (deltaMins: number) => {
    if (isActive || mode === 'stopwatch') return;
    const nextSecs = Math.max(300, Math.min(10800, initialTime + deltaMins * 60));
    setPreset(Math.round(nextSecs / 60));
  };

  const handleBoardSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setTopic(topicDraft.trim());
    setEditingBoard(false);
  };

  const handleApplySpotify = (e: React.FormEvent) => {
    e.preventDefault();
    setSpotifyErr(null);
    const parsed = parseSpotifyEmbedUrl(spotifyInput);
    if (!parsed) {
      setSpotifyErr('Paste a valid open.spotify.com playlist, album, or track URL.');
      return;
    }
    setSpotifyUrl(parsed);
    setSpotifyInput('');
  };

  const handleConnectSpotify = async () => {
    if (!oauthConfigured) return;
    try {
      await startSpotifyLogin();
    } catch (err: any) {
      showNotification('Spotify Auth', err?.message || 'Could not start Spotify sign-in.', 'error');
    }
  };

  const handlePlayPlaylist = async (pl: SpotifyPlaylistItem) => {
    const token = await getValidSpotifyToken();
    if (!token) return;
    const ok = await spotifyPlayContext(token, pl.uri, spotifyDeviceId);
    if (!ok) {
      // Fallback: load embed cleanly if Free tier or no open Spotify Connect device
      setSpotifyUrl(`https://open.spotify.com/embed/playlist/${pl.id}`);
      setShowEmbedFallback(true);
      showNotification(
        'Loaded Playlist',
        spotifyUser?.product !== 'premium'
          ? 'Spotify Free plays via embedded player or your open Spotify app.'
          : 'Open Spotify on any device or click Play below.',
        'warning'
      );
      return;
    }
    setTimeout(async () => {
      const state = await fetchSpotifyPlayback(token);
      if (state) setNowPlaying(state);
    }, 600);
  };

  const handleToggleSpotifyPlay = async () => {
    const token = await getValidSpotifyToken();
    if (!token) return;
    const nextPlay = !nowPlaying?.is_playing;
    const ok = await spotifySetPlayState(token, nextPlay, spotifyDeviceId);
    if (ok && nowPlaying) {
      setNowPlaying({ ...nowPlaying, is_playing: nextPlay });
    } else if (!ok) {
      showNotification('No Active Spotify Device', 'Open Spotify once on your browser/phone or use a playlist below.', 'warning');
    }
  };

  const handleSkipSpotify = async (dir: 'next' | 'previous') => {
    const token = await getValidSpotifyToken();
    if (!token) return;
    const ok = await spotifySkipTrack(token, dir, spotifyDeviceId);
    if (ok) {
      setTimeout(async () => {
        const state = await fetchSpotifyPlayback(token);
        if (state) setNowPlaying(state);
      }, 450);
    }
  };

  const handleDisconnectSpotify = () => {
    sdkPlayerRef.current?.disconnect?.();
    sdkPlayerRef.current = null;
    disconnectSpotify();
    setSpotifyUser(null);
    setSpotifyPlaylists([]);
    setNowPlaying(null);
    setSpotifyDeviceId(null);
    setShowEmbedFallback(false);
  };

  const handleSaveJot = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = jotDraft.trim();
    if (!clean || savingJot) return;
    setSavingJot(true);
    try {
      const uid = useTimerStore.getState().user?.id || 'guest-local';
      await useJournalStore.getState().appendThoughtToToday(uid, clean);
      setJotDraft('');
      setJotOpen(false);
      showNotification('Saved to Journal', 'Added cleanly to Today’s entry.', 'success');
    } finally {
      setSavingJot(false);
    }
  };

  const ensureCoopRoom = (): string => {
    if (coopRoomCode) return coopRoomCode;
    const nextCode = generateBatchRoomCode(selectedSubject);
    setCoopRoomCode(nextCode);
    return nextCode;
  };

  const handleToggleInvitePopover = () => {
    setJotOpen(false);
    if (!inviteOpen && !coopRoomCode) {
      ensureCoopRoom();
    }
    setInviteOpen((prev) => !prev);
  };

  const handleJoinCustomCoop = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeRoomCode(coopRoomInput);
    if (!clean) return;
    setCoopRoomCode(clean);
    setCoopRoomInput('');
    showNotification('Joined Co-Focus Room', `Studying live in Room ${clean}`, 'success');
  };

  const handleShareCoop = async () => {
    const code = ensureCoopRoom();
    const durationMins = Math.max(5, Math.min(240, Math.round(initialTime / 60)));
    const result = await shareStudyInvite({
      roomCode: code,
      hostName: studioPlayerName,
      subject: selectedSubject,
      durationMins,
    });
    if (result.outcome === 'shared') {
      showNotification('Invite Sent', `Shared Room ${code} with your batchmates.`, 'success');
    } else if (result.outcome === 'copied') {
      setCopiedCoop(true);
      setTimeout(() => setCopiedCoop(false), 2200);
      showNotification('Invite Link Copied', `Paste Room ${code} in WhatsApp, Telegram, or Instagram.`, 'success');
    }
  };

  const handleWhatsAppCoop = () => {
    if (typeof window === 'undefined') return;
    const code = ensureCoopRoom();
    const durationMins = Math.max(5, Math.min(240, Math.round(initialTime / 60)));
    const url = buildStudyInviteUrl({
      origin: window.location.origin,
      roomCode: code,
      hostName: studioPlayerName,
      subject: selectedSubject,
      durationMins,
    });
    const msg = buildStudyInviteMessage({
      roomCode: code,
      url,
      hostName: studioPlayerName,
      subject: selectedSubject,
      durationMins,
    });
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleCopyCoop = () => {
    if (typeof window === 'undefined') return;
    const code = ensureCoopRoom();
    const durationMins = Math.max(5, Math.min(240, Math.round(initialTime / 60)));
    const url = buildStudyInviteUrl({
      origin: window.location.origin,
      roomCode: code,
      hostName: studioPlayerName,
      subject: selectedSubject,
      durationMins,
    });
    const msg = buildStudyInviteMessage({
      roomCode: code,
      url,
      hostName: studioPlayerName,
      subject: selectedSubject,
      durationMins,
    });
    void navigator.clipboard?.writeText(msg);
    setCopiedCoop(true);
    setTimeout(() => setCopiedCoop(false), 2200);
    showNotification('Room Invite Copied', `Share Room ${code} anywhere.`, 'success');
  };

  const handleExitFullscreen = () => {
    if (zenMode && isActive) {
      setShowExitConfirm(true);
      return;
    }
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    setCurrentPage('timer');
  };

  const hudOpacity = isIdle && isActive ? 0.25 : 1;
  const topClearanceClass =
    isFullscreenMode || (isActive && !softPeekNav)
      ? 'pt-5 pb-8'
      : 'pt-16 sm:pt-[72px] pb-24 sm:pb-28';

  const displayMainTime = h !== '00' ? `${h} : ${m} : ${s}` : `${m} : ${s}`;
  const isDarkFocusScene = hasSanctuaryAccess || !theme.isLightSurface;
  const sceneTextPrimary = isDarkFocusScene ? '#FAF8F3' : theme.textPrimary;
  const sceneTextSecondary = isDarkFocusScene ? 'rgba(245, 240, 230, 0.72)' : theme.textSecondary;
  const sceneCardBg = hasSanctuaryAccess ? 'rgba(14, 15, 22, 0.56)' : theme.cardBg;
  const sceneCardBorder = hasSanctuaryAccess ? 'rgba(255, 255, 255, 0.14)' : theme.cardBorder;
  const sceneAccent = hasSanctuaryAccess ? '#F59E0B' : theme.accent;

  return (
    <div
      onMouseMove={wakeHud}
      onTouchStart={wakeHud}
      onKeyDown={wakeHud}
      className={`${
        isFullscreenMode ? 'fixed inset-0 z-50 overflow-y-auto' : 'min-h-[100dvh] w-full'
      } relative flex flex-col justify-between transition-colors duration-700`}
      style={{
        background: hasSanctuaryAccess ? '#0B1622' : theme.bgGradient,
        color: sceneTextPrimary,
      }}
    >
      {hasSanctuaryAccess ? (
        <CozyWindowCanvas atmosphere={atmosphere} isActive={isActive} />
      ) : (
        <AtelierMinimalChrono isActive={isActive} isLightSurface={theme.isLightSurface} />
      )}

      <div className={`relative z-10 w-full max-w-4xl mx-auto px-4 sm:px-6 ${topClearanceClass} flex-1 flex flex-col justify-between gap-4 transition-all duration-500`}>
        {/* ── 1. CALM MINIMAL HUD BAR + FLOATING INVITE OVERLAY ── */}
        <div className="relative">
          <div
            className="flex flex-wrap items-center justify-between gap-2 transition-opacity duration-500"
            style={{ opacity: hudOpacity }}
          >
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={toggleZenMode}
              className="px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border backdrop-blur-md transition-colors"
              style={{
                background: zenMode ? 'rgba(239, 68, 68, 0.18)' : sceneCardBg,
                borderColor: zenMode ? 'rgba(239, 68, 68, 0.4)' : sceneCardBorder,
                color: zenMode ? '#FCA5A5' : sceneTextSecondary,
              }}
            >
              {zenMode ? <ShieldCheck size={14} /> : <ShieldAlert size={14} />}
              <span>Zen Lock {zenMode ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSoftPeekNav(!softPeekNav)}
              className="px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border backdrop-blur-md transition-colors"
              style={{
                background: sceneCardBg,
                borderColor: softPeekNav ? sceneAccent : sceneCardBorder,
                color: softPeekNav ? sceneAccent : sceneTextSecondary,
              }}
              title={
                softPeekNav
                  ? 'Soft Peek ON: top bar & dock stay softly dimmed while studying'
                  : 'Immersive Hide ON: top bar & dock hide cleanly while studying'
              }
            >
              {softPeekNav ? <Eye size={13} /> : <EyeOff size={13} />}
              <span>{softPeekNav ? 'Soft Peek' : 'Immersive'}</span>
            </button>

            {wallet && !hasSanctuaryAccess ? (
              <button
                type="button"
                onClick={() => setBillingModalOpen(true)}
                className="px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 border backdrop-blur-md transition-colors"
                style={{
                  background: isDarkFocusScene ? 'rgba(245, 158, 11, 0.15)' : 'rgba(217, 119, 6, 0.12)',
                  borderColor: isDarkFocusScene ? 'rgba(245, 158, 11, 0.36)' : 'rgba(180, 83, 9, 0.34)',
                  color: isDarkFocusScene ? '#FDE68A' : '#92400E',
                }}
              >
                <Lock size={12} />
                <span>Unlock Cozy Window · ₹79/mo</span>
              </button>
            ) : isTrialActive ? (
              <span
                className="px-3 py-1.5 rounded-full text-[11px] font-semibold border backdrop-blur-md"
                style={{
                  background: sceneCardBg,
                  borderColor: isDarkFocusScene ? 'rgba(245, 158, 11, 0.28)' : 'rgba(180, 83, 9, 0.28)',
                  color: isDarkFocusScene ? '#FDE68A' : '#92400E',
                }}
              >
                Cozy Window Trial · {trialDaysLeft}d left
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleInvitePopover}
              className="px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border backdrop-blur-md transition-colors"
              style={{
                background: coopRoomCode
                  ? isDarkFocusScene
                    ? 'rgba(16, 185, 129, 0.16)'
                    : 'rgba(5, 150, 105, 0.1)'
                  : sceneCardBg,
                borderColor: inviteOpen
                  ? sceneAccent
                  : coopRoomCode
                  ? 'rgba(16, 185, 129, 0.42)'
                  : sceneCardBorder,
                color: coopRoomCode ? (isDarkFocusScene ? '#6EE7B7' : '#047857') : sceneTextSecondary,
              }}
              title="Invite batchmates to study alongside you quietly inside Focus Studio"
            >
              {coopRoomCode ? (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>
                    {coopRoomCode} · {coopPeers.length + 1} live
                  </span>
                </>
              ) : (
                <>
                  <Users size={13} />
                  <span>Invite Friends</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setInviteOpen(false);
                setJotOpen(true);
              }}
              className="px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border backdrop-blur-md transition-colors"
              style={{ background: sceneCardBg, borderColor: sceneCardBorder, color: sceneTextSecondary }}
              title="Jot a quick thought into Today's Journal without breaking focus"
            >
              <Feather size={13} />
              <span>Jot Thought</span>
            </button>

            <button
              onClick={() => {
                if (isFullscreenMode) {
                  handleExitFullscreen();
                } else {
                  setCurrentPage('focus');
                }
              }}
              className="px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border backdrop-blur-md transition-colors"
              style={{ background: sceneCardBg, borderColor: sceneCardBorder, color: sceneTextPrimary }}
            >
              {isFullscreenMode ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              <span>{isFullscreenMode ? 'Exit Zen' : 'Fullscreen'}</span>
            </button>
          </div>
          </div>

          {/* ── BATCHMATE CO-FOCUS INVITE POPOVER (floating, zero layout push) ── */}
          <AnimatePresence>
            {inviteOpen && coopRoomCode && (
              <div className="absolute left-0 right-0 top-full mt-2.5 z-30 flex justify-center pointer-events-none">
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="w-full max-w-xl pointer-events-auto"
                >
                  <div
                    className="rounded-2xl p-4 border shadow-2xl space-y-3 backdrop-blur-xl"
                    style={{
                      background: isDarkFocusScene ? 'rgba(11, 22, 34, 0.94)' : 'rgba(255, 255, 255, 0.96)',
                      borderColor: sceneCardBorder,
                    }}
                  >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold flex items-center gap-1.5" style={{ color: sceneTextPrimary }}>
                        <Users size={13} style={{ color: sceneAccent }} />
                        Study With Me · Room <span className="font-mono">{coopRoomCode}</span>
                      </span>
                      <span
                        className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full"
                        style={{
                          background: isDarkFocusScene ? 'rgba(16,185,129,0.16)' : 'rgba(5,150,105,0.12)',
                          color: isDarkFocusScene ? '#6EE7B7' : '#047857',
                        }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        {coopPeers.length === 0 ? 'Waiting for batchmates' : `${coopPeers.length + 1} studying live`}
                      </span>
                    </div>
                    <p className="text-[11px] mt-0.5" style={{ color: sceneTextSecondary }}>
                      Zero noisy chat — friends join your timer quietly and sync into the same study room.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInviteOpen(false)}
                    className="p-1 rounded-lg"
                    style={{ color: sceneTextSecondary }}
                    aria-label="Close co-focus invite"
                  >
                    <X size={14} />
                  </button>
                </div>

                {/* Live Peer Avatars (quiet pills) */}
                {coopPeers.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {coopPeers.slice(0, 5).map((peer) => (
                      <span
                        key={peer.key}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border"
                        style={{
                          background: isDarkFocusScene ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
                          borderColor: sceneCardBorder,
                          color: sceneTextPrimary,
                        }}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            peer.status === 'focusing' ? 'bg-emerald-400' : 'bg-amber-400'
                          }`}
                        />
                        {peer.name} · {peer.subject}
                      </span>
                    ))}
                    {coopPeers.length > 5 && (
                      <span className="text-[11px] px-2 py-1" style={{ color: sceneTextSecondary }}>
                        +{coopPeers.length - 5} more
                      </span>
                    )}
                  </div>
                )}

                {/* 1-Tap Share Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleShareCoop()}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-transform active:scale-95"
                    style={{
                      background: sceneAccent,
                      color: isDarkFocusScene ? '#09090B' : '#FFFFFF',
                    }}
                  >
                    <Share2 size={13} />
                    Share Invite
                  </button>
                  <button
                    type="button"
                    onClick={handleWhatsAppCoop}
                    className="px-3 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5"
                    style={{
                      background: isDarkFocusScene ? 'rgba(16,185,129,0.14)' : 'rgba(5,150,105,0.08)',
                      borderColor: 'rgba(16,185,129,0.35)',
                      color: isDarkFocusScene ? '#6EE7B7' : '#047857',
                    }}
                  >
                    WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyCoop}
                    className="px-3 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5"
                    style={{ borderColor: sceneCardBorder, color: sceneTextPrimary }}
                  >
                    {copiedCoop ? <Check size={13} style={{ color: '#10B981' }} /> : <Copy size={13} />}
                    {copiedCoop ? 'Copied!' : 'Copy Link'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInviteOpen(false);
                      setCurrentPage('duel');
                    }}
                    className="px-3 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 ml-auto"
                    style={{ borderColor: sceneCardBorder, color: sceneTextSecondary }}
                  >
                    Open Study Desks →
                  </button>
                </div>

                {/* Join classmate room code or leave */}
                <form
                  onSubmit={handleJoinCustomCoop}
                  className="pt-2.5 border-t flex flex-wrap items-center gap-2"
                  style={{ borderColor: sceneCardBorder }}
                >
                  <input
                    type="text"
                    value={coopRoomInput}
                    onChange={(e) => setCoopRoomInput(e.target.value.toUpperCase())}
                    placeholder="Join friend's room code (e.g. PHY-482)"
                    className="flex-1 min-w-[160px] px-3 py-1.5 rounded-xl border text-xs font-mono uppercase outline-none"
                    style={{
                      background: isDarkFocusScene ? 'rgba(0,0,0,0.32)' : '#FFFFFF',
                      borderColor: sceneCardBorder,
                      color: sceneTextPrimary,
                    }}
                  />
                  <button
                    type="submit"
                    disabled={!coopRoomInput.trim()}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold border disabled:opacity-45"
                    style={{ borderColor: sceneCardBorder, color: sceneTextPrimary }}
                  >
                    Switch Room
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCoopRoomCode(null);
                      setInviteOpen(false);
                    }}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1"
                    style={{ color: sceneTextSecondary }}
                    title="Leave Co-Focus Room"
                  >
                    <LogOut size={12} /> Leave
                  </button>
                </form>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </div>

        {/* ── QUICK JOT THOUGHT POPOVER ── */}
        <AnimatePresence>
          {jotOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="w-full max-w-xl mx-auto"
            >
              <form
                onSubmit={(e) => void handleSaveJot(e)}
                className="rounded-2xl p-4 border shadow-lg space-y-2.5 backdrop-blur-md"
                style={{
                  background: sceneCardBg,
                  borderColor: sceneCardBorder,
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: sceneTextPrimary }}>
                    <Feather size={13} style={{ color: sceneAccent }} />
                    Quick Capture → Today’s Journal
                  </span>
                  <button
                    type="button"
                    onClick={() => setJotOpen(false)}
                    className="p-1 rounded-lg"
                    style={{ color: sceneTextSecondary }}
                    aria-label="Close quick jot"
                  >
                    <X size={14} />
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={jotDraft}
                    onChange={(e) => setJotDraft(e.target.value)}
                    placeholder="Dump a distracting thought or formula reminder..."
                    autoFocus
                    className="flex-1 px-3 py-2 rounded-xl border text-base sm:text-sm outline-none"
                    style={{
                      background: isDarkFocusScene ? 'rgba(0,0,0,0.32)' : '#FFFFFF',
                      borderColor: sceneCardBorder,
                      color: sceneTextPrimary,
                    }}
                  />
                  <button
                    type="submit"
                    disabled={!jotDraft.trim() || savingJot}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 disabled:opacity-50"
                    style={{
                      background: sceneAccent,
                      color: isDarkFocusScene ? '#09090B' : '#fff',
                    }}
                  >
                    {savingJot ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── 2. COZY STUDY TOPIC BOARD ── */}
        <div className="w-full max-w-xl mx-auto">
          <div
            className="rounded-2xl p-3 sm:p-4 border backdrop-blur-md transition-colors"
            style={{ background: sceneCardBg, borderColor: sceneCardBorder }}
          >
            {editingBoard ? (
              <form onSubmit={handleBoardSave} className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {subjects.map((sub) => {
                    const active = selectedSubject === sub;
                    return (
                      <button
                        type="button"
                        key={sub}
                        onClick={() => setSubject(sub)}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors"
                        style={{
                          background: active ? sceneAccent : 'transparent',
                          borderColor: active ? sceneAccent : sceneCardBorder,
                          color: active ? (isDarkFocusScene ? '#09090B' : '#fff') : sceneTextSecondary,
                        }}
                      >
                        {sub}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={topicDraft}
                    onChange={(e) => setTopicDraft(e.target.value)}
                    placeholder="What are you studying? (e.g. Rotational Mechanics — 30 PYQs)"
                    autoFocus
                    className="flex-1 px-3 py-2 rounded-xl border text-base sm:text-sm outline-none"
                    style={{
                      background: isDarkFocusScene ? 'rgba(0,0,0,0.32)' : '#FFFFFF',
                      borderColor: sceneCardBorder,
                      color: sceneTextPrimary,
                    }}
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1 shrink-0"
                    style={{
                      background: sceneAccent,
                      color: isDarkFocusScene ? '#09090B' : '#fff',
                    }}
                  >
                    <Check size={14} /> Set
                  </button>
                </div>
              </form>
            ) : (
              <div
                onClick={() => setEditingBoard(true)}
                className="flex items-center justify-between gap-3 cursor-pointer"
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && setEditingBoard(true)}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider shrink-0"
                    style={{
                      background: isDarkFocusScene ? 'rgba(255,255,255,0.12)' : 'rgba(79,70,229,0.1)',
                      color: sceneAccent,
                    }}
                  >
                    {selectedSubject}
                  </span>
                  <span
                    className="text-sm sm:text-base font-bold truncate"
                    style={{ color: topic ? sceneTextPrimary : sceneTextSecondary }}
                  >
                    {topic || 'Tap to write what you are studying...'}
                  </span>
                </div>
                <span
                  className="text-xs font-semibold px-2.5 py-1 rounded-lg border shrink-0 flex items-center gap-1"
                  style={{ borderColor: sceneCardBorder, color: sceneTextSecondary }}
                >
                  <Edit3 size={12} /> Edit
                </span>
              </div>
            )}
          </div>
        </div>

        {/* ── 3. NOVA AI POST-SESSION DEBRIEF ── */}
        <AnimatePresence>
          {lastSessionSummary && !isActive && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="w-full max-w-xl mx-auto rounded-2xl p-4 border backdrop-blur-md flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{ background: sceneCardBg, borderColor: sceneAccent }}
            >
              <div className="space-y-0.5">
                <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: sceneAccent }}>
                  <Sparkles size={14} className={novaSpeaking ? 'animate-pulse' : ''} />
                  <span>
                    Nova: Locked in! · {lastSessionSummary.minutes}m Done · +{lastSessionSummary.xpEarned} XP
                  </span>
                </div>
                <p className="text-xs" style={{ color: sceneTextSecondary }}>
                  Logged {lastSessionSummary.subject}
                  {lastSessionSummary.topic ? ` (${lastSessionSummary.topic})` : ''}.{' '}
                  {novaSpeaking ? 'Nova is hyping you up...' : 'Main character discipline — your sanctuary grew.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (novaSpeaking) {
                      stopNovaAlarm();
                    } else {
                      triggerNovaCompletionAlarm(
                        {
                          kind: 'focus',
                          subject: lastSessionSummary.subject,
                          topic: lastSessionSummary.topic,
                          minutes: lastSessionSummary.minutes,
                          xpEarned: lastSessionSummary.xpEarned,
                          retentionScore: lastSessionSummary.retentionScore,
                        },
                        { voiceEnabled: true, playChime: true, delaySpeechMs: 250 }
                      );
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1"
                  style={{ borderColor: sceneCardBorder, color: sceneTextPrimary }}
                  title="Hear Nova completion voice & chime"
                >
                  {novaSpeaking ? <VolumeX size={13} /> : <Volume2 size={13} />}
                  <span>{novaSpeaking ? 'Mute' : 'Hear Nova'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearLastSessionSummary();
                    setMode('break');
                    toggleTimer();
                  }}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1"
                  style={{ borderColor: sceneCardBorder, color: sceneTextPrimary }}
                >
                  <Coffee size={13} /> 5m Break
                </button>
                <button
                  onClick={() => {
                    clearLastSessionSummary();
                    setCurrentPage('mistake_book');
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5"
                  style={{
                    background: sceneAccent,
                    color: isDarkFocusScene ? '#09090B' : '#fff',
                  }}
                >
                  <BookMarked size={13} /> Log Mistake
                </button>
                <button
                  onClick={clearLastSessionSummary}
                  className="p-1.5 rounded-lg"
                  style={{ color: sceneTextSecondary }}
                  aria-label="Dismiss debrief"
                >
                  <X size={15} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── 4. CENTERPIECE: UNOBSTRUCTED EDITORIAL CHRONO OVER COZY WINDOW ── */}
        <div className="flex flex-col items-center justify-center py-4 sm:py-6 text-center select-none">
          {penalties > 0 && (
            <div
              className="mb-3 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 border backdrop-blur-md"
              style={{
                background: 'rgba(220,38,38,0.18)',
                borderColor: 'rgba(239,68,68,0.4)',
                color: '#FCA5A5',
              }}
            >
              <ShieldAlert size={13} /> {penalties} tab switch{penalties > 1 ? 'es' : ''} noted
            </div>
          )}

          <div
            className="px-3.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-[0.18em] border backdrop-blur-md mb-4"
            style={{
              background: sceneCardBg,
              borderColor: sceneCardBorder,
              color: isDarkFocusScene ? '#FDE68A' : sceneAccent,
            }}
          >
            {selectedSubject}
            {topic.trim() ? ` · ${topic.trim().slice(0, 36)}` : ''}
          </div>

          <div
            className="font-display font-semibold tracking-tight leading-none timer-text drop-shadow-sm"
            style={{
              color: isUrgent ? '#FCA5A5' : sceneTextPrimary,
              fontSize: 'clamp(3.35rem, 11vw, 6.2rem)',
            }}
          >
            {displayMainTime}
          </div>

          {/* Minimal Horizon Progress Line */}
          <div
            className="w-56 sm:w-80 h-1 rounded-full overflow-hidden mt-5"
            style={{ background: isDarkFocusScene ? 'rgba(255,255,255,0.16)' : 'rgba(22,21,35,0.10)' }}
          >
            <motion.div
              className="h-full rounded-full"
              style={{ background: isUrgent ? '#EF4444' : sceneAccent }}
              animate={{ width: `${Math.max(mode === 'focus' || mode === 'break' ? 3 : 0, Math.min(100, progress))}%` }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>

          <p
            className="mt-3 text-[11px] font-bold uppercase tracking-[0.2em]"
            style={{ color: sceneTextSecondary }}
          >
            {isActive
              ? mode === 'break'
                ? 'Break · Rest your eyes'
                : softPeekNav
                ? 'Focusing · Soft Peek active'
                : 'Locked in · Distractions hidden'
              : mode === 'stopwatch'
              ? 'Open Flow Stopwatch'
              : 'Paused · Tap Start to lock in'}
          </p>
        </div>

        {/* ── 5. TIMER CONTROLS, MODES & PRESETS ── */}
        <div
          className="flex flex-col items-center gap-3.5 transition-opacity duration-500"
          style={{ opacity: hudOpacity }}
        >
          <div className="flex items-center gap-4">
            <button
              onClick={resetTimer}
              className="w-11 h-11 rounded-full border backdrop-blur-md flex items-center justify-center transition-transform active:scale-95"
              style={{ background: sceneCardBg, borderColor: sceneCardBorder, color: sceneTextSecondary }}
              title="Reset"
              aria-label="Reset Timer"
            >
              <RotateCcw size={18} />
            </button>

            <motion.button
              onClick={toggleTimer}
              whileTap={{ scale: 0.94 }}
              whileHover={{ scale: 1.04 }}
              className="w-16 h-16 rounded-full flex items-center justify-center shadow-lg"
              style={{
                background: isUrgent ? '#EF4444' : sceneAccent,
                color: isDarkFocusScene ? '#09090B' : '#fff',
              }}
              aria-label={isActive ? 'Pause' : 'Start'}
            >
              {isActive ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" className="ml-0.5" />}
            </motion.button>

            {elapsedSeconds >= 60 && mode !== 'break' ? (
              <button
                onClick={finishEarly}
                className="px-3.5 h-11 rounded-full border backdrop-blur-md text-xs font-bold flex items-center gap-1.5 transition-colors"
                style={{ background: sceneCardBg, borderColor: sceneAccent, color: sceneAccent }}
                title="Save session cleanly"
              >
                <Check size={15} /> Finish ({Math.max(1, Math.round(elapsedSeconds / 60))}m)
              </button>
            ) : (
              <div className="w-11 h-11" />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <div
              className="flex p-1 rounded-full border backdrop-blur-md"
              style={{ background: sceneCardBg, borderColor: sceneCardBorder }}
            >
              {[
                { id: 'focus', label: 'Focus' },
                { id: 'break', label: 'Break 5m' },
                { id: 'stopwatch', label: 'Stopwatch' },
              ].map((mItem) => {
                const active = mode === mItem.id;
                return (
                  <button
                    key={mItem.id}
                    onClick={() => setMode(mItem.id as any)}
                    className="px-3 py-1 rounded-full text-xs font-semibold transition-colors"
                    style={{
                      background: active ? sceneAccent : 'transparent',
                      color: active ? (isDarkFocusScene ? '#09090B' : '#fff') : sceneTextSecondary,
                    }}
                  >
                    {mItem.label}
                  </button>
                );
              })}
            </div>

            {mode === 'focus' && (
              <div
                className="flex items-center gap-1 p-1 rounded-full border backdrop-blur-md"
                style={{ background: sceneCardBg, borderColor: sceneCardBorder }}
              >
                <button
                  onClick={() => adjustTime(-5)}
                  disabled={isActive}
                  className="w-7 h-7 rounded-full flex items-center justify-center disabled:opacity-35"
                  style={{ color: sceneTextSecondary }}
                  aria-label="Decrease 5 minutes"
                >
                  <Minus size={13} />
                </button>
                {PRESETS.map((mins) => {
                  const active = initialTime === mins * 60;
                  return (
                    <button
                      key={mins}
                      onClick={() => setPreset(mins)}
                      disabled={isActive}
                      className="px-2.5 py-1 rounded-full text-xs font-bold transition-colors disabled:opacity-50"
                      style={{
                        background: active ? sceneAccent : 'transparent',
                        color: active ? (isDarkFocusScene ? '#09090B' : '#fff') : sceneTextSecondary,
                      }}
                    >
                      {mins >= 60 ? `${mins / 60}h` : `${mins}m`}
                    </button>
                  );
                })}
                <button
                  onClick={() => adjustTime(5)}
                  disabled={isActive}
                  className="w-7 h-7 rounded-full flex items-center justify-center disabled:opacity-35"
                  style={{ color: sceneTextSecondary }}
                  aria-label="Increase 5 minutes"
                >
                  <Plus size={13} />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* ── 6. ATMOSPHERE, FREQUENCIES & NATIVE SPOTIFY DOCK ── */}
        <div
          className="w-full max-w-3xl mx-auto space-y-2.5 transition-opacity duration-500"
          style={{ opacity: hudOpacity }}
        >
          <div
            className="rounded-2xl p-3 border backdrop-blur-md flex flex-col lg:flex-row items-center justify-between gap-3"
            style={{ background: sceneCardBg, borderColor: sceneCardBorder }}
          >
            {/* 4 Classic + 3 Cozy Plus Moods */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {(Object.keys(ATMOSPHERES) as AtmosphereId[]).map((id) => {
                const a = ATMOSPHERES[id];
                const locked = Boolean(a.premium && !hasSanctuaryAccess);
                const active = theme.id === id;
                return (
                  <button
                    key={id}
                    onClick={() => {
                      if (locked) {
                        setBillingModalOpen(true);
                        return;
                      }
                      setAtmosphere(id);
                    }}
                    title={locked ? `${a.label} — Unlock with Flow Plus (₹79/mo)` : a.scienceHint}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold border transition-all"
                    style={{
                      background: active ? (isDarkFocusScene ? 'rgba(255,255,255,0.14)' : '#18181B') : 'transparent',
                      borderColor: active ? a.accent : sceneCardBorder,
                      color: active ? '#FFFFFF' : sceneTextSecondary,
                      opacity: locked ? 0.78 : 1,
                    }}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                      style={{ background: a.swatchColor }}
                    />
                    <span>{a.label}</span>
                    {locked && <Lock size={10} className="opacity-80" />}
                  </button>
                );
              })}
            </div>

            {/* Focus Frequencies + Dual Mix + Nova Alarm + Spotify Toggle */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {SOUNDSCAPES.map((snd) => {
                const locked = Boolean(snd.premium && !hasSanctuaryAccess);
                const isPrimary = activeSound === snd.id;
                const isLayered = layeredSound === snd.id;
                const active = isPrimary || isLayered;
                return (
                  <button
                    key={snd.id}
                    onClick={() => {
                      if (locked) {
                        setBillingModalOpen(true);
                        return;
                      }
                      if (mixMode && activeSound && activeSound !== snd.id) {
                        setLayeredSound(isLayered ? null : snd.id);
                        return;
                      }
                      setSound(isPrimary ? null : snd.id);
                      if (isPrimary) setMixMode(false);
                    }}
                    title={
                      locked
                        ? `${snd.label} — Unlock with Flow Plus (₹79/mo)`
                        : mixMode && activeSound && activeSound !== snd.id
                        ? `Layer ${snd.label} over primary sound`
                        : snd.hint || snd.label
                    }
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold border transition-colors"
                    style={{
                      background: isPrimary
                        ? sceneAccent
                        : isLayered
                        ? 'rgba(245, 158, 11, 0.22)'
                        : 'transparent',
                      borderColor: active ? sceneAccent : sceneCardBorder,
                      color: isPrimary ? (isDarkFocusScene ? '#09090B' : '#fff') : sceneTextSecondary,
                      opacity: locked ? 0.78 : 1,
                    }}
                  >
                    <snd.icon size={13} />
                    <span>{snd.label}</span>
                    {locked && <Lock size={10} className="opacity-80" />}
                    {isLayered && <span className="text-[9px] font-bold opacity-85">+MIX</span>}
                  </button>
                );
              })}

              {activeSound && (
                <button
                  type="button"
                  onClick={() => {
                    if (!hasSanctuaryAccess) {
                      setBillingModalOpen(true);
                      return;
                    }
                    if (layeredSound && !mixMode) {
                      setLayeredSound(null);
                      return;
                    }
                    setMixMode((v) => !v);
                  }}
                  title={
                    !hasSanctuaryAccess
                      ? 'Layer two focus soundscapes with Flow Plus (₹79/mo)'
                      : layeredSound
                      ? 'Mix active — tap a sound to swap or click to clear'
                      : 'Blend a second ambient sound cleanly'
                  }
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold border transition-colors"
                  style={{
                    background: mixMode || layeredSound ? 'rgba(16, 185, 129, 0.16)' : 'transparent',
                    borderColor: mixMode || layeredSound ? '#10B981' : sceneCardBorder,
                    color: mixMode || layeredSound ? '#6EE7B7' : sceneTextSecondary,
                  }}
                >
                  {!hasSanctuaryAccess ? <Lock size={11} /> : <Layers size={12} />}
                  <span>
                    {layeredSound ? 'Mixed' : mixMode ? 'Pick 2nd Sound' : '+ Mix'}
                  </span>
                </button>
              )}

              {activeSound && (
                <div className="flex items-center gap-1.5 px-2">
                  <Volume2 size={13} style={{ color: sceneAccent }} />
                  <input
                    type="range"
                    min={0.05}
                    max={1}
                    step={0.05}
                    value={volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    className="w-16 cursor-pointer"
                    style={{ accentColor: sceneAccent }}
                    aria-label="Soundscape volume"
                  />
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  const next = !novaVoiceEnabled;
                  setNovaVoiceEnabled(next);
                  if (next) {
                    triggerNovaCompletionAlarm(
                      { kind: 'focus', subject: selectedSubject, minutes: Math.max(1, Math.round(initialTime / 60)), xpEarned: 0 },
                      { voiceEnabled: true, playChime: true, delaySpeechMs: 300 }
                    );
                  }
                }}
                title="Nova AI celebrates aloud with a chime when your focus session finishes"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold border transition-colors"
                style={{
                  background: novaVoiceEnabled ? 'rgba(245, 158, 11, 0.16)' : 'transparent',
                  borderColor: novaVoiceEnabled ? sceneAccent : sceneCardBorder,
                  color: novaVoiceEnabled ? sceneTextPrimary : sceneTextSecondary,
                }}
              >
                {novaVoiceEnabled ? <Volume2 size={13} style={{ color: sceneAccent }} /> : <VolumeX size={13} />}
                <span>Nova Alarm {novaVoiceEnabled ? 'ON' : 'OFF'}</span>
              </button>

              <button
                onClick={() => setSpotifyOpen(!spotifyOpen)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors"
                style={{
                  background: spotifyOpen || spotifyUser ? '#1DB954' : 'transparent',
                  borderColor: spotifyOpen || spotifyUser ? '#1DB954' : sceneCardBorder,
                  color: spotifyOpen || spotifyUser ? '#000' : sceneTextPrimary,
                }}
              >
                <Music size={13} />
                <span>{spotifyUser ? spotifyUser.display_name.split(' ')[0] : 'Spotify'}</span>
              </button>
            </div>
          </div>

          {/* ── SPOTIFY DRAWER (Native OAuth Player + Curated Embed Fallback) ── */}
          <AnimatePresence>
            {spotifyOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div
                  className="rounded-2xl p-4 border backdrop-blur-md space-y-3"
                  style={{ background: sceneCardBg, borderColor: sceneCardBorder }}
                >
                  {/* Header: Connected Profile, Beta OAuth CTA, or Clean Public Study Player Badge */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {spotifyUser ? (
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#1DB954]" />
                        <span className="text-xs font-bold" style={{ color: sceneTextPrimary }}>
                          Connected as {spotifyUser.display_name}
                        </span>
                        <span
                          className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full"
                          style={{ background: 'rgba(29,185,84,0.16)', color: '#1DB954' }}
                        >
                          {spotifyUser.product}
                        </span>
                      </div>
                    ) : oauthConfigured ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={handleConnectSpotify}
                          className="px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5"
                          style={{ background: '#1DB954', color: '#000' }}
                        >
                          <Music size={13} />
                          Connect Spotify Account
                        </button>
                        <span className="text-[11px]" style={{ color: sceneTextSecondary }}>
                          Sign in to load your own playlists &amp; controls
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-[#1DB954]" />
                          <span className="text-xs font-bold" style={{ color: sceneTextPrimary }}>
                            Spotify Focus Player
                          </span>
                          <span
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                            style={{ background: 'rgba(29,185,84,0.14)', color: '#1DB954' }}
                          >
                            Instant Playback
                          </span>
                        </div>
                        <span className="text-[11px]" style={{ color: sceneTextSecondary }}>
                          Pick a study mix or paste any Spotify link below
                        </span>
                      </div>
                    )}

                    {spotifyUser && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setShowEmbedFallback(!showEmbedFallback)}
                          className="text-[11px] font-semibold underline underline-offset-2"
                          style={{ color: sceneTextSecondary }}
                        >
                          {showEmbedFallback ? 'Native Controls' : 'Mini Embed'}
                        </button>
                        <button
                          onClick={handleDisconnectSpotify}
                          className="text-xs font-semibold flex items-center gap-1 px-2 py-1 rounded-lg border"
                          style={{ borderColor: sceneCardBorder, color: sceneTextSecondary }}
                        >
                          <LogOut size={12} /> Disconnect
                        </button>
                      </div>
                    )}
                  </div>

                  {/* NATIVE CONNECTED PLAYER */}
                  {spotifyUser && !showEmbedFallback ? (
                    <div className="space-y-3">
                      {/* Now Playing Controls */}
                      <div
                        className="p-3 rounded-xl border flex items-center justify-between gap-3"
                        style={{
                          background: isDarkFocusScene ? 'rgba(0,0,0,0.32)' : 'rgba(0,0,0,0.04)',
                          borderColor: sceneCardBorder,
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {nowPlaying?.album_art ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={nowPlaying.album_art} alt="Album art" className="w-10 h-10 rounded-lg object-cover shrink-0" />
                          ) : (
                            <div
                              className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                              style={{ background: 'rgba(29,185,84,0.18)', color: '#1DB954' }}
                            >
                              <Music size={18} />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate" style={{ color: sceneTextPrimary }}>
                              {nowPlaying?.track_name || 'Pick a playlist below to play'}
                            </div>
                            <div className="text-[11px] truncate" style={{ color: sceneTextSecondary }}>
                              {nowPlaying?.artist_name ||
                                (spotifyDeviceId ? 'Study Flow Web Player Ready' : 'Uses active Spotify app or Web SDK')}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => handleSkipSpotify('previous')}
                            className="p-2 rounded-full border"
                            style={{ borderColor: sceneCardBorder, color: sceneTextPrimary }}
                            aria-label="Previous track"
                          >
                            <SkipBack size={14} />
                          </button>
                          <button
                            onClick={handleToggleSpotifyPlay}
                            className="w-9 h-9 rounded-full flex items-center justify-center"
                            style={{ background: '#1DB954', color: '#000' }}
                            aria-label={nowPlaying?.is_playing ? 'Pause Spotify' : 'Play Spotify'}
                          >
                            {nowPlaying?.is_playing ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" className="ml-0.5" />}
                          </button>
                          <button
                            onClick={() => handleSkipSpotify('next')}
                            className="p-2 rounded-full border"
                            style={{ borderColor: sceneCardBorder, color: sceneTextPrimary }}
                            aria-label="Next track"
                          >
                            <SkipForward size={14} />
                          </button>
                        </div>
                      </div>

                      {/* User Playlists Strip */}
                      {spotifyPlaylists.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: sceneTextSecondary }}>
                            Your Spotify Playlists
                          </div>
                          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                            {spotifyPlaylists.map((pl) => (
                              <button
                                key={pl.id}
                                onClick={() => handlePlayPlaylist(pl)}
                                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border shrink-0 transition-colors"
                                style={{ borderColor: sceneCardBorder, background: 'transparent', color: sceneTextPrimary }}
                              >
                                {pl.image_url && (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={pl.image_url} alt={pl.name} className="w-6 h-6 rounded object-cover" />
                                )}
                                <span className="text-xs font-semibold max-w-[130px] truncate">{pl.name}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* EMBED FALLBACK + CURATED STUDY PLAYLISTS */
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {CURATED_SPOTIFY.map((p) => {
                            const active = spotifyUrl === p.url;
                            return (
                              <button
                                key={p.label}
                                onClick={() => setSpotifyUrl(p.url)}
                                className="px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors"
                                style={{
                                  background: active ? '#1DB954' : 'transparent',
                                  borderColor: active ? '#1DB954' : sceneCardBorder,
                                  color: active ? '#000' : sceneTextSecondary,
                                }}
                              >
                                {p.label}
                              </button>
                            );
                          })}
                        </div>

                        <form onSubmit={handleApplySpotify} className="flex items-center gap-1.5 flex-1 sm:flex-initial">
                          <input
                            type="url"
                            value={spotifyInput}
                            onChange={(e) => setSpotifyInput(e.target.value)}
                            placeholder="Paste Spotify playlist/track link..."
                            className="px-3 py-1.5 rounded-lg border text-base sm:text-xs outline-none w-full sm:w-56"
                            style={{
                              background: isDarkFocusScene ? 'rgba(0,0,0,0.32)' : '#FFFFFF',
                              borderColor: sceneCardBorder,
                              color: sceneTextPrimary,
                            }}
                          />
                          <button
                            type="submit"
                            className="px-3 py-1.5 rounded-lg text-xs font-bold shrink-0"
                            style={{ background: '#1DB954', color: '#000' }}
                          >
                            Load
                          </button>
                        </form>
                      </div>

                      {spotifyErr && <p className="text-xs font-medium text-red-400">{spotifyErr}</p>}

                      <iframe
                        src={`${spotifyUrl}?utm_source=generator&theme=${isDarkFocusScene ? '0' : '1'}`}
                        width="100%"
                        height="152"
                        frameBorder="0"
                        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                        loading="lazy"
                        className="rounded-xl"
                        title="Spotify Study Player"
                      />
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Science Hint + Calm Botanical Garden Maturity */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px]" style={{ color: sceneTextSecondary }}>
            <span>{theme.scienceHint}</span>
            <span className="flex items-center gap-1.5 font-semibold">
              <Trees size={12} style={{ color: sceneAccent }} />
              {getSanctuaryMaturity(focusGarden.length).label} · {getSanctuaryMaturity(focusGarden.length).subtitle}
            </span>
          </div>
        </div>
      </div>

      {/* ── ZEN LOCK EXIT MODAL ── */}
      <AnimatePresence>
        {showExitConfirm && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div
              onClick={() => setShowExitConfirm(false)}
              className="fixed inset-0"
              style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(6px)' }}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative z-10 w-full max-w-sm rounded-2xl p-6 border space-y-4"
              style={{
                background: 'var(--surface-2)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-1)',
              }}
            >
              <div className="flex items-center gap-2.5 text-amber-500 font-bold text-base">
                <ShieldAlert size={20} />
                Leave Zen Lock Session?
              </div>
              <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-2)' }}>
                Your timer is running with Zen Lock ON. Leaving now records a distraction penalty (-5 XP), or stay to finish blooming your tree.
              </p>
              <div className="flex gap-2.5 pt-1">
                <button
                  onClick={() => setShowExitConfirm(false)}
                  className="btn-primary flex-1 text-xs"
                  style={{ height: 40 }}
                >
                  Keep Focusing
                </button>
                <button
                  onClick={() => {
                    addPenalty();
                    setZenMode(false);
                    setShowExitConfirm(false);
                    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
                    setCurrentPage('timer');
                  }}
                  className="btn-secondary flex-1 text-xs"
                  style={{ height: 40 }}
                >
                  Leave Anyway
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
