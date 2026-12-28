'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Trash2,
  Plus,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  ListTodo,
  CloudOff,
  Cloud,
  Play,
  Sparkles,
} from 'lucide-react';
import { useTimerStore } from '@/store/useTimerStore';
import { getSubjectColor } from '@/components/VisualRing';
import { supabase } from '@/lib/supabase';
import type { PageId } from '@/components/Sidebar';

interface Task {
  id: string;
  title: string;
  completed: boolean;
  due_date: string;
}

interface TaskMeta {
  subject: string;
  minutes: number;
}

const SUBJECT_CHOICES = ['Physics', 'Mathematics', 'Chemistry', 'Biology', 'Deep Work'];
const STARTER_SUGGESTIONS: { title: string; subject: string; minutes: number }[] = [
  { title: 'Core concept revision + 15 solved examples', subject: 'Physics', minutes: 25 },
  { title: 'Timed MCQ sprint (25 questions)', subject: 'Mathematics', minutes: 45 },
  { title: 'Review due cards inside Mistake Vault', subject: 'Chemistry', minutes: 25 },
];

const getLocalDateString = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

function getPlannerKey(userId?: string | null) {
  return userId ? `workflow_planner_tasks_${userId}` : 'workflow_planner_tasks';
}

function getMetaKey(userId?: string | null) {
  return userId ? `workflow_planner_meta_${userId}` : 'workflow_planner_meta';
}

function loadAllTasksFromStorage(userId?: string | null): Task[] {
  try {
    const raw =
      localStorage.getItem(getPlannerKey(userId)) ??
      localStorage.getItem('workflow_planner_tasks');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveAllTasksToStorage(tasks: Task[], userId?: string | null) {
  try {
    localStorage.setItem(getPlannerKey(userId), JSON.stringify(tasks));
  } catch {}
}

function loadTaskMetaMap(userId?: string | null): Record<string, TaskMeta> {
  try {
    const raw = localStorage.getItem(getMetaKey(userId));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveTaskMetaMap(map: Record<string, TaskMeta>, userId?: string | null) {
  try {
    localStorage.setItem(getMetaKey(userId), JSON.stringify(map));
  } catch {}
}

export default function AiPlanner({
  setCurrentPage,
}: {
  setCurrentPage?: (page: PageId) => void;
}) {
  const { user, launchFocusTask, showNotification } = useTimerStore();
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [tasks, setTasks] = useState<Task[]>([]);
  const [taskMeta, setTaskMeta] = useState<Record<string, TaskMeta>>({});
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newSubject, setNewSubject] = useState('Physics');
  const [newMinutes, setNewMinutes] = useState<number>(25);
  const [loading, setLoading] = useState(true);
  const [addingTask, setAddingTask] = useState(false);
  const [syncError, setSyncError] = useState(false);

  const activeDateStr = getLocalDateString(selectedDate);

  const datesList = (() => {
    const dates: Date[] = [];
    for (let i = -2; i <= 9; i++) {
      const d = new Date();
      d.setDate(new Date().getDate() + i);
      dates.push(d);
    }
    return dates;
  })();

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setSyncError(false);

    const stored = loadAllTasksFromStorage(user?.id).filter((t) => t.due_date === activeDateStr);
    setTasks(stored);
    setTaskMeta(loadTaskMetaMap(user?.id));

    if (user && !user.id.startsWith('guest-')) {
      try {
        const { data, error } = await supabase
          .from('tasks')
          .select('*')
          .eq('user_id', user.id)
          .eq('due_date', activeDateStr)
          .order('created_at', { ascending: true });

        if (error) throw error;

        if (Array.isArray(data)) {
          const unsyncedLocal = stored.filter((t) => String(t.id).startsWith('local_'));
          const merged = [...data, ...unsyncedLocal];
          setTasks(merged);
          const others = loadAllTasksFromStorage(user.id).filter((t) => t.due_date !== activeDateStr);
          saveAllTasksToStorage([...others, ...merged], user.id);
        }
      } catch {
        setSyncError(true);
      }
    }

    setLoading(false);
  }, [activeDateStr, user]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const addTaskItem = async (title: string, subject = newSubject, minutes = newMinutes) => {
    const trimmed = title.trim();
    if (!trimmed) return;

    const newTask: Task = {
      id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: trimmed,
      completed: false,
      due_date: activeDateStr,
    };

    const nextMeta = { ...taskMeta, [newTask.id]: { subject, minutes } };
    setTaskMeta(nextMeta);
    saveTaskMetaMap(nextMeta, user?.id);

    const updatedTasks = [...tasks, newTask];
    setTasks(updatedTasks);

    const allStored = loadAllTasksFromStorage(user?.id).filter((t) => t.due_date !== activeDateStr);
    saveAllTasksToStorage([...allStored, ...updatedTasks], user?.id);

    if (user && !user.id.startsWith('guest-')) {
      try {
        const { data, error } = await supabase
          .from('tasks')
          .insert({
            user_id: user.id,
            title: newTask.title,
            completed: false,
            due_date: activeDateStr,
          })
          .select()
          .single();

        if (error) throw error;

        if (data) {
          const migratedMeta = { ...loadTaskMetaMap(user.id), [data.id]: { subject, minutes } };
          saveTaskMetaMap(migratedMeta, user.id);
          setTaskMeta(migratedMeta);

          setTasks((prev) => {
            const next = prev.map((t) => (t.id === newTask.id ? data : t));
            const others = loadAllTasksFromStorage(user.id).filter((t) => t.due_date !== activeDateStr);
            saveAllTasksToStorage([...others, ...next], user.id);
            return next;
          });
        }
        setSyncError(false);
      } catch {
        setSyncError(true);
      }
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim() || addingTask) return;
    const title = newTaskTitle;
    setNewTaskTitle('');
    setAddingTask(true);
    try {
      await addTaskItem(title, newSubject, newMinutes);
    } finally {
      setAddingTask(false);
    }
  };

  const handleToggleTask = async (task: Task) => {
    const nextState = !task.completed;

    setTasks((prev) => {
      const next = prev.map((t) => (t.id === task.id ? { ...t, completed: nextState } : t));
      const others = loadAllTasksFromStorage(user?.id).filter((t) => t.due_date !== activeDateStr);
      saveAllTasksToStorage([...others, ...next], user?.id);
      return next;
    });

    if (user && !user.id.startsWith('guest-') && !task.id.startsWith('local_')) {
      try {
        const { error } = await supabase
          .from('tasks')
          .update({ completed: nextState })
          .eq('id', task.id);
        if (error) throw error;
        setSyncError(false);
      } catch {
        setSyncError(true);
      }
    }
  };

  const handleDeleteTask = async (id: string) => {
    setTasks((prev) => {
      const next = prev.filter((t) => t.id !== id);
      const others = loadAllTasksFromStorage(user?.id).filter((t) => t.due_date !== activeDateStr);
      saveAllTasksToStorage([...others, ...next], user?.id);
      return next;
    });

    if (user && !user.id.startsWith('guest-') && !id.startsWith('local_')) {
      try {
        const { error } = await supabase.from('tasks').delete().eq('id', id);
        if (error) throw error;
        setSyncError(false);
      } catch {
        setSyncError(true);
      }
    }
  };

  const handleStartInTimer = (task: Task) => {
    const meta = taskMeta[task.id];
    launchFocusTask({
      title: task.title,
      subject: meta?.subject,
      minutes: meta?.minutes || 25,
    });
    showNotification('Loaded into Focus Studio', `Ready for ${meta?.minutes || 25}m on ${task.title}`, 'success');
    setCurrentPage?.('timer');
  };

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.completed).length;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (completionRate / 100) * circumference;

  return (
    <div className="page-shell space-y-6">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="section-eyebrow">Daily Planner</span>
            <span
              className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full font-semibold"
              style={{
                background: syncError ? 'rgba(217,119,6,0.10)' : 'rgba(5,150,105,0.10)',
                color: syncError ? 'var(--color-warning)' : 'var(--color-success)',
              }}
            >
              {syncError ? <CloudOff size={11} /> : <Cloud size={11} />}
              {syncError ? 'Saved Locally' : 'Synced'}
            </span>
          </div>
          <h1 className="page-title mt-1">Study Plan &amp; Focus Queue</h1>
          <p className="page-subtitle">Add tasks and send any block directly into your Focus Timer.</p>
        </div>

        <div
          className="flex items-center gap-2 px-3 py-2 rounded-xl border self-start md:self-auto"
          style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
        >
          <CalendarIcon size={14} style={{ color: 'var(--accent)' }} />
          <input
            type="date"
            value={activeDateStr}
            onChange={(e) => {
              if (e.target.value) {
                const [y, m, d] = e.target.value.split('-').map(Number);
                setSelectedDate(new Date(y, m - 1, d));
              }
            }}
            className="bg-transparent border-none outline-none text-xs font-semibold cursor-pointer"
            style={{ color: 'var(--text-1)' }}
          />
        </div>
      </header>

      {/* Date Strip */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => {
            const newD = new Date(selectedDate);
            newD.setDate(selectedDate.getDate() - 1);
            setSelectedDate(newD);
          }}
          className="p-2 rounded-xl border shrink-0"
          style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)', color: 'var(--text-2)' }}
          aria-label="Previous day"
        >
          <ChevronLeft size={18} />
        </button>

        <div className="flex-1 flex gap-2 overflow-x-auto py-1 no-scrollbar">
          {datesList.map((date, i) => {
            const dateStr = getLocalDateString(date);
            const isSelected = dateStr === activeDateStr;
            const isToday = getLocalDateString(new Date()) === dateStr;

            return (
              <button
                key={i}
                onClick={() => setSelectedDate(date)}
                className="flex flex-col items-center justify-center w-14 h-16 rounded-xl shrink-0 transition-all border"
                style={{
                  background: isSelected ? 'var(--accent-grad)' : 'var(--surface-2)',
                  color: isSelected ? '#ffffff' : 'var(--text-2)',
                  borderColor: isSelected ? 'transparent' : 'var(--border-default)',
                  boxShadow: isSelected ? '0 4px 14px var(--accent-glow)' : 'var(--shadow-sm)',
                }}
              >
                <span className="text-[10px] uppercase font-bold tracking-wider opacity-80">
                  {date.toLocaleDateString('en-US', { weekday: 'short' })}
                </span>
                <span className="text-base font-bold mt-0.5 tabular-nums">{date.getDate()}</span>
                {isToday && !isSelected && (
                  <div className="w-1.5 h-1.5 rounded-full mt-0.5" style={{ background: 'var(--accent)' }} />
                )}
              </button>
            );
          })}
        </div>

        <button
          onClick={() => {
            const newD = new Date(selectedDate);
            newD.setDate(selectedDate.getDate() + 1);
            setSelectedDate(newD);
          }}
          className="p-2 rounded-xl border shrink-0"
          style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)', color: 'var(--text-2)' }}
          aria-label="Next day"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left: Add + Task List */}
        <div className="lg:col-span-2 space-y-4">
          <form onSubmit={handleAddTask} className="card p-3 space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                placeholder="Add a concrete study goal (e.g. Solve 25 Electrostatics PYQs)..."
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                className="flex-1 input-premium text-base sm:text-sm"
                style={{ height: 42 }}
                autoComplete="off"
              />
              <button
                type="submit"
                disabled={!newTaskTitle.trim()}
                className="btn-primary h-[42px] px-4 shrink-0 text-xs"
              >
                <Plus size={15} /> Add Task
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {SUBJECT_CHOICES.map((sub) => {
                  const active = newSubject === sub;
                  return (
                    <button
                      type="button"
                      key={sub}
                      onClick={() => setNewSubject(sub)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors"
                      style={{
                        background: active ? 'var(--accent-subtle)' : 'transparent',
                        borderColor: active ? 'var(--accent)' : 'var(--border-default)',
                        color: active ? 'var(--accent)' : 'var(--text-2)',
                      }}
                    >
                      {sub}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1">
                {[25, 45, 60].map((m) => (
                  <button
                    type="button"
                    key={m}
                    onClick={() => setNewMinutes(m)}
                    className="px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors"
                    style={{
                      background: newMinutes === m ? 'var(--accent)' : 'var(--surface-3)',
                      borderColor: newMinutes === m ? 'var(--accent)' : 'var(--border-default)',
                      color: newMinutes === m ? '#fff' : 'var(--text-2)',
                    }}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>
          </form>

          {/* Task Queue */}
          <div className="space-y-2.5">
            {loading ? (
              <div className="space-y-2">
                {[1, 2].map((i) => (
                  <div key={i} className="h-14 rounded-2xl skeleton" />
                ))}
              </div>
            ) : tasks.length > 0 ? (
              <AnimatePresence mode="popLayout">
                {tasks.map((task) => {
                  const meta = taskMeta[task.id];
                  return (
                    <motion.div
                      key={task.id}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      className="card p-3.5 sm:p-4 flex items-center justify-between gap-3"
                      style={{
                        background: task.completed ? 'var(--surface-3)' : 'var(--surface-2)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleTask(task)}
                        className="flex items-center gap-3 flex-1 min-w-0 text-left"
                      >
                        <div
                          className="w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors"
                          style={{
                            background: task.completed ? 'var(--color-success)' : 'transparent',
                            border: task.completed ? 'none' : '1.5px solid var(--border-strong)',
                          }}
                        >
                          {task.completed && <Check size={13} className="text-white" strokeWidth={3} />}
                        </div>
                        <div className="min-w-0">
                          <div
                            className="text-sm font-semibold truncate"
                            style={{
                              color: task.completed ? 'var(--text-3)' : 'var(--text-1)',
                              textDecoration: task.completed ? 'line-through' : 'none',
                            }}
                          >
                            {task.title}
                          </div>
                          {meta && (
                            <div className="text-[11px] mt-1 flex items-center gap-2" style={{ color: 'var(--text-3)' }}>
                              <span className="inline-flex items-center gap-1 font-medium" style={{ color: 'var(--text-2)' }}>
                                <span className="w-1.5 h-1.5 rounded-full" style={{ background: getSubjectColor(meta.subject) }} />
                                {meta.subject}
                              </span>
                              <span className="font-mono-stat px-1.5 py-0.5 rounded bg-[var(--surface-3)]">{meta.minutes}m</span>
                            </div>
                          )}
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!task.completed && (
                          <button
                            type="button"
                            onClick={() => handleStartInTimer(task)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                            style={{
                              background: 'var(--accent-subtle)',
                              color: 'var(--accent)',
                            }}
                            title="Launch in Focus Studio"
                          >
                            <Play size={12} fill="currentColor" /> Focus
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteTask(task.id)}
                          className="p-1.5 rounded-lg transition-colors"
                          style={{ color: 'var(--text-3)' }}
                          aria-label="Delete task"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            ) : (
              /* Helpful Starter Structure so the planner is never dead or empty */
              <div className="card p-5 space-y-4">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
                  >
                    <Sparkles size={16} />
                  </div>
                  <div>
                    <p className="text-sm font-bold" style={{ color: 'var(--text-1)' }}>
                      Quick Starter Blocks for {selectedDate.toLocaleDateString('en-US', { weekday: 'long' })}
                    </p>
                    <p className="text-xs" style={{ color: 'var(--text-2)' }}>
                      Tap a template to populate today’s plan, or type your own above.
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  {STARTER_SUGGESTIONS.map((s) => (
                    <button
                      type="button"
                      key={s.title}
                      onClick={() => addTaskItem(s.title, s.subject, s.minutes)}
                      className="w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors hover:border-[var(--accent)]"
                      style={{ background: 'var(--surface-3)', borderColor: 'var(--border-default)' }}
                    >
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-semibold truncate" style={{ color: 'var(--text-1)' }}>
                          {s.title}
                        </div>
                        <div className="text-[11px]" style={{ color: 'var(--text-3)' }}>
                          {s.subject} · {s.minutes}m focus block
                        </div>
                      </div>
                      <span
                        className="text-xs font-bold px-2.5 py-1 rounded-lg shrink-0 inline-flex items-center gap-1"
                        style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
                      >
                        <Plus size={12} /> Add
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Calm Progress Card */}
        <div className="card p-6 flex flex-col items-center text-center space-y-4">
          <div className="w-full flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
              Daily Completion
            </h3>
            <ListTodo size={15} style={{ color: 'var(--accent)' }} />
          </div>

          <div className="relative w-28 h-28 flex items-center justify-center">
            <svg className="w-full h-full transform -rotate-90">
              <circle
                cx="56"
                cy="56"
                r={radius}
                style={{ stroke: 'var(--surface-4)' }}
                strokeWidth="7"
                fill="transparent"
              />
              <motion.circle
                cx="56"
                cy="56"
                r={radius}
                style={{ stroke: 'var(--accent)' }}
                strokeWidth="7"
                strokeLinecap="round"
                fill="transparent"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset }}
                transition={{ duration: 0.7, ease: 'easeOut' }}
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className="text-xl font-bold tabular-nums" style={{ color: 'var(--text-1)' }}>
                {completionRate}%
              </span>
            </div>
          </div>

          <p className="text-xs font-medium" style={{ color: 'var(--text-2)' }}>
            {completedTasks} of {totalTasks} planned task{totalTasks === 1 ? '' : 's'} done
          </p>

          <div className="w-full pt-3 border-t grid grid-cols-2 gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="p-2.5 rounded-xl" style={{ background: 'var(--surface-3)' }}>
              <div className="text-base font-bold tabular-nums" style={{ color: 'var(--text-1)' }}>
                {totalTasks - completedTasks}
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
                Remaining
              </div>
            </div>
            <div className="p-2.5 rounded-xl" style={{ background: 'rgba(5,150,105,0.08)' }}>
              <div className="text-base font-bold tabular-nums" style={{ color: 'var(--color-success)' }}>
                {completedTasks}
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-success)' }}>
                Completed
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
