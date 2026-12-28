'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Feather,
  Plus,
  Search,
  Pin,
  Eye,
  EyeOff,
  Trash2,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronLeft,
  CalendarDays,
  ListTodo,
  Sparkles,
  Check,
  Cloud,
  HardDrive,
  Palette,
} from 'lucide-react';
import { useTimerStore, getLocalDateStr } from '@/store/useTimerStore';
import {
  useJournalStore,
  JOURNAL_MOODS,
  type JournalEntry,
} from '@/store/useJournalStore';
import { supabase } from '@/lib/supabase';

type PaperThemeId = 'default' | 'parchment' | 'sage' | 'midnight';

interface PaperTheme {
  id: PaperThemeId;
  label: string;
  subtitle: string;
  swatch: string;
  background: string;
  headerBg: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
  accentBg: string;
  pillBg: string;
  fontFamily: string;
  vignette?: string;
}

const PAPER_THEMES: Record<PaperThemeId, PaperTheme> = {
  default: {
    id: 'default',
    label: 'Ivory (Default)',
    subtitle: 'Clean modern paper',
    swatch: '#FAF8F3',
    background: 'var(--surface-1)',
    headerBg: 'color-mix(in srgb, var(--surface-1) 88%, transparent)',
    text: 'var(--text-1)',
    muted: 'var(--text-3)',
    border: 'var(--border-subtle)',
    accent: 'var(--accent)',
    accentBg: 'var(--accent-subtle)',
    pillBg: 'var(--surface-2)',
    fontFamily: 'inherit',
  },
  parchment: {
    id: 'parchment',
    label: 'Old Parchment',
    subtitle: 'Warm vintage beige · Serif',
    swatch: '#EFE2C6',
    background: 'linear-gradient(180deg, #F5ECDA 0%, #EFE2C6 100%)',
    headerBg: 'rgba(245, 236, 218, 0.88)',
    text: '#2F2419',
    muted: '#7A634A',
    border: 'rgba(139, 98, 45, 0.18)',
    accent: '#8B4513',
    accentBg: 'rgba(139, 69, 19, 0.11)',
    pillBg: 'rgba(255, 250, 238, 0.72)',
    fontFamily: "Georgia, Cambria, 'Times New Roman', serif",
    vignette: 'inset 0 0 90px rgba(139, 98, 45, 0.09)',
  },
  sage: {
    id: 'sage',
    label: 'Mist Sage',
    subtitle: 'Calm botanical paper',
    swatch: '#EBF2EC',
    background: 'linear-gradient(180deg, #F1F6F1 0%, #E7F0E8 100%)',
    headerBg: 'rgba(241, 246, 241, 0.88)',
    text: '#1D2B22',
    muted: '#5D7263',
    border: 'rgba(45, 106, 79, 0.16)',
    accent: '#2D6A4F',
    accentBg: 'rgba(45, 106, 79, 0.11)',
    pillBg: 'rgba(255, 255, 255, 0.68)',
    fontFamily: 'inherit',
  },
  midnight: {
    id: 'midnight',
    label: 'Ink Slate',
    subtitle: 'Quiet late-night page',
    swatch: '#161A23',
    background: '#161A23',
    headerBg: 'rgba(22, 26, 35, 0.88)',
    text: '#ECEAE2',
    muted: '#8F96A8',
    border: 'rgba(255, 255, 255, 0.08)',
    accent: '#93A5FF',
    accentBg: 'rgba(147, 165, 255, 0.14)',
    pillBg: 'rgba(255, 255, 255, 0.06)',
    fontFamily: 'inherit',
  },
};

const PAPER_STORAGE_KEY = 'workflow_journal_paper_v1';

function formatShortDate(iso: string): string {
  const dt = new Date(iso);
  const dateStr = getLocalDateStr(dt);
  const today = getLocalDateStr();
  if (dateStr === today) return 'Today';
  return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function formatFullTimestamp(iso: string): string {
  const dt = new Date(iso);
  return `${dt.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })} · ${dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function extractTaskCandidates(content: string): string[] {
  const lines = content
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/^[-*•☐✓\[\]\dxX.)\s]+/, '')
        .replace(/^\[\d{1,2}:\d{2}\s*(?:AM|PM)?\]\s*/i, '')
        .trim(),
    )
    .filter((line) => line.length >= 4 && line.length <= 120);

  return Array.from(new Set(lines)).slice(0, 6);
}

function groupEntries(entries: JournalEntry[]) {
  const now = Date.now();
  const weekMs = 7 * 24 * 60 * 60 * 1000;

  const pinned: JournalEntry[] = [];
  const recent: JournalEntry[] = [];
  const earlier: JournalEntry[] = [];

  for (const e of entries) {
    if (e.pinned) {
      pinned.push(e);
    } else if (now - new Date(e.updated_at).getTime() <= weekMs) {
      recent.push(e);
    } else {
      earlier.push(e);
    }
  }

  return [
    { label: 'Pinned', items: pinned },
    { label: 'This Week', items: recent },
    { label: 'Earlier', items: earlier },
  ].filter((g) => g.items.length > 0);
}

export default function Journal() {
  const user = useTimerStore((s) => s.user);
  const showToast = useTimerStore((s) => s.showNotification);
  const userId = user?.id || 'guest-local';

  const {
    entries,
    loadedForUser,
    syncStatus,
    fetchEntries,
    openOrCreateTodayEntry,
    createNote,
    updateEntry,
    deleteEntry,
  } = useJournalStore();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showListOnMobile, setShowListOnMobile] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [privacyBlur, setPrivacyBlur] = useState(false);
  const [showMoodPicker, setShowMoodPicker] = useState(false);
  const [showPaperPicker, setShowPaperPicker] = useState(false);
  const [paperThemeId, setPaperThemeId] = useState<PaperThemeId>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(PAPER_STORAGE_KEY) as PaperThemeId | null;
      if (saved && saved in PAPER_THEMES) return saved;
    }
    return 'default';
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [convertingTasks, setConvertingTasks] = useState(false);

  const activePaper = PAPER_THEMES[paperThemeId] || PAPER_THEMES.default;

  const handleSelectPaper = (id: PaperThemeId) => {
    setPaperThemeId(id);
    setShowPaperPicker(false);
    try {
      localStorage.setItem(PAPER_STORAGE_KEY, id);
    } catch {}
  };

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Load entries cleanly for current user
  useEffect(() => {
    if (loadedForUser !== userId) {
      void fetchEntries(userId);
    }
  }, [userId, loadedForUser, fetchEntries]);

  // Select first entry or open Today's Journal automatically once loaded
  useEffect(() => {
    if (loadedForUser !== userId) return;
    if (selectedId && entries.some((e) => e.id === selectedId)) return;

    if (entries.length > 0) {
      setSelectedId(entries[0].id);
    } else {
      const todayEntry = openOrCreateTodayEntry(userId);
      setSelectedId(todayEntry.id);
    }
  }, [entries, loadedForUser, userId, selectedId, openOrCreateTodayEntry]);

  const activeEntry = useMemo(
    () => entries.find((e) => e.id === selectedId) || null,
    [entries, selectedId],
  );

  // Auto-resize pure blank textarea to feel like natural unlined paper
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(320, el.scrollHeight)}px`;
  }, [activeEntry?.id, activeEntry?.content]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.content.toLowerCase().includes(q) ||
        e.mood.toLowerCase().includes(q),
    );
  }, [entries, searchQuery]);

  const grouped = useMemo(() => groupEntries(filteredEntries), [filteredEntries]);

  const handleOpenToday = () => {
    const today = openOrCreateTodayEntry(userId);
    setSelectedId(today.id);
    setShowListOnMobile(false);
    setConfirmDeleteId(null);
  };

  const handleCreateNote = () => {
    const note = createNote(userId);
    setSelectedId(note.id);
    setShowListOnMobile(false);
    setConfirmDeleteId(null);
  };

  const handleDeleteActive = async () => {
    if (!activeEntry) return;
    const deletedId = activeEntry.id;
    const remaining = entries.filter((e) => e.id !== deletedId);
    setConfirmDeleteId(null);
    await deleteEntry(userId, deletedId);
    setSelectedId(remaining[0]?.id ?? null);
    showToast('Entry Removed', 'Moved out of your Journal.', 'success');
  };

  const handleConvertToPlanner = async () => {
    if (!activeEntry || !activeEntry.content.trim() || convertingTasks) return;
    const candidates = extractTaskCandidates(activeEntry.content);
    if (candidates.length === 0) {
      showToast('Nothing to Extract', 'Write short lines or bullet thoughts first to turn them into tasks.', 'warning');
      return;
    }

    setConvertingTasks(true);
    const todayStr = getLocalDateStr();
    const storageKey = user?.id ? `workflow_planner_tasks_${user.id}` : 'workflow_planner_tasks';

    try {
      let addedCount = 0;
      const insertedLocals: { id: string; title: string; completed: boolean; due_date: string }[] = [];

      if (user && !user.id.startsWith('guest-')) {
        const rows = candidates.map((title) => ({
          user_id: user.id,
          title,
          completed: false,
          due_date: todayStr,
        }));
        const { data, error } = await supabase.from('tasks').insert(rows).select();
        if (!error && Array.isArray(data)) {
          insertedLocals.push(...data);
          addedCount = data.length;
        }
      }

      if (insertedLocals.length === 0) {
        candidates.forEach((title, idx) => {
          insertedLocals.push({
            id: `local_${Date.now()}_${idx}`,
            title,
            completed: false,
            due_date: todayStr,
          });
        });
        addedCount = insertedLocals.length;
      }

      try {
        const raw = localStorage.getItem(storageKey);
        const existing = raw ? JSON.parse(raw) : [];
        const merged = [...(Array.isArray(existing) ? existing : []), ...insertedLocals];
        localStorage.setItem(storageKey, JSON.stringify(merged));
      } catch {}

      showToast(
        'Added to Today’s Planner',
        `${addedCount} task${addedCount > 1 ? 's' : ''} created cleanly from your note.`,
        'success',
      );
    } catch {
      showToast('Planner Sync Issue', 'Could not convert note lines right now.', 'error');
    } finally {
      setConvertingTasks(false);
    }
  };

  const wordCount = countWords(activeEntry?.content || '');

  return (
    <div
      className="flex-1 flex h-[100dvh] pt-[60px] sm:pt-[64px] pb-[82px] overflow-hidden"
      style={{ background: 'var(--surface-0)', color: 'var(--text-1)' }}
    >
      {/* ── LEFT INDEX RAIL (Calm, Minimal) ── */}
      {!sidebarCollapsed && (
        <aside
          className={`${
            showListOnMobile ? 'flex' : 'hidden md:flex'
          } w-full md:w-[276px] lg:w-[296px] flex-col shrink-0 border-r h-full`}
          style={{
            background: 'var(--surface-0)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {/* Rail Header */}
          <div className="px-4 pt-5 pb-3 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Feather size={16} style={{ color: 'var(--accent)' }} />
                <h1 className="text-base font-bold tracking-tight" style={{ color: 'var(--text-1)' }}>
                  Journal
                </h1>
              </div>

              <button
                type="button"
                onClick={() => setPrivacyBlur((v) => !v)}
                title={privacyBlur ? 'Show entry previews' : 'Blur entry previews for privacy'}
                className="p-1.5 rounded-lg transition-colors"
                style={{
                  background: privacyBlur ? 'var(--accent-subtle)' : 'transparent',
                  color: privacyBlur ? 'var(--accent)' : 'var(--text-3)',
                }}
              >
                {privacyBlur ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleOpenToday}
                className="px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                style={{
                  background: 'var(--surface-2)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-1)',
                }}
              >
                <CalendarDays size={13} style={{ color: 'var(--accent)' }} />
                Today
              </button>
              <button
                type="button"
                onClick={handleCreateNote}
                className="px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90 text-white"
                style={{ background: 'var(--accent)' }}
              >
                <Plus size={13} />
                New Note
              </button>
            </div>

            {/* Search */}
            <div className="relative">
              <Search
                size={13}
                className="absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--text-3)' }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search thoughts..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs outline-none transition-colors"
                style={{
                  background: 'var(--surface-1)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-1)',
                }}
              />
            </div>
          </div>

          {/* Entries Timeline */}
          <div className="flex-1 overflow-y-auto px-3 pb-6 space-y-5 custom-scrollbar">
            {grouped.length === 0 ? (
              <div className="text-center py-10 px-4">
                <p className="text-xs font-medium" style={{ color: 'var(--text-3)' }}>
                  No matching entries yet.
                </p>
              </div>
            ) : (
              grouped.map((group) => (
                <div key={group.label} className="space-y-1">
                  <div
                    className="px-2 text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--text-3)' }}
                  >
                    {group.label}
                  </div>
                  {group.items.map((item) => {
                    const isSelected = item.id === activeEntry?.id;
                    const displayTitle = item.title.trim() || 'Untitled thought';
                    const previewLine =
                      item.content.trim().split(/\r?\n/).find(Boolean)?.slice(0, 64) || 'Empty page';

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(item.id);
                          setShowListOnMobile(false);
                          setConfirmDeleteId(null);
                          setShowMoodPicker(false);
                          setShowPaperPicker(false);
                        }}
                        className="w-full text-left px-3 py-2.5 rounded-xl transition-colors border"
                        style={{
                          background: isSelected ? 'var(--surface-2)' : 'transparent',
                          borderColor: isSelected ? 'var(--border-default)' : 'transparent',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-xs font-semibold truncate ${
                              privacyBlur ? 'blur-[4px] select-none' : ''
                            }`}
                            style={{ color: 'var(--text-1)' }}
                          >
                            {displayTitle}
                          </span>
                          <span
                            className="text-[10px] shrink-0 tabular-nums"
                            style={{ color: 'var(--text-3)' }}
                          >
                            {formatShortDate(item.updated_at)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 mt-1">
                          <span
                            className={`text-[11px] truncate ${
                              privacyBlur ? 'blur-[4px] select-none' : ''
                            }`}
                            style={{ color: 'var(--text-3)' }}
                          >
                            {previewLine}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {item.mood && (
                              <span
                                className="text-[10px] px-1.5 py-0.5 rounded-md font-medium"
                                style={{
                                  background: 'var(--accent-subtle)',
                                  color: 'var(--accent)',
                                }}
                              >
                                {item.mood}
                              </span>
                            )}
                            {item.pinned && (
                              <Pin size={10} style={{ color: 'var(--accent)' }} />
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </aside>
      )}

      {/* ── MAIN UNLINED BLANK CANVAS ── */}
      <main
        className={`${
          showListOnMobile ? 'hidden md:flex' : 'flex'
        } flex-1 flex-col h-full overflow-y-auto custom-scrollbar transition-colors duration-300`}
        style={{
          background: activePaper.background,
          boxShadow: activePaper.vignette,
          color: activePaper.text,
        }}
      >
        {/* Discreet Top Bar */}
        <div
          className="sticky top-0 z-20 flex items-center justify-between px-4 sm:px-8 py-3.5 backdrop-blur-md transition-colors duration-300"
          style={{ background: activePaper.headerBg }}
        >
          <div className="flex items-center gap-2">
            {/* Mobile Back to Index */}
            <button
              type="button"
              onClick={() => setShowListOnMobile(true)}
              className="md:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border"
              style={{
                background: activePaper.pillBg,
                borderColor: activePaper.border,
                color: activePaper.text,
              }}
            >
              <ChevronLeft size={14} />
              Entries
            </button>

            {/* Desktop Focus Collapse Toggle */}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              title={sidebarCollapsed ? 'Show index' : 'Focus writing view'}
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors"
              style={{ color: activePaper.muted }}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
              <span>{sidebarCollapsed ? 'Index' : 'Expand'}</span>
            </button>

            {/* Paper Color / Old-Style Parchment Picker */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowPaperPicker((v) => !v);
                  setShowMoodPicker(false);
                }}
                title="Change page color & style"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors"
                style={{
                  background: activePaper.pillBg,
                  borderColor: activePaper.border,
                  color: activePaper.text,
                }}
              >
                <span
                  className="w-3 h-3 rounded-full border shrink-0"
                  style={{
                    background: activePaper.swatch,
                    borderColor: activePaper.border,
                  }}
                />
                <Palette size={11} style={{ color: activePaper.muted }} />
                <span>{paperThemeId === 'default' ? 'Page Color' : activePaper.label}</span>
              </button>

              <AnimatePresence>
                {showPaperPicker && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.96 }}
                    className="absolute left-0 top-9 p-2 rounded-2xl border shadow-xl w-64 z-30 space-y-1"
                    style={{
                      background: 'var(--surface-2)',
                      borderColor: 'var(--border-default)',
                    }}
                  >
                    <div
                      className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: 'var(--text-3)' }}
                    >
                      Page Style
                    </div>
                    {(Object.values(PAPER_THEMES) as PaperTheme[]).map((pt) => {
                      const isSelected = pt.id === paperThemeId;
                      return (
                        <button
                          key={pt.id}
                          type="button"
                          onClick={() => handleSelectPaper(pt.id)}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors border"
                          style={{
                            background: isSelected ? 'var(--accent-subtle)' : 'transparent',
                            borderColor: isSelected ? 'var(--accent)' : 'transparent',
                          }}
                        >
                          <span
                            className="w-5 h-5 rounded-full border shrink-0 shadow-sm"
                            style={{
                              background: pt.swatch,
                              borderColor: 'var(--border-default)',
                            }}
                          />
                          <div className="flex-1 min-w-0">
                            <div
                              className="text-xs font-semibold truncate"
                              style={{
                                color: 'var(--text-1)',
                                fontFamily: pt.id === 'parchment' ? pt.fontFamily : undefined,
                              }}
                            >
                              {pt.label}
                            </div>
                            <div className="text-[10px] truncate" style={{ color: 'var(--text-3)' }}>
                              {pt.subtitle}
                            </div>
                          </div>
                          {isSelected && <Check size={13} style={{ color: 'var(--accent)' }} />}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Mood Selector */}
            {activeEntry && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowMoodPicker((v) => !v);
                    setShowPaperPicker(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors"
                  style={{
                    background: activeEntry.mood ? activePaper.accentBg : 'transparent',
                    borderColor: activeEntry.mood ? 'transparent' : activePaper.border,
                    color: activeEntry.mood ? activePaper.accent : activePaper.muted,
                  }}
                >
                  <Sparkles size={11} />
                  {activeEntry.mood || 'Mood'}
                </button>

                <AnimatePresence>
                  {showMoodPicker && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.96 }}
                      className="absolute left-0 top-9 p-2 rounded-2xl border shadow-lg flex flex-wrap gap-1.5 w-56 z-30"
                      style={{
                        background: 'var(--surface-2)',
                        borderColor: 'var(--border-default)',
                      }}
                    >
                      {JOURNAL_MOODS.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            updateEntry(userId, activeEntry.id, {
                              mood: activeEntry.mood === m ? '' : m,
                            });
                            setShowMoodPicker(false);
                          }}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors"
                          style={{
                            background:
                              activeEntry.mood === m ? 'var(--accent)' : 'var(--surface-1)',
                            color: activeEntry.mood === m ? '#fff' : 'var(--text-2)',
                          }}
                        >
                          {m}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* Right Quiet Controls */}
          {activeEntry && (
            <div className="flex items-center gap-1.5 pr-10 md:pr-0">
              <button
                type="button"
                onClick={() =>
                  updateEntry(userId, activeEntry.id, { pinned: !activeEntry.pinned })
                }
                title={activeEntry.pinned ? 'Unpin' : 'Pin entry'}
                className="p-2 rounded-xl transition-colors"
                style={{
                  background: activeEntry.pinned ? activePaper.accentBg : 'transparent',
                  color: activeEntry.pinned ? activePaper.accent : activePaper.muted,
                }}
              >
                <Pin size={15} />
              </button>

              {confirmDeleteId === activeEntry.id ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleDeleteActive()}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-red-600 text-white"
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="px-2 py-1 rounded-lg text-[11px] font-medium"
                    style={{ color: activePaper.muted }}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(activeEntry.id)}
                  title="Delete entry"
                  className="p-2 rounded-xl transition-colors hover:text-red-500"
                  style={{ color: activePaper.muted }}
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Pure Writing Sheet — Clean Blank Ivory / Old Parchment / Custom Canvas, Zero Lines */}
        {activeEntry ? (
          <div
            className="flex-1 w-full max-w-[680px] mx-auto px-5 sm:px-10 pt-6 pb-16 flex flex-col"
            style={{ fontFamily: activePaper.fontFamily }}
          >
            <div className="flex flex-wrap items-center gap-2 text-xs mb-3" style={{ color: activePaper.muted }}>
              <span>{formatFullTimestamp(activeEntry.created_at)}</span>
              <span>·</span>
              <span className="tabular-nums">
                {wordCount} {wordCount === 1 ? 'word' : 'words'}
              </span>
              {activeEntry.entry_date && (
                <>
                  <span>·</span>
                  <span style={{ color: activePaper.accent }} className="font-medium">
                    Daily Log
                  </span>
                </>
              )}
            </div>

            <input
              type="text"
              value={activeEntry.title}
              onChange={(e) => updateEntry(userId, activeEntry.id, { title: e.target.value })}
              placeholder={activeEntry.entry_date ? 'Give today a title...' : 'Untitled thought...'}
              className="w-full bg-transparent outline-none text-2xl sm:text-3xl font-bold tracking-tight mb-5 placeholder:opacity-45"
              style={{ color: activePaper.text }}
            />

            <textarea
              ref={textareaRef}
              value={activeEntry.content}
              onChange={(e) => updateEntry(userId, activeEntry.id, { content: e.target.value })}
              placeholder={
                activeEntry.entry_date
                  ? 'Clear your head. Write what clicked today, how you feel, or anything you do not want to forget...'
                  : 'Write freely...'
              }
              className="w-full bg-transparent outline-none resize-none text-[15.5px] sm:text-[16px] leading-[1.85] placeholder:opacity-40 flex-1 min-h-[320px]"
              style={{ color: activePaper.text }}
            />

            {/* Subtle Bottom Footer */}
            <div
              className="mt-8 pt-4 border-t flex flex-wrap items-center justify-between gap-3"
              style={{ borderColor: activePaper.border }}
            >
              <div className="inline-flex items-center gap-1.5 text-[11px]" style={{ color: activePaper.muted }}>
                {syncStatus === 'saving' ? (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                    Saving...
                  </>
                ) : syncStatus === 'synced' ? (
                  <>
                    <Cloud size={12} style={{ color: 'var(--color-success)' }} />
                    Synced silently
                  </>
                ) : (
                  <>
                    <HardDrive size={12} />
                    Saved on device
                  </>
                )}
              </div>

              {activeEntry.content.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleConvertToPlanner()}
                  disabled={convertingTasks}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-semibold transition-colors"
                  style={{
                    background: activePaper.pillBg,
                    borderColor: activePaper.border,
                    color: activePaper.text,
                  }}
                >
                  {convertingTasks ? <Check size={12} /> : <ListTodo size={12} style={{ color: activePaper.accent }} />}
                  {convertingTasks ? 'Adding...' : 'Turn lines into Planner tasks'}
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <Feather size={28} style={{ color: activePaper.muted }} className="mb-3" />
            <p className="text-sm font-semibold mb-3" style={{ color: activePaper.text }}>
              A calm space for your thoughts
            </p>
            <button onClick={handleOpenToday} className="btn-primary text-xs px-4 py-2">
              Open Today’s Page
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
