'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAttendanceStore } from '@/store/useAttendanceStore';
import { useTimerStore } from '@/store/useTimerStore';
import { CalendarCheck, Plus, Check, X, Target, Trash2, ShieldAlert, ShieldCheck, Calculator } from 'lucide-react';

export default function AttendanceTracker() {
  const { user } = useTimerStore();
  const { subjects, loading, fetchSubjects, addSubject, updateAttendance, deleteSubject } = useAttendanceStore();
  
  const [isAdding, setIsAdding] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [newSubTarget, setNewSubTarget] = useState(75);

  // Quick Calculator State
  const [calcTotal, setCalcTotal] = useState<number | ''>('');
  const [calcAttended, setCalcAttended] = useState<number | ''>('');
  const [calcTarget, setCalcTarget] = useState<number>(75);

  useEffect(() => {
    if (user) {
      fetchSubjects(user.id);
    }
  }, [user, fetchSubjects]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubName.trim() || !user) return;
    await addSubject(user.id, newSubName.trim(), newSubTarget);
    setNewSubName('');
    setIsAdding(false);
  };

  const getBunkLogic = (attended: number, total: number, target: number, isDaily = false) => {
    const unit = isDaily ? 'day' : 'class';
    const units = isDaily ? 'days' : 'classes';

    if (total === 0) return { text: "No data yet", color: "text-white/50", safe: true };
    const current = (attended / total) * 100;
    const targetDecimal = target / 100;

    if (current >= target) {
      const bunks = Math.floor((attended - (targetDecimal * total)) / targetDecimal);
      if (bunks <= 0) return { text: `On track (Can't miss next ${unit})`, color: "text-amber-400", safe: true };
      return { text: `Safe to take ${bunks} ${bunks > 1 ? units : unit} off`, color: "text-emerald-400", safe: true };
    } else {
      const needed = Math.ceil(((targetDecimal * total) - attended) / (1 - targetDecimal));
      return { text: `Attend next ${needed} ${needed > 1 ? units : unit} continuously`, color: "text-red-400", safe: false };
    }
  };

  // Filter out the old CBSE tracker if it exists so it doesn't clutter
  const displaySubjects = subjects.filter(s => s.subject_name !== 'School Attendance (CBSE)');

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto w-full pb-24 md:pb-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-glow-sm">
            <CalendarCheck size={24} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-white to-white/70">
              The Bunk Meter
            </h1>
            <p className="text-white/50 text-sm md:text-base">Calculate and track your attendance.</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-10">
        
        {/* SECTION 1: INSTANT CALCULATOR */}
        <section>
          <div className="glass-card p-6 md:p-8 border-emerald-500/30 relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-teal-500/10"></div>
            
            <div className="relative z-10 flex flex-col md:flex-row gap-8">
              <div className="flex-1">
                <h2 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                  <Calculator className="text-emerald-400" /> Quick School Calculator
                </h2>
                <p className="text-white/60 mb-6 text-sm">
                  Enter your current school attendance data to instantly see how many days you need to attend or can safely miss.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                  <div>
                    <label className="text-xs text-white/50 uppercase tracking-wider mb-2 block">Total Working Days</label>
                    <input 
                      type="number" 
                      value={calcTotal}
                      onChange={(e) => setCalcTotal(e.target.value ? Number(e.target.value) : '')}
                      placeholder="e.g. 120"
                      className="w-full bg-dark-900 border border-white/10 rounded-xl p-3 text-white focus:border-emerald-500 outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-white/50 uppercase tracking-wider mb-2 block">Days Present</label>
                    <input 
                      type="number" 
                      value={calcAttended}
                      onChange={(e) => setCalcAttended(e.target.value ? Number(e.target.value) : '')}
                      placeholder="e.g. 90"
                      className="w-full bg-dark-900 border border-white/10 rounded-xl p-3 text-white focus:border-emerald-500 outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-white/50 uppercase tracking-wider mb-2 block">Target %</label>
                    <input 
                      type="number" 
                      value={calcTarget}
                      onChange={(e) => setCalcTarget(Number(e.target.value))}
                      className="w-full bg-dark-900 border border-white/10 rounded-xl p-3 text-white focus:border-emerald-500 outline-none transition-colors"
                    />
                  </div>
                </div>
              </div>

              {/* Calculator Output */}
              <div className="w-full md:w-72 shrink-0 bg-dark-950/50 p-6 rounded-2xl border border-white/5 flex flex-col justify-center">
                {typeof calcTotal === 'number' && typeof calcAttended === 'number' && calcTotal > 0 ? (
                  <>
                    <div className="text-center mb-4">
                      <div className="text-sm text-white/50 uppercase tracking-wider mb-1">Current Percentage</div>
                      <div className={`text-4xl font-black ${(calcAttended / calcTotal) * 100 >= calcTarget ? 'text-emerald-400' : 'text-red-400'}`}>
                        {Math.round((calcAttended / calcTotal) * 100)}%
                      </div>
                    </div>
                    {(() => {
                      const status = getBunkLogic(calcAttended, calcTotal, calcTarget, true);
                      return (
                        <div className={`p-3 rounded-xl flex items-start gap-2 bg-white/5 ${status.color}`}>
                          <div className="mt-0.5 shrink-0">
                            {status.safe ? <ShieldCheck size={16} /> : <ShieldAlert size={16} />}
                          </div>
                          <div className="text-sm font-semibold leading-tight">{status.text}</div>
                        </div>
                      );
                    })()}
                  </>
                ) : (
                  <div className="text-center text-white/30 text-sm">
                    Enter your total days and days present to see your status.
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 1.5: SMART SESSION PLANNER — THE FUN ONE */}
        <SmartSessionPlanner />

        {/* SECTION 2: SAVED SUBJECT TRACKER (ORIGINAL) */}
        <section>
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-bold text-white mb-1">Track Specific Subjects</h2>
              <p className="text-white/50 text-sm">Save and track attendance for individual classes.</p>
            </div>
            <button 
              onClick={() => setIsAdding(true)}
              className="bg-white/10 hover:bg-white/20 text-white border border-white/10 px-4 py-2 rounded-xl flex items-center gap-2 font-medium transition-all"
            >
              <Plus size={18} /> <span className="hidden md:inline">Add Subject</span>
            </button>
          </div>

          <AnimatePresence>
            {isAdding && (
              <motion.div 
                initial={{ opacity: 0, y: -20, height: 0 }}
                animate={{ opacity: 1, y: 0, height: 'auto' }}
                exit={{ opacity: 0, y: -20, height: 0 }}
                className="glass-card p-6 mb-6 border-white/10 overflow-hidden"
              >
                <form onSubmit={handleAddSubmit} className="flex flex-col md:flex-row gap-4 items-end">
                  <div className="w-full md:w-auto flex-1">
                    <label className="text-xs text-white/50 uppercase tracking-wider mb-2 block">Subject Name</label>
                    <input 
                      type="text" 
                      value={newSubName}
                      onChange={(e) => setNewSubName(e.target.value)}
                      placeholder="e.g. Applied Physics"
                      className="w-full bg-dark-900 border border-white/10 rounded-xl p-3 text-white focus:border-white/30 outline-none"
                      autoFocus
                    />
                  </div>
                  <div className="w-full md:w-32">
                    <label className="text-xs text-white/50 uppercase tracking-wider mb-2 block">Target %</label>
                    <input 
                      type="number" 
                      value={newSubTarget}
                      onChange={(e) => setNewSubTarget(Number(e.target.value))}
                      min="1" max="100"
                      className="w-full bg-dark-900 border border-white/10 rounded-xl p-3 text-white focus:border-white/30 outline-none"
                    />
                  </div>
                  <div className="flex gap-2 w-full md:w-auto">
                    <button type="submit" className="flex-1 bg-white hover:bg-gray-200 text-dark-950 font-bold py-3 px-6 rounded-xl transition-colors">
                      Add
                    </button>
                    <button type="button" onClick={() => setIsAdding(false)} className="bg-white/5 hover:bg-white/10 text-white font-bold py-3 px-4 rounded-xl transition-colors">
                      <X size={20} />
                    </button>
                  </div>
                </form>
              </motion.div>
            )}
          </AnimatePresence>

          {loading && displaySubjects.length === 0 ? (
            <div className="flex justify-center p-12">
              <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : displaySubjects.length === 0 ? (
            <div className="text-center p-12 glass-card border-white/5 border-dashed">
              <CalendarCheck size={48} className="mx-auto text-white/20 mb-4" />
              <h3 className="text-xl font-bold text-white/50 mb-2">No subjects tracked</h3>
              <p className="text-white/40">Add your classes here if you want to keep a saved record.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {displaySubjects.map(sub => {
                const currentPercent = sub.classes_conducted === 0 ? 0 : Math.round((sub.classes_attended / sub.classes_conducted) * 100);
                const status = getBunkLogic(sub.classes_attended, sub.classes_conducted, sub.target_percentage);
                const isDanger = currentPercent < sub.target_percentage && sub.classes_conducted > 0;

                return (
                  <motion.div 
                    key={sub.id}
                    layoutId={sub.id}
                    className={`glass-card p-5 relative overflow-hidden flex flex-col ${isDanger ? 'border-red-500/30 bg-red-950/10' : 'border-white/10'}`}
                  >
                    <div className={`absolute -right-10 -top-10 w-32 h-32 rounded-full blur-3xl opacity-20 pointer-events-none ${isDanger ? 'bg-red-500' : 'bg-emerald-500'}`}></div>

                    <div className="flex justify-between items-start mb-4 relative z-10">
                      <h3 className="text-lg font-bold text-white truncate pr-4">{sub.subject_name}</h3>
                      <button 
                        onClick={() => { if (confirm('Delete this subject?')) deleteSubject(sub.id); }}
                        className="text-white/20 hover:text-red-400 transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    <div className="flex items-end justify-between mb-4 relative z-10">
                      <div>
                        <div className="text-[32px] font-black leading-none flex items-baseline gap-1">
                          <span className={isDanger ? 'text-red-400' : 'text-emerald-400'}>{currentPercent}%</span>
                        </div>
                        <div className="text-xs text-white/50 mt-1 font-medium flex items-center gap-1">
                          <Target size={12} /> Target: {sub.target_percentage}%
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-bold text-white/80">{sub.classes_attended} / {sub.classes_conducted}</div>
                        <div className="text-[10px] text-white/40 uppercase tracking-wider">Attended</div>
                      </div>
                    </div>

                    <div className="h-2 w-full bg-dark-900 rounded-full overflow-hidden mb-4 relative z-10">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${currentPercent}%` }}
                        className={`h-full ${isDanger ? 'bg-red-500' : 'bg-emerald-500'}`}
                      />
                      <div className="absolute top-0 bottom-0 w-0.5 bg-white/50 z-20" style={{ left: `${sub.target_percentage}%` }}></div>
                    </div>

                    <div className={`p-3 rounded-xl flex items-start gap-3 mb-4 bg-dark-900/50 ${status.color}`}>
                      <div className="mt-0.5 shrink-0">
                        {status.safe ? <ShieldCheck size={16} /> : <ShieldAlert size={16} />}
                      </div>
                      <div className="text-sm font-semibold leading-tight">{status.text}</div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mt-auto relative z-10">
                      <button 
                        onClick={() => updateAttendance(sub.id, 1, 1)}
                        className="py-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 flex items-center justify-center gap-2 font-bold transition-all"
                      >
                        <Check size={18} /> Attended
                      </button>
                      <button 
                        onClick={() => updateAttendance(sub.id, 0, 1)}
                        className="py-2.5 rounded-xl border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-400 flex items-center justify-center gap-2 font-bold transition-all"
                      >
                        <X size={18} /> Bunked
                      </button>
                    </div>

                    <div className="mt-3 text-center">
                       <button 
                         onClick={() => updateAttendance(sub.id, -1, -1)}
                         disabled={sub.classes_conducted === 0 || sub.classes_attended === 0}
                         className="text-[10px] text-white/30 hover:text-white/70 uppercase tracking-widest disabled:opacity-0 transition-all"
                       >
                         Undo Last
                       </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </section>

      </div>
    </div>
  );
}

// ─── SMART SESSION PLANNER ──────────────────────────────────────────────────────

// 2026-27 Indian Academic Calendar: Gazetted & Common School Holidays
// Source: Govt of India Gazetted Holiday List + Common CBSE school patterns
const INDIA_HOLIDAYS_2026_27: { date: string; name: string }[] = [
  // October 2026
  { date: '2026-10-02', name: 'Gandhi Jayanti' },
  { date: '2026-10-12', name: 'Dussehra' },
  { date: '2026-10-20', name: 'Milad-un-Nabi' },
  { date: '2026-10-31', name: 'Diwali (Lakshmi Puja)' },
  // November 2026
  { date: '2026-11-01', name: 'Diwali (Govardhan Puja)' },
  { date: '2026-11-02', name: 'Bhai Dooj' },
  { date: '2026-11-15', name: "Children's Day / Guru Nanak Jayanti" },
  // December 2026
  { date: '2026-12-25', name: 'Christmas' },
  // Winter Break (typical CBSE pattern)
  { date: '2026-12-26', name: 'Winter Break' },
  { date: '2026-12-27', name: 'Winter Break' },
  { date: '2026-12-29', name: 'Winter Break' },
  { date: '2026-12-30', name: 'Winter Break' },
  { date: '2026-12-31', name: 'Winter Break' },
  // January 2027
  { date: '2027-01-01', name: "New Year's Day" },
  { date: '2027-01-02', name: 'Winter Break' },
  { date: '2027-01-26', name: 'Republic Day' },
  // February 2027
  { date: '2027-02-16', name: 'Maha Shivaratri' },
  // March 2027
  { date: '2027-03-14', name: 'Holi' },
  { date: '2027-03-15', name: 'Holi Holiday' },
  { date: '2027-03-31', name: 'Id-ul-Fitr (Eid)' },
  // April 2026 (start of session)
  { date: '2026-04-01', name: 'Annual Day / School Reopens' },
  { date: '2026-04-06', name: 'Ram Navami' },
  { date: '2026-04-10', name: 'Mahavir Jayanti' },
  { date: '2026-04-14', name: 'Ambedkar Jayanti / Good Friday' },
  // May 2026
  { date: '2026-05-01', name: 'May Day' },
  { date: '2026-05-13', name: 'Buddha Purnima' },
  // Summer Vacation (typical June-July)
  // We skip June 1 - July 5 as summer vacation
  // August 2026
  { date: '2026-08-15', name: 'Independence Day' },
  { date: '2026-08-19', name: 'Janmashtami' },
  // September 2026
  { date: '2026-09-05', name: "Teachers' Day" },
];

// Summer vacation range (most CBSE schools)
const SUMMER_VACATION_START = new Date('2026-06-01');
const SUMMER_VACATION_END = new Date('2026-07-05');

function isHoliday(date: Date): string | null {
  const dateStr = date.toISOString().split('T')[0];
  const found = INDIA_HOLIDAYS_2026_27.find(h => h.date === dateStr);
  if (found) return found.name;
  // Summer vacation
  if (date >= SUMMER_VACATION_START && date <= SUMMER_VACATION_END) return 'Summer Vacation';
  return null;
}

function isSunday(date: Date) { return date.getDay() === 0; }
// Most CBSE schools observe 2nd and 4th Saturday off
function isSecondOrFourthSaturday(date: Date) {
  if (date.getDay() !== 6) return false;
  const dayOfMonth = date.getDate();
  const weekNum = Math.ceil(dayOfMonth / 7);
  return weekNum === 2 || weekNum === 4;
}

function getWorkingDaysRemaining(fromDate: Date, sessionEnd: Date): { total: number; weeks: number; holidayList: { date: Date; name: string }[] } {
  let workingDays = 0;
  const holidayList: { date: Date; name: string }[] = [];
  const current = new Date(fromDate);
  current.setHours(0, 0, 0, 0);
  const end = new Date(sessionEnd);
  end.setHours(0, 0, 0, 0);

  while (current <= end) {
    const holiday = isHoliday(current);
    if (isSunday(current)) {
      // skip
    } else if (isSecondOrFourthSaturday(current)) {
      // skip
    } else if (holiday) {
      holidayList.push({ date: new Date(current), name: holiday });
    } else {
      workingDays++;
    }
    current.setDate(current.getDate() + 1);
  }

  const msPerDay = 1000 * 60 * 60 * 24;
  const totalDaysLeft = Math.max(0, Math.ceil((end.getTime() - fromDate.getTime()) / msPerDay));
  const weeks = Math.ceil(totalDaysLeft / 7);

  return { total: workingDays, weeks, holidayList };
}

function SmartSessionPlanner() {
  const [currentPercent, setCurrentPercent] = useState<number | ''>('');
  const [totalDaysSoFar, setTotalDaysSoFar] = useState<number | ''>('');
  const [showHolidays, setShowHolidays] = useState(false);

  const SESSION_END = new Date('2027-03-31');
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const remaining = getWorkingDaysRemaining(today, SESSION_END);

  const hasInput = typeof currentPercent === 'number' && typeof totalDaysSoFar === 'number' && totalDaysSoFar > 0 && currentPercent >= 0 && currentPercent <= 100;

  // Math
  const daysAttendedSoFar = hasInput ? Math.round((currentPercent / 100) * totalDaysSoFar) : 0;
  const daysAbsentSoFar = hasInput ? totalDaysSoFar - daysAttendedSoFar : 0;
  const totalSessionDays = hasInput ? totalDaysSoFar + remaining.total : 0;

  // To reach 75%: need (attended + x) / (totalSoFar + remaining) >= 0.75
  // x >= 0.75 * (totalSoFar + remaining) - attended
  const daysNeededToReach75 = hasInput ? Math.max(0, Math.ceil(0.75 * totalSessionDays - daysAttendedSoFar)) : 0;
  const canReach75 = hasInput ? daysNeededToReach75 <= remaining.total : true;
  const daysCanMiss = hasInput ? Math.max(0, remaining.total - daysNeededToReach75) : 0;

  // Weekly bunk budget
  const weeklyBunkBudget = remaining.weeks > 0 ? (daysCanMiss / remaining.weeks) : 0;

  // Fun messages based on status
  const getFunMessage = () => {
    if (!hasInput) return '';
    if (currentPercent >= 90) return "You're a certified attendance machine! Time to strategically deploy those free days 💅";
    if (currentPercent >= 80) return "Solid numbers! You have a healthy bunk balance. Use wisely, not wildly 😎";
    if (currentPercent >= 75) return "You're right at the edge! One wrong move and you're in the danger zone ⚡";
    if (currentPercent >= 65) return "Uh oh. Time to lock in. Your mornings matter now 🔥";
    if (currentPercent >= 50) return "This is a code red. Set 5 alarms and show up EVERY. SINGLE. DAY. 🚨";
    return "How are you still enrolled? Just kidding — but seriously, we need a miracle and maximum attendance 😅";
  };

  const getEmoji = () => {
    if (!hasInput) return '📊';
    if (daysCanMiss >= 15) return '🏖️';
    if (daysCanMiss >= 8) return '😎';
    if (daysCanMiss >= 3) return '😬';
    if (daysCanMiss > 0) return '🥵';
    return '💀';
  };

  return (
    <section>
      <div className="glass-card p-6 md:p-8 border-purple-500/30 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-pink-500/5"></div>
        <div className="absolute -right-16 -top-16 text-[120px] opacity-5 pointer-events-none select-none">{getEmoji()}</div>
        
        <div className="relative z-10">
          <h2 className="text-xl font-bold text-white mb-1 flex items-center gap-2">
            🧠 Smart Session Planner
          </h2>
          <p className="text-white/50 text-sm mb-6">
            Enter your current attendance % and we'll calculate your entire remaining year — holidays, Sundays, 2nd/4th Saturdays, everything.
          </p>

          {/* Inputs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
            <div>
              <label className="text-xs text-white/50 uppercase tracking-wider mb-2 block">Your Current Attendance %</label>
              <input 
                type="number" 
                value={currentPercent}
                onChange={(e) => setCurrentPercent(e.target.value ? Number(e.target.value) : '')}
                placeholder="e.g. 72"
                min="0" max="100"
                className="w-full bg-dark-900 border border-white/10 rounded-xl p-3 text-white text-lg focus:border-purple-500 outline-none transition-colors"
              />
            </div>
            <div>
              <label className="text-xs text-white/50 uppercase tracking-wider mb-2 block">Total Working Days So Far</label>
              <input 
                type="number" 
                value={totalDaysSoFar}
                onChange={(e) => setTotalDaysSoFar(e.target.value ? Number(e.target.value) : '')}
                placeholder="e.g. 110"
                className="w-full bg-dark-900 border border-white/10 rounded-xl p-3 text-white text-lg focus:border-purple-500 outline-none transition-colors"
              />
            </div>
          </div>

          {hasInput && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              
              {/* Fun Message */}
              <div className="bg-purple-500/10 border border-purple-500/30 rounded-xl p-4 text-purple-200 font-semibold text-center text-base">
                {getFunMessage()}
              </div>

              {/* Stats Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-dark-900/60 p-4 rounded-xl border border-white/5 text-center">
                  <div className="text-2xl md:text-3xl font-black text-white">{remaining.total}</div>
                  <div className="text-[10px] text-white/40 uppercase tracking-wider mt-1">Working Days Left</div>
                </div>
                <div className="bg-dark-900/60 p-4 rounded-xl border border-white/5 text-center">
                  <div className="text-2xl md:text-3xl font-black text-white">{remaining.weeks}</div>
                  <div className="text-[10px] text-white/40 uppercase tracking-wider mt-1">Weeks Left</div>
                </div>
                <div className="bg-dark-900/60 p-4 rounded-xl border border-emerald-500/20 text-center">
                  <div className="text-2xl md:text-3xl font-black text-emerald-400">{daysAttendedSoFar}</div>
                  <div className="text-[10px] text-emerald-400/50 uppercase tracking-wider mt-1">Days Attended</div>
                </div>
                <div className="bg-dark-900/60 p-4 rounded-xl border border-red-500/20 text-center">
                  <div className="text-2xl md:text-3xl font-black text-red-400">{daysAbsentSoFar}</div>
                  <div className="text-[10px] text-red-400/50 uppercase tracking-wider mt-1">Days Missed</div>
                </div>
              </div>

              {/* The Big Insight */}
              <div className={`rounded-2xl p-6 border-2 text-center ${canReach75 ? 'bg-emerald-500/10 border-emerald-500/40' : 'bg-red-500/10 border-red-500/40'}`}>
                {canReach75 ? (
                  <>
                    <div className="text-sm text-white/60 mb-2 uppercase tracking-wider">You need to attend at least</div>
                    <div className="text-5xl md:text-6xl font-black text-emerald-400 mb-2">{daysNeededToReach75}</div>
                    <div className="text-sm text-white/60 mb-4">out of {remaining.total} remaining working days to hit 75%</div>
                    
                    {daysCanMiss > 0 && (
                      <div className="bg-dark-900/60 rounded-xl p-4 mt-4 inline-block">
                        <span className="text-white/70">You can safely miss </span>
                        <span className="text-3xl font-black text-amber-400 mx-1">{daysCanMiss}</span>
                        <span className="text-white/70"> more days this year</span>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="text-6xl mb-3">💀</div>
                    <div className="text-xl font-black text-red-400 mb-2">Impossible to reach 75%</div>
                    <div className="text-sm text-white/60">Even if you attend every remaining day ({remaining.total} days), you'll fall short. Talk to your school administration ASAP.</div>
                  </>
                )}
              </div>

              {/* Weekly Bunk Budget */}
              {canReach75 && daysCanMiss > 0 && (
                <div className="bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-500/30 rounded-xl p-5">
                  <h3 className="font-bold text-amber-400 mb-3 flex items-center gap-2">
                    📅 Weekly Bunk Budget
                  </h3>
                  <div className="flex items-center gap-4">
                    <div className="text-4xl font-black text-amber-400">
                      {weeklyBunkBudget >= 1 ? Math.floor(weeklyBunkBudget) : '< 1'}
                    </div>
                    <div className="text-sm text-white/70 leading-relaxed">
                      {weeklyBunkBudget >= 1 
                        ? `You can take about ${Math.floor(weeklyBunkBudget)} day${Math.floor(weeklyBunkBudget) > 1 ? 's' : ''} off per week and still make it. Spread them wisely across the year — don't blow them all at once!`
                        : `You can't afford to bunk every week. You have ${daysCanMiss} total days — use them only for emergencies or long weekends.`
                      }
                    </div>
                  </div>
                </div>
              )}

              {/* Upcoming Holidays */}
              <div>
                <button 
                  onClick={() => setShowHolidays(!showHolidays)}
                  className="text-sm font-bold text-purple-400 hover:text-purple-300 transition-colors flex items-center gap-1"
                >
                  {showHolidays ? '▼' : '▶'} {showHolidays ? 'Hide' : 'Show'} Upcoming Holidays & Off Days ({remaining.holidayList.length})
                </button>
                
                <AnimatePresence>
                  {showHolidays && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-4 overflow-hidden"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                        {remaining.holidayList.length > 0 ? remaining.holidayList.map((h, i) => (
                          <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/5">
                            <div className="text-lg">🎉</div>
                            <div className="flex-1">
                              <div className="text-sm font-bold text-white/80">{h.name}</div>
                              <div className="text-xs text-white/40">
                                {h.date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                              </div>
                            </div>
                          </div>
                        )) : (
                          <div className="text-white/40 text-sm p-4">No upcoming holidays found in the calendar.</div>
                        )}
                      </div>
                      <div className="text-[10px] text-white/30 mt-3 italic">
                        * Based on 2026-27 Indian Gazetted Holidays & common CBSE school patterns. Sundays & 2nd/4th Saturdays are already excluded from working days. Your school may have additional holidays.
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </section>
  );
}
