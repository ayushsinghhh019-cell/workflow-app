'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  CheckCircle2, 
  Circle, 
  Trash2, 
  Plus, 
  Calendar as CalendarIcon, 
  Sparkles, 
  Check,
  ChevronLeft,
  ChevronRight,
  ListTodo
} from 'lucide-react';
import { useTimerStore } from '@/store/useTimerStore';
import { supabase } from '@/lib/supabase';

interface Task {
  id: string;
  title: string;
  completed: boolean;
  due_date: string;
}

const getLocalDateString = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function AiPlanner() {
  const user = useTimerStore((state) => state.user);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [tasks, setTasks] = useState<Task[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [loading, setLoading] = useState(true);

  const activeDateStr = getLocalDateString(selectedDate);

  // Generate 14 days around the selected date for the slider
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

  // Fetch tasks for the selected date
  const fetchTasks = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', user.id)
        .eq('due_date', activeDateStr)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setTasks(data || []);
    } catch (err) {
      console.error('Failed to fetch tasks:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, [activeDateStr, user]);

  // Add Task
  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim() || !user) return;

    const optimisticId = Date.now().toString();
    const newTask: Task = {
      id: optimisticId,
      title: newTaskTitle.trim(),
      completed: false,
      due_date: activeDateStr
    };

    // Optimistic Update
    setTasks(prev => [...prev, newTask]);
    setNewTaskTitle('');

    try {
      const { data, error } = await supabase
        .from('tasks')
        .insert({
          user_id: user.id,
          title: newTask.title,
          completed: false,
          due_date: activeDateStr
        })
        .select()
        .single();

      if (error) throw error;

      // Update with database ID
      setTasks(prev => prev.map(t => t.id === optimisticId ? data : t));
    } catch (err) {
      console.error('Failed to add task:', err);
      // Revert optimistic update
      setTasks(prev => prev.filter(t => t.id !== optimisticId));
    }
  };

  // Toggle Task Completion
  const handleToggleTask = async (task: Task) => {
    const nextCompletedState = !task.completed;
    
    // Optimistic Update
    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, completed: nextCompletedState } : t));

    try {
      const { error } = await supabase
        .from('tasks')
        .update({ completed: nextCompletedState })
        .eq('id', task.id);

      if (error) throw error;
    } catch (err) {
      console.error('Failed to toggle task:', err);
      // Revert optimistic update
      setTasks(prev => prev.map(t => t.id === task.id ? { ...t, completed: !nextCompletedState } : t));
    }
  };

  // Delete Task
  const handleDeleteTask = async (id: string) => {
    const taskToDelete = tasks.find(t => t.id === id);
    
    // Optimistic Update
    setTasks(prev => prev.filter(t => t.id !== id));

    try {
      const { error } = await supabase
        .from('tasks')
        .delete()
        .eq('id', id);

      if (error) throw error;
    } catch (err) {
      console.error('Failed to delete task:', err);
      // Revert optimistic update
      if (taskToDelete) {
        setTasks(prev => [...prev, taskToDelete]);
      }
    }
  };

  // Progress calculations
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(t => t.completed).length;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  // SVG circular progress settings
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (completionRate / 100) * circumference;

  return (
    <div className="p-8 max-w-5xl mx-auto w-full min-h-screen flex flex-col gap-8">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2 flex items-center gap-3">
            <ListTodo className="text-purple-400" /> Daily Planner
          </h1>
          <p className="text-white/60">Organize and complete your goals for the day.</p>
        </div>
        
        {/* Date Selector Quick Input */}
        <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-white/80">
          <CalendarIcon size={16} className="text-purple-400" />
          <input 
            type="date" 
            value={activeDateStr}
            onChange={(e) => {
              if (e.target.value) {
                const newD = new Date(e.target.value);
                setSelectedDate(newD);
              }
            }}
            className="bg-transparent border-none outline-none text-sm text-white font-medium cursor-pointer"
          />
        </div>
      </div>

      {/* Horizontal Date Strip */}
      <div className="flex items-center gap-3">
        <button 
          onClick={() => {
            const newD = new Date(selectedDate);
            newD.setDate(selectedDate.getDate() - 1);
            setSelectedDate(newD);
          }}
          className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-white/70 hover:text-white transition-all flex-shrink-0"
        >
          <ChevronLeft size={20} />
        </button>

        <div className="flex-1 flex gap-2 overflow-x-auto py-2 custom-scrollbar scroll-smooth">
          {datesList.map((date, i) => {
            const dateStr = getLocalDateString(date);
            const isSelected = dateStr === activeDateStr;
            const isToday = getLocalDateString(new Date()) === dateStr;

            return (
              <button
                key={i}
                onClick={() => setSelectedDate(date)}
                className={`flex flex-col items-center justify-center w-14 h-20 rounded-2xl flex-shrink-0 border transition-all ${
                  isSelected 
                    ? 'bg-gradient-to-b from-purple-500/35 to-cyan-500/25 border-purple-400 text-white shadow-glow-sm scale-105' 
                    : 'bg-white/5 border-white/5 text-white/50 hover:bg-white/10 hover:text-white/90'
                }`}
              >
                <span className="text-[10px] uppercase font-bold tracking-wider mb-1">
                  {date.toLocaleDateString('en-US', { weekday: 'short' })}
                </span>
                <span className="text-lg font-bold">
                  {date.getDate()}
                </span>
                {isToday && !isSelected && (
                  <div className="w-1.5 h-1.5 rounded-full bg-purple-500 mt-1"></div>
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
          className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-white/70 hover:text-white transition-all flex-shrink-0"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        
        {/* Planner / Tasks Column */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Add Task Form */}
          <form onSubmit={handleAddTask} className="relative group">
            <div className="absolute inset-0 bg-gradient-to-r from-purple-500/20 to-cyan-500/20 rounded-2xl blur-xl opacity-30 group-focus-within:opacity-100 transition-opacity"></div>
            <div className="glass-card p-3 rounded-2xl flex items-center gap-3 bg-dark-900/60 border border-white/10">
              <input 
                type="text" 
                placeholder="What is your focus for today? (e.g., Learn Integration, Do Chemistry Homework...)"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                className="flex-1 bg-transparent border-none outline-none text-white placeholder-white/30 text-sm px-2"
              />
              <button 
                type="submit"
                disabled={!newTaskTitle.trim()}
                className="flex items-center justify-center p-3 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-500 text-white hover:scale-105 transition-all disabled:opacity-50 disabled:scale-100"
              >
                <Plus size={18} />
              </button>
            </div>
          </form>

          {/* Tasks List */}
          <div className="space-y-3">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3 text-white/40">
                <div className="w-8 h-8 rounded-full border-2 border-purple-500/20 border-t-purple-500 animate-spin"></div>
                <span className="text-sm">Loading your planner...</span>
              </div>
            ) : (
              <AnimatePresence mode="popLayout">
                {tasks.map((task) => (
                  <motion.div
                    key={task.id}
                    layout
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                    className={`glass-card p-4 flex items-center justify-between border group transition-all hover:bg-white/10 ${
                      task.completed 
                        ? 'border-emerald-500/20 bg-emerald-500/5' 
                        : 'border-white/5 bg-white/5'
                    }`}
                  >
                    <div 
                      onClick={() => handleToggleTask(task)}
                      className="flex items-center gap-4 flex-1 cursor-pointer"
                    >
                      {/* Animated Checkbox */}
                      <div className="relative flex items-center justify-center">
                        <div className={`w-6 h-6 rounded-full border-2 transition-all flex items-center justify-center ${
                          task.completed 
                            ? 'bg-emerald-500 border-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.4)]' 
                            : 'border-white/30 group-hover:border-purple-400'
                        }`}>
                          {task.completed && (
                            <motion.div
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              transition={{ type: 'spring', stiffness: 500, damping: 20 }}
                            >
                              <Check size={14} className="text-dark-950 font-bold" />
                            </motion.div>
                          )}
                        </div>
                      </div>

                      {/* Title */}
                      <span className={`text-sm md:text-base transition-all select-none ${
                        task.completed 
                          ? 'line-through text-white/30 decoration-white/20' 
                          : 'text-white/80'
                      }`}>
                        {task.title}
                      </span>
                    </div>

                    {/* Delete Action */}
                    <button
                      onClick={() => handleDeleteTask(task.id)}
                      className="p-2 rounded-lg text-white/30 hover:text-red-400 hover:bg-red-500/10 opacity-0 group-hover:opacity-100 transition-all"
                    >
                      <Trash2 size={16} />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
            )}

            {/* Empty State */}
            {!loading && totalTasks === 0 && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex flex-col items-center justify-center text-center py-16 px-4 glass-card bg-white/5 border-dashed border-white/10"
              >
                <div className="w-16 h-16 rounded-full bg-purple-500/10 flex items-center justify-center mb-4 text-purple-400">
                  <Sparkles size={32} />
                </div>
                <h3 className="text-lg font-bold text-white mb-1">Your planner is clear</h3>
                <p className="text-sm text-white/40 max-w-sm">
                  Add some goals for this date to keep track of your academic tasks and sync them with Supabase!
                </p>
              </motion.div>
            )}
          </div>
        </div>

        {/* Stats Column */}
        <div className="space-y-6">
          <div className="glass-card p-6 bg-gradient-to-br from-purple-900/20 to-dark-900 flex flex-col items-center text-center relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/10 rounded-full blur-3xl"></div>
            
            <h3 className="font-semibold text-white/90 mb-6 text-left w-full">Completion Rate</h3>
            
            {/* SVG Progress Circle */}
            <div className="relative w-36 h-36 flex items-center justify-center mb-6">
              <svg className="w-full h-full transform -rotate-90">
                {/* Background Ring */}
                <circle
                  cx="72"
                  cy="72"
                  r={radius}
                  className="stroke-white/5"
                  strokeWidth="8"
                  fill="transparent"
                />
                {/* Active Ring */}
                <motion.circle
                  cx="72"
                  cy="72"
                  r={radius}
                  className="stroke-purple-500"
                  strokeWidth="8"
                  fill="transparent"
                  strokeDasharray={circumference}
                  initial={{ strokeDashoffset: circumference }}
                  animate={{ strokeDashoffset }}
                  transition={{ duration: 0.8, ease: 'easeInOut' }}
                  style={{
                    filter: 'drop-shadow(0 0 8px rgba(168,85,247,0.4))'
                  }}
                />
              </svg>
              <div className="absolute flex flex-col items-center justify-center">
                <span className="text-3xl font-extrabold text-white">{completionRate}%</span>
                <span className="text-[10px] text-white/40 uppercase tracking-widest mt-1">Done</span>
              </div>
            </div>

            <p className="text-sm text-white/50">
              {completedTasks} of {totalTasks} tasks completed today
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
