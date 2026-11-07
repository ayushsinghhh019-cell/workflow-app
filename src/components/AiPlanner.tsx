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
  Sparkles
} from 'lucide-react';
import { useTimerStore } from '@/store/useTimerStore';
import { supabase } from '@/lib/supabase';

interface Task {
  id: string;
  title: string;
  completed: boolean;
  due_date: string;
}

const STORAGE_KEY = 'workflow_planner_tasks';

const getLocalDateString = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

function loadAllTasksFromStorage(): Task[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveAllTasksToStorage(tasks: Task[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    // quota exceeded
  }
}

const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' } },
};

export default function AiPlanner() {
  const user = useTimerStore((state) => state.user);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [tasks, setTasks] = useState<Task[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState(false);

  const activeDateStr = getLocalDateString(selectedDate);

  const getDateStrip = () => {
    const dates = [];
    for (let i = -3; i <= 10; i++) {
      const d = new Date();
      d.setDate(new Date().getDate() + i);
      dates.push(d);
    }
    return dates;
  };

  const datesList = getDateStrip();

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setSyncError(false);

    const stored = loadAllTasksFromStorage().filter((t) => t.due_date === activeDateStr);
    setTasks(stored);

    if (user) {
      try {
        const { data, error } = await supabase
          .from('tasks')
          .select('*')
          .eq('user_id', user.id)
          .eq('due_date', activeDateStr)
          .order('created_at', { ascending: true });

        if (error) throw error;

        if (data && data.length > 0) {
          setTasks(data);
          const others = loadAllTasksFromStorage().filter((t) => t.due_date !== activeDateStr);
          saveAllTasksToStorage([...others, ...data]);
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

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;

    const newTask: Task = {
      id: `local_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      title: trimmed,
      completed: false,
      due_date: activeDateStr,
    };

    const updatedTasks = [...tasks, newTask];
    setTasks(updatedTasks);
    setNewTaskTitle('');

    const allStored = loadAllTasksFromStorage().filter((t) => t.due_date !== activeDateStr);
    saveAllTasksToStorage([...allStored, ...updatedTasks]);

    if (user) {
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

        setTasks((prev) => {
          const next = prev.map((t) => (t.id === newTask.id ? data : t));
          const others = loadAllTasksFromStorage().filter((t) => t.due_date !== activeDateStr);
          saveAllTasksToStorage([...others, ...next]);
          return next;
        });
        setSyncError(false);
      } catch {
        setSyncError(true);
      }
    }
  };

  const handleToggleTask = async (task: Task) => {
    const nextState = !task.completed;

    setTasks((prev) => {
      const next = prev.map((t) => (t.id === task.id ? { ...t, completed: nextState } : t));
      const others = loadAllTasksFromStorage().filter((t) => t.due_date !== activeDateStr);
      saveAllTasksToStorage([...others, ...next]);
      return next;
    });

    if (user) {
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
      const others = loadAllTasksFromStorage().filter((t) => t.due_date !== activeDateStr);
      saveAllTasksToStorage([...others, ...next]);
      return next;
    });

    if (user) {
      try {
        const { error } = await supabase.from('tasks').delete().eq('id', id);
        if (error) throw error;
        setSyncError(false);
      } catch {
        setSyncError(true);
      }
    }
  };

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.completed).length;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (completionRate / 100) * circumference;

  return (
    <motion.div
      variants={stagger}
      initial="hidden"
      animate="show"
      className="p-6 md:p-8 max-w-5xl mx-auto w-full space-y-6"
    >
      {/* ── HEADER ── */}
      <motion.div variants={fadeUp} className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold tracking-wider uppercase" style={{ color: 'var(--accent)' }}>
              Execution Roadmap
            </span>
            <div
              className="flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full font-medium"
              style={{
                background: syncError ? 'rgba(245,158,11,0.1)' : 'rgba(16,185,129,0.1)',
                color: syncError ? '#f59e0b' : '#10b981',
              }}
            >
              {syncError ? <CloudOff size={11} /> : <Cloud size={11} />}
              {syncError ? 'Local Mode' : 'Cloud Synced'}
            </div>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight" style={{ color: 'var(--text-1)' }}>
            Daily Planner
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-3)' }}>
            Break down goals into high-leverage micro-tasks for today.
          </p>
        </div>

        {/* Date Selector input */}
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
      </motion.div>

      {/* ── HORIZONTAL DATE STRIP ── */}
      <motion.div variants={fadeUp} className="flex items-center gap-2">
        <button
          onClick={() => {
            const newD = new Date(selectedDate);
            newD.setDate(selectedDate.getDate() - 1);
            setSelectedDate(newD);
          }}
          className="p-2 rounded-xl transition-all flex-shrink-0"
          style={{
            background: 'var(--surface-2)',
            border: '1px solid var(--border-default)',
            color: 'var(--text-2)',
          }}
        >
          <ChevronLeft size={18} />
        </button>

        <div className="flex-1 flex gap-2 overflow-x-auto py-1 custom-scrollbar">
          {datesList.map((date, i) => {
            const dateStr = getLocalDateString(date);
            const isSelected = dateStr === activeDateStr;
            const isToday = getLocalDateString(new Date()) === dateStr;

            return (
              <button
                key={i}
                onClick={() => setSelectedDate(date)}
                className="flex flex-col items-center justify-center w-14 h-16 rounded-xl flex-shrink-0 transition-all font-medium"
                style={{
                  background: isSelected ? 'var(--accent)' : 'var(--surface-2)',
                  color: isSelected ? '#ffffff' : 'var(--text-2)',
                  border: isSelected ? '1px solid var(--accent)' : '1px solid var(--border-default)',
                  boxShadow: isSelected ? '0 2px 8px var(--accent-glow)' : 'none',
                }}
              >
                <span className="text-[10px] uppercase font-bold tracking-wider opacity-75">
                  {date.toLocaleDateString('en-US', { weekday: 'short' })}
                </span>
                <span className="text-base font-bold mt-0.5">
                  {date.getDate()}
                </span>
                {isToday && !isSelected && (
                  <div className="w-1 h-1 rounded-full mt-0.5" style={{ background: 'var(--accent)' }} />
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
          className="p-2 rounded-xl transition-all flex-shrink-0"
          style={{
            background: 'var(--surface-2)',
            border: '1px solid var(--border-default)',
            color: 'var(--text-2)',
          }}
        >
          <ChevronRight size={18} />
        </button>
      </motion.div>

      {/* ── MAIN CONTENT (Tasks + Progress Ring) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Task list (2 cols) */}
        <div className="lg:col-span-2 space-y-4">
          {/* Add task bar */}
          <form onSubmit={handleAddTask}>
            <div
              className="card p-2 flex items-center gap-2 transition-all focus-within:ring-2"
              style={{
                borderColor: 'var(--border-strong)',
              }}
            >
              <input
                type="text"
                placeholder="What is your focus for today? (e.g. Physics Wave Optics, 20 MCQs...)"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                className="flex-1 bg-transparent border-none outline-none text-sm px-3 font-medium"
                style={{ color: 'var(--text-1)' }}
                autoComplete="off"
              />
              <button
                type="submit"
                disabled={!newTaskTitle.trim()}
                className="btn-primary"
                style={{ height: 36, padding: '0 14px', fontSize: 13 }}
              >
                <Plus size={16} />
                <span>Add Task</span>
              </button>
            </div>
          </form>

          {/* Tasks List */}
          <div className="space-y-2">
            {loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-14 rounded-xl animate-pulse" style={{ background: 'var(--surface-3)' }} />
                ))}
              </div>
            ) : tasks.length > 0 ? (
              <AnimatePresence mode="popLayout">
                {tasks.map((task) => (
                  <motion.div
                    key={task.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                    className="card p-3.5 flex items-center justify-between group transition-all"
                    style={{
                      background: task.completed ? 'var(--surface-3)' : 'var(--surface-2)',
                      borderColor: task.completed ? 'var(--border-subtle)' : 'var(--border-default)',
                    }}
                  >
                    <div
                      onClick={() => handleToggleTask(task)}
                      className="flex items-center gap-3 flex-1 cursor-pointer select-none"
                    >
                      {/* Checkbox button */}
                      <div
                        className="w-5 h-5 rounded-md flex items-center justify-center transition-all shrink-0"
                        style={{
                          background: task.completed ? 'var(--color-success)' : 'transparent',
                          border: task.completed ? 'none' : '1.5px solid var(--border-strong)',
                        }}
                      >
                        {task.completed && <Check size={13} className="text-white" strokeWidth={3} />}
                      </div>

                      {/* Title */}
                      <span
                        className="text-sm font-medium transition-all"
                        style={{
                          color: task.completed ? 'var(--text-3)' : 'var(--text-1)',
                          textDecoration: task.completed ? 'line-through' : 'none',
                        }}
                      >
                        {task.title}
                      </span>
                    </div>

                    {/* Delete action button */}
                    <button
                      onClick={() => handleDeleteTask(task.id)}
                      className="p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                      style={{ color: 'var(--text-3)' }}
                      title="Delete task"
                    >
                      <Trash2 size={15} />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
            ) : (
              <div className="card p-10 flex flex-col items-center justify-center text-center gap-2">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-1" style={{ background: 'var(--surface-3)' }}>
                  <ListTodo size={18} style={{ color: 'var(--text-3)' }} />
                </div>
                <p className="text-sm font-semibold" style={{ color: 'var(--text-2)' }}>No tasks for this date</p>
                <p className="text-xs" style={{ color: 'var(--text-3)' }}>
                  Add your primary goal above to maintain daily clarity.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Progress Card (1 col) */}
        <div className="card p-6 flex flex-col items-center text-center">
          <h3 className="text-xs font-semibold uppercase tracking-wider mb-6 w-full text-left" style={{ color: 'var(--text-3)' }}>
            Daily Completion
          </h3>

          {/* SVG Progress Circle */}
          <div className="relative w-32 h-32 flex items-center justify-center mb-4">
            <svg className="w-full h-full transform -rotate-90">
              <circle
                cx="64"
                cy="64"
                r={radius}
                style={{ stroke: 'var(--surface-4)' }}
                strokeWidth="7"
                fill="transparent"
              />
              <motion.circle
                cx="64"
                cy="64"
                r={radius}
                style={{ stroke: 'var(--accent)' }}
                strokeWidth="7"
                fill="transparent"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset }}
                transition={{ duration: 0.8, ease: 'easeInOut' }}
              />
            </svg>
            <div className="absolute flex flex-col items-center justify-center">
              <span className="text-2xl font-bold font-mono tracking-tight" style={{ color: 'var(--text-1)' }}>
                {completionRate}%
              </span>
              <span className="text-[10px] uppercase font-semibold tracking-wider mt-0.5" style={{ color: 'var(--text-3)' }}>
                Progress
              </span>
            </div>
          </div>

          <p className="text-xs font-medium" style={{ color: 'var(--text-2)' }}>
            {completedTasks} of {totalTasks} tasks completed
          </p>

          {/* Task count breakdown */}
          <div className="w-full mt-5 pt-4 border-t grid grid-cols-2 gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="p-2.5 rounded-xl text-center" style={{ background: 'var(--surface-3)' }}>
              <div className="text-lg font-bold font-mono" style={{ color: 'var(--text-1)' }}>
                {totalTasks - completedTasks}
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-3)' }}>
                Remaining
              </div>
            </div>
            <div className="p-2.5 rounded-xl text-center" style={{ background: 'rgba(16,185,129,0.08)' }}>
              <div className="text-lg font-bold font-mono" style={{ color: '#10b981' }}>
                {completedTasks}
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: '#10b981' }}>
                Completed
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
