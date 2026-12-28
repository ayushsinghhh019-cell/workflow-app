'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAttendanceStore } from '@/store/useAttendanceStore';
import { useTimerStore } from '@/store/useTimerStore';
import { ProgressRing } from '@/components/VisualRing';
import {
  CalendarCheck,
  Plus,
  Check,
  X,
  Target,
  Trash2,
  ShieldAlert,
  ShieldCheck,
  Calculator,
  ChevronDown,
  ChevronRight,
  Calendar,
} from 'lucide-react';

export default function AttendanceTracker() {
  const { user } = useTimerStore();
  const { subjects, loading, fetchSubjects, addSubject, updateAttendance, deleteSubject } = useAttendanceStore();

  const [isAdding, setIsAdding] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'subjects' | 'simulator' | 'planner'>('subjects');
  const [newSubName, setNewSubName] = useState('');
  const [newSubTarget, setNewSubTarget] = useState(75);

  // Quick Calculator State
  const [calcTotal, setCalcTotal] = useState<number | ''>('');
  const [calcAttended, setCalcAttended] = useState<number | ''>('');
  const [calcTarget, setCalcTarget] = useState<number>(75);

  // What-If Simulator State
  const [simSubjectId, setSimSubjectId] = useState<string>('custom');
  const [simAttend, setSimAttend] = useState<number>(5);
  const [simMiss, setSimMiss] = useState<number>(2);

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

    if (total === 0) return { text: 'No classes logged yet', color: 'var(--text-3)', bg: 'var(--surface-3)', safe: true };
    const current = (attended / total) * 100;
    const targetDecimal = target / 100;

    if (current >= target) {
      const bunks = Math.floor((attended - targetDecimal * total) / targetDecimal);
      if (bunks <= 0) {
        return {
          text: `On track — can't miss next ${unit}`,
          color: 'var(--color-warning)',
          bg: 'rgba(217,119,6,0.08)',
          safe: true,
        };
      }
      return {
        text: `Safe to skip ${bunks} ${bunks > 1 ? units : unit}`,
        color: 'var(--color-success)',
        bg: 'rgba(5,150,105,0.08)',
        safe: true,
      };
    } else {
      const needed = Math.ceil((targetDecimal * total - attended) / (1 - targetDecimal));
      return {
        text: `Attend next ${needed} ${needed > 1 ? units : unit} in a row`,
        color: 'var(--color-danger)',
        bg: 'rgba(220,38,38,0.08)',
        safe: false,
      };
    }
  };

  const displaySubjects = subjects.filter((s) => s.subject_name !== 'School Attendance (CBSE)');

  const selectedSimSubject = displaySubjects.find((s) => s.id === simSubjectId);
  const simBaseAttended = selectedSimSubject
    ? selectedSimSubject.classes_attended
    : typeof calcAttended === 'number'
    ? calcAttended
    : 30;
  const simBaseTotal = selectedSimSubject
    ? selectedSimSubject.classes_conducted
    : typeof calcTotal === 'number' && calcTotal > 0
    ? calcTotal
    : 40;
  const simTargetPct = selectedSimSubject ? selectedSimSubject.target_percentage : calcTarget;
  const simProjAttended = simBaseAttended + simAttend;
  const simProjTotal = simBaseTotal + simAttend + simMiss;
  const simProjPct = simProjTotal > 0 ? Math.round((simProjAttended / simProjTotal) * 1000) / 10 : 0;
  const simProjStatus = getBunkLogic(simProjAttended, simProjTotal, simTargetPct);

  return (
    <div className="page-shell space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="section-eyebrow">Bunk Meter</p>
          <h1 className="page-title mt-1">Attendance Intelligence</h1>
          <p className="page-subtitle">
            Safe margins at a glance — see exactly how many classes you can skip or must attend.
          </p>
        </div>
        <button
          onClick={() => {
            setActiveTab('subjects');
            setIsAdding((prev) => !prev);
          }}
          className="btn-primary h-10 px-4 text-xs sm:text-sm shrink-0 self-start sm:self-auto"
        >
          <Plus size={15} />
          <span>Add Subject</span>
        </button>
      </header>

      {/* Clean View Switcher */}
      <div
        className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl border w-fit"
        style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)' }}
      >
        {[
          { id: 'subjects' as const, label: `My Subjects (${displaySubjects.length})`, icon: CalendarCheck },
          { id: 'simulator' as const, label: 'Calculator & What-If', icon: Calculator },
          { id: 'planner' as const, label: 'Term Planner', icon: Calendar },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all"
              style={{
                background: active ? 'var(--accent)' : 'transparent',
                color: active ? '#fff' : 'var(--text-2)',
              }}
            >
              <tab.icon size={14} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* SECTION 1: INSTANT CALCULATOR & WHAT-IF */}
      {activeTab === 'simulator' && (
      <div className="space-y-5">
      <section className="card p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row gap-6">
          <div className="flex-1">
            <h2 className="text-base sm:text-lg font-bold mb-1 flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
              <Calculator size={18} style={{ color: 'var(--color-success)' }} />
              Quick Attendance Calculator
            </h2>
            <p className="text-xs sm:text-sm mb-5" style={{ color: 'var(--text-3)' }}>
              Enter your total working days and attended days to see your exact safe margin.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider mb-1.5 block" style={{ color: 'var(--text-3)' }}>
                  Total Working Days
                </label>
                <input
                  type="number"
                  value={calcTotal}
                  onChange={(e) => setCalcTotal(e.target.value ? Number(e.target.value) : '')}
                  placeholder="e.g. 120"
                  className="input-premium text-base sm:text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider mb-1.5 block" style={{ color: 'var(--text-3)' }}>
                  Days Present
                </label>
                <input
                  type="number"
                  value={calcAttended}
                  onChange={(e) => setCalcAttended(e.target.value ? Number(e.target.value) : '')}
                  placeholder="e.g. 90"
                  className="input-premium text-base sm:text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider mb-1.5 block" style={{ color: 'var(--text-3)' }}>
                  Target %
                </label>
                <input
                  type="number"
                  value={calcTarget}
                  onChange={(e) => setCalcTarget(Number(e.target.value))}
                  min={1}
                  max={100}
                  className="input-premium text-base sm:text-sm"
                />
              </div>
            </div>
          </div>

          {/* Output Box */}
          <div
            className="w-full lg:w-72 shrink-0 p-5 rounded-2xl border flex flex-col justify-center"
            style={{ background: 'var(--surface-3)', borderColor: 'var(--border-default)' }}
          >
            {typeof calcTotal === 'number' && typeof calcAttended === 'number' && calcTotal > 0 ? (
              <>
                <div className="text-center mb-3.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--text-3)' }}>
                    Current Attendance
                  </div>
                  <div
                    className="text-4xl font-extrabold tabular-nums"
                    style={{
                      color: (calcAttended / calcTotal) * 100 >= calcTarget ? 'var(--color-success)' : 'var(--color-danger)',
                    }}
                  >
                    {Math.round((calcAttended / calcTotal) * 100)}%
                  </div>
                </div>
                {(() => {
                  const status = getBunkLogic(calcAttended, calcTotal, calcTarget, true);
                  return (
                    <div
                      className="p-3 rounded-xl flex items-start gap-2.5"
                      style={{ background: status.bg, color: status.color }}
                    >
                      <div className="mt-0.5 shrink-0">
                        {status.safe ? <ShieldCheck size={16} /> : <ShieldAlert size={16} />}
                      </div>
                      <div className="text-xs sm:text-sm font-semibold leading-snug">{status.text}</div>
                    </div>
                  );
                })()}
              </>
            ) : (
              <div className="text-center text-xs sm:text-sm" style={{ color: 'var(--text-3)' }}>
                Enter total days and days present to calculate your bunk budget.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 1.25: INTERACTIVE WHAT-IF SIMULATOR */}
      <section className="card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
              <Target size={18} style={{ color: 'var(--accent)' }} /> What-If Simulator
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-2)' }}>
              Test future leaves or recovery streaks before skipping a class.
            </p>
          </div>

          <select
            value={simSubjectId}
            onChange={(e) => setSimSubjectId(e.target.value)}
            className="input-premium w-full sm:w-64 text-base sm:text-xs font-semibold"
            style={{ height: 40 }}
          >
            <option value="custom">
              Using Quick Calculator ({simBaseAttended}/{simBaseTotal})
            </option>
            {displaySubjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.subject_name} ({sub.classes_attended}/{sub.classes_conducted})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          <div className="p-4 rounded-2xl border space-y-2" style={{ background: 'var(--surface-3)', borderColor: 'var(--border-subtle)' }}>
            <div className="flex justify-between text-xs font-semibold">
              <span style={{ color: 'var(--text-2)' }}>Attend upcoming</span>
              <span className="tabular-nums font-bold" style={{ color: 'var(--color-success)' }}>+{simAttend} classes</span>
            </div>
            <input
              type="range"
              min={0}
              max={30}
              value={simAttend}
              onChange={(e) => setSimAttend(Number(e.target.value))}
              className="w-full cursor-pointer"
              style={{ accentColor: 'var(--color-success)' }}
            />
          </div>

          <div className="p-4 rounded-2xl border space-y-2" style={{ background: 'var(--surface-3)', borderColor: 'var(--border-subtle)' }}>
            <div className="flex justify-between text-xs font-semibold">
              <span style={{ color: 'var(--text-2)' }}>Miss / leave</span>
              <span className="tabular-nums font-bold" style={{ color: 'var(--color-danger)' }}>+{simMiss} classes</span>
            </div>
            <input
              type="range"
              min={0}
              max={20}
              value={simMiss}
              onChange={(e) => setSimMiss(Number(e.target.value))}
              className="w-full cursor-pointer"
              style={{ accentColor: 'var(--color-danger)' }}
            />
          </div>

          <div className="p-4 rounded-2xl border flex items-center justify-between gap-3" style={{ background: simProjStatus.bg, borderColor: 'var(--border-default)' }}>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-2)' }}>
                Projected Attendance
              </div>
              <div className="text-xs font-semibold mt-0.5" style={{ color: simProjStatus.color }}>
                {simProjStatus.text}
              </div>
            </div>
            <div className="text-2xl font-extrabold tabular-nums shrink-0" style={{ color: simProjStatus.color }}>
              {simProjPct}%
            </div>
          </div>
        </div>
      </section>
      </div>
      )}

      {/* SECTION 1.5: SMART SESSION PLANNER */}
      {activeTab === 'planner' && <SmartSessionPlanner />}

      {/* SECTION 2: SAVED SUBJECT TRACKER */}
      {activeTab === 'subjects' && (
      <section className="space-y-4">

        <AnimatePresence>
          {isAdding && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="card p-5"
            >
              <form onSubmit={handleAddSubmit} className="flex flex-col sm:flex-row gap-3.5 items-end">
                <div className="w-full sm:flex-1">
                  <label className="text-[11px] font-semibold uppercase tracking-wider mb-1.5 block" style={{ color: 'var(--text-3)' }}>
                    Subject Name
                  </label>
                  <input
                    type="text"
                    value={newSubName}
                    onChange={(e) => setNewSubName(e.target.value)}
                    placeholder="e.g. Applied Physics"
                    className="input-premium text-base sm:text-sm"
                    autoFocus
                  />
                </div>
                <div className="w-full sm:w-28">
                  <label className="text-[11px] font-semibold uppercase tracking-wider mb-1.5 block" style={{ color: 'var(--text-3)' }}>
                    Target %
                  </label>
                  <input
                    type="number"
                    value={newSubTarget}
                    onChange={(e) => setNewSubTarget(Number(e.target.value))}
                    min={1}
                    max={100}
                    className="input-premium text-base sm:text-sm"
                  />
                </div>
                <div className="flex gap-2 w-full sm:w-auto">
                  <button type="submit" className="btn-primary flex-1 sm:flex-none" style={{ height: 46 }}>
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAdding(false)}
                    className="btn-secondary"
                    style={{ height: 46, padding: '0 14px' }}
                    aria-label="Cancel"
                  >
                    <X size={18} />
                  </button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {loading && displaySubjects.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-52 rounded-2xl skeleton" />
            ))}
          </div>
        ) : displaySubjects.length === 0 ? (
          <div className="card p-10 text-center space-y-2">
            <CalendarCheck size={36} className="mx-auto" style={{ color: 'var(--text-3)' }} />
            <h3 className="text-base font-bold" style={{ color: 'var(--text-1)' }}>No subjects tracked</h3>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-3)' }}>
              Add your classes above to start tracking subject attendance.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {displaySubjects.map((sub) => {
              const currentPercent =
                sub.classes_conducted === 0 ? 0 : Math.round((sub.classes_attended / sub.classes_conducted) * 100);
              const status = getBunkLogic(sub.classes_attended, sub.classes_conducted, sub.target_percentage);
              const isDanger = currentPercent < sub.target_percentage && sub.classes_conducted > 0;

              return (
                <motion.div
                  key={sub.id}
                  layout
                  className="card p-5 flex flex-col"
                  style={{
                    borderColor: isDanger ? 'rgba(220,38,38,0.35)' : 'var(--border-default)',
                  }}
                >
                  <div className="flex justify-between items-start gap-2 mb-3">
                    <h3 className="text-base font-bold truncate" style={{ color: 'var(--text-1)' }}>
                      {sub.subject_name}
                    </h3>
                    {confirmDeleteId === sub.id ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            void deleteSubject(sub.id);
                          }}
                          className="px-2 py-1 rounded-lg text-[11px] font-bold bg-red-600 text-white"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded-lg text-[11px] font-semibold"
                          style={{ color: 'var(--text-3)' }}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(sub.id)}
                        className="p-1.5 rounded-lg transition-colors shrink-0"
                        style={{ color: 'var(--text-3)' }}
                        aria-label="Delete subject"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 mb-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <ProgressRing
                        value={currentPercent}
                        size={60}
                        strokeWidth={6}
                        color={isDanger ? 'var(--color-danger)' : 'var(--color-success)'}
                        label={`${currentPercent}%`}
                      />
                      <div className="min-w-0">
                        <div className="font-mono-stat text-sm font-bold" style={{ color: 'var(--text-1)' }}>
                          {sub.classes_attended} / {sub.classes_conducted}
                        </div>
                        <div className="text-[11px] font-medium flex items-center gap-1 mt-0.5" style={{ color: 'var(--text-3)' }}>
                          <Target size={11} /> Target {sub.target_percentage}%
                        </div>
                      </div>
                    </div>
                  </div>

                  <div
                    className="p-2.5 rounded-xl flex items-start gap-2.5 mb-4"
                    style={{ background: status.bg, color: status.color }}
                  >
                    <div className="mt-0.5 shrink-0">
                      {status.safe ? <ShieldCheck size={15} /> : <ShieldAlert size={15} />}
                    </div>
                    <div className="text-xs font-semibold leading-snug">{status.text}</div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 mt-auto">
                    <button
                      onClick={() => updateAttendance(sub.id, 1, 1)}
                      className="py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 border transition-colors"
                      style={{
                        background: 'rgba(5,150,105,0.08)',
                        borderColor: 'rgba(5,150,105,0.25)',
                        color: 'var(--color-success)',
                      }}
                    >
                      <Check size={15} /> Attended
                    </button>
                    <button
                      onClick={() => updateAttendance(sub.id, 0, 1)}
                      className="py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 border transition-colors"
                      style={{
                        background: 'rgba(220,38,38,0.08)',
                        borderColor: 'rgba(220,38,38,0.25)',
                        color: 'var(--color-danger)',
                      }}
                    >
                      <X size={15} /> Bunked
                    </button>
                  </div>

                  <div className="mt-2.5 text-center">
                    <button
                      onClick={() => updateAttendance(sub.id, -1, -1)}
                      disabled={sub.classes_conducted === 0 || sub.classes_attended === 0}
                      className="text-[11px] uppercase tracking-wider font-semibold disabled:opacity-0 transition-opacity py-1"
                      style={{ color: 'var(--text-3)' }}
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
      )}
    </div>
  );
}

// ─── SMART SESSION PLANNER ──────────────────────────────────────────────────────

const INDIA_HOLIDAYS_2026_27: { date: string; name: string }[] = [
  { date: '2026-10-02', name: 'Gandhi Jayanti' },
  { date: '2026-10-12', name: 'Dussehra' },
  { date: '2026-10-20', name: 'Milad-un-Nabi' },
  { date: '2026-10-31', name: 'Diwali (Lakshmi Puja)' },
  { date: '2026-11-01', name: 'Diwali (Govardhan Puja)' },
  { date: '2026-11-02', name: 'Bhai Dooj' },
  { date: '2026-11-15', name: "Children's Day / Guru Nanak Jayanti" },
  { date: '2026-12-25', name: 'Christmas' },
  { date: '2026-12-26', name: 'Winter Break' },
  { date: '2026-12-27', name: 'Winter Break' },
  { date: '2026-12-29', name: 'Winter Break' },
  { date: '2026-12-30', name: 'Winter Break' },
  { date: '2026-12-31', name: 'Winter Break' },
  { date: '2027-01-01', name: "New Year's Day" },
  { date: '2027-01-02', name: 'Winter Break' },
  { date: '2027-01-26', name: 'Republic Day' },
  { date: '2027-02-16', name: 'Maha Shivaratri' },
  { date: '2027-03-14', name: 'Holi' },
  { date: '2027-03-15', name: 'Holi Holiday' },
  { date: '2027-03-31', name: 'Id-ul-Fitr (Eid)' },
  { date: '2026-04-01', name: 'Annual Day / School Reopens' },
  { date: '2026-04-06', name: 'Ram Navami' },
  { date: '2026-04-10', name: 'Mahavir Jayanti' },
  { date: '2026-04-14', name: 'Ambedkar Jayanti / Good Friday' },
  { date: '2026-05-01', name: 'May Day' },
  { date: '2026-05-13', name: 'Buddha Purnima' },
  { date: '2026-08-15', name: 'Independence Day' },
  { date: '2026-08-19', name: 'Janmashtami' },
  { date: '2026-09-05', name: "Teachers' Day" },
];

const SUMMER_VACATION_START = new Date('2026-06-01');
const SUMMER_VACATION_END = new Date('2026-07-05');

function isHoliday(date: Date): string | null {
  const dateStr = date.toISOString().split('T')[0];
  const found = INDIA_HOLIDAYS_2026_27.find((h) => h.date === dateStr);
  if (found) return found.name;
  if (date >= SUMMER_VACATION_START && date <= SUMMER_VACATION_END) return 'Summer Vacation';
  return null;
}

function isSunday(date: Date) {
  return date.getDay() === 0;
}

function isSecondOrFourthSaturday(date: Date) {
  if (date.getDay() !== 6) return false;
  const weekNum = Math.ceil(date.getDate() / 7);
  return weekNum === 2 || weekNum === 4;
}

function getWorkingDaysRemaining(
  fromDate: Date,
  sessionEnd: Date
): { total: number; weeks: number; holidayList: { date: Date; name: string }[] } {
  let workingDays = 0;
  const holidayList: { date: Date; name: string }[] = [];
  const current = new Date(fromDate);
  current.setHours(0, 0, 0, 0);
  const end = new Date(sessionEnd);
  end.setHours(0, 0, 0, 0);

  while (current <= end) {
    const holiday = isHoliday(current);
    if (isSunday(current) || isSecondOrFourthSaturday(current)) {
      // weekend off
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

  const hasInput =
    typeof currentPercent === 'number' &&
    typeof totalDaysSoFar === 'number' &&
    totalDaysSoFar > 0 &&
    currentPercent >= 0 &&
    currentPercent <= 100;

  const daysAttendedSoFar = hasInput ? Math.round((currentPercent / 100) * totalDaysSoFar) : 0;
  const daysAbsentSoFar = hasInput ? totalDaysSoFar - daysAttendedSoFar : 0;
  const totalSessionDays = hasInput ? totalDaysSoFar + remaining.total : 0;

  const daysNeededToReach75 = hasInput ? Math.max(0, Math.ceil(0.75 * totalSessionDays - daysAttendedSoFar)) : 0;
  const canReach75 = hasInput ? daysNeededToReach75 <= remaining.total : true;
  const daysCanMiss = hasInput ? Math.max(0, remaining.total - daysNeededToReach75) : 0;
  const weeklyBunkBudget = remaining.weeks > 0 ? daysCanMiss / remaining.weeks : 0;

  const getStatusMessage = () => {
    if (!hasInput) return '';
    if (currentPercent >= 90) return 'Strong buffer — plenty of safe leave days available.';
    if (currentPercent >= 80) return 'Healthy attendance margin. Spend safe leaves strategically.';
    if (currentPercent >= 75) return 'Right at the 75% threshold — stay consistent.';
    if (currentPercent >= 65) return 'Below 75%. Prioritize attending every upcoming week.';
    if (currentPercent >= 50) return 'Critical zone — maximize attendance every single day.';
    return 'Severe deficit — check with your school advisor immediately.';
  };

  return (
    <section className="card p-5 sm:p-6">
      <h2 className="text-base sm:text-lg font-bold mb-1 flex items-center gap-2" style={{ color: 'var(--text-1)' }}>
        <Calendar size={18} style={{ color: 'var(--accent)' }} />
        Smart Session Planner
      </h2>
      <p className="text-xs sm:text-sm mb-5" style={{ color: 'var(--text-3)' }}>
        Accounts for Indian gazetted holidays, Sundays, and 2nd/4th Saturdays through March 31.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-5">
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-wider mb-1.5 block" style={{ color: 'var(--text-3)' }}>
            Current Attendance %
          </label>
          <input
            type="number"
            value={currentPercent}
            onChange={(e) => setCurrentPercent(e.target.value ? Number(e.target.value) : '')}
            placeholder="e.g. 72"
            min={0}
            max={100}
            className="input-premium text-base sm:text-sm"
          />
        </div>
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-wider mb-1.5 block" style={{ color: 'var(--text-3)' }}>
            Total Working Days So Far
          </label>
          <input
            type="number"
            value={totalDaysSoFar}
            onChange={(e) => setTotalDaysSoFar(e.target.value ? Number(e.target.value) : '')}
            placeholder="e.g. 110"
            className="input-premium text-base sm:text-sm"
          />
        </div>
      </div>

      {hasInput && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
          <div
            className="p-3.5 rounded-xl border text-center text-xs sm:text-sm font-semibold"
            style={{ background: 'var(--accent-subtle)', borderColor: 'var(--border-default)', color: 'var(--accent)' }}
          >
            {getStatusMessage()}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Working Days Left', value: remaining.total, color: 'var(--text-1)' },
              { label: 'Weeks Left', value: remaining.weeks, color: 'var(--text-1)' },
              { label: 'Days Attended', value: daysAttendedSoFar, color: 'var(--color-success)' },
              { label: 'Days Missed', value: daysAbsentSoFar, color: 'var(--color-danger)' },
            ].map((s) => (
              <div
                key={s.label}
                className="p-3.5 rounded-2xl border text-center"
                style={{ background: 'var(--surface-3)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="text-2xl font-extrabold tabular-nums" style={{ color: s.color }}>
                  {s.value}
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider mt-1" style={{ color: 'var(--text-3)' }}>
                  {s.label}
                </div>
              </div>
            ))}
          </div>

          <div
            className="rounded-2xl p-5 border text-center"
            style={{
              background: canReach75 ? 'rgba(5,150,105,0.06)' : 'rgba(220,38,38,0.06)',
              borderColor: canReach75 ? 'rgba(5,150,105,0.25)' : 'rgba(220,38,38,0.25)',
            }}
          >
            {canReach75 ? (
              <>
                <div className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--text-3)' }}>
                  Need to attend at least
                </div>
                <div className="text-4xl sm:text-5xl font-extrabold tabular-nums mb-1" style={{ color: 'var(--color-success)' }}>
                  {daysNeededToReach75}
                </div>
                <div className="text-xs sm:text-sm" style={{ color: 'var(--text-2)' }}>
                  out of {remaining.total} remaining working days to maintain 75%
                </div>

                {daysCanMiss > 0 && (
                  <div
                    className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs sm:text-sm"
                    style={{ background: 'var(--surface-2)', borderColor: 'var(--border-default)', color: 'var(--text-2)' }}
                  >
                    <span>Safe leave budget:</span>
                    <strong className="text-base tabular-nums" style={{ color: 'var(--color-warning)' }}>
                      {daysCanMiss} days
                    </strong>
                    <span>({weeklyBunkBudget >= 1 ? `~${Math.floor(weeklyBunkBudget)}/wk` : '<1/wk'})</span>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="text-lg font-bold mb-1" style={{ color: 'var(--color-danger)' }}>
                  Cannot reach 75% this session
                </div>
                <p className="text-xs sm:text-sm" style={{ color: 'var(--text-2)' }}>
                  Even attending all {remaining.total} remaining working days leaves you short of 75%. Speak with your school office early.
                </p>
              </>
            )}
          </div>

          <div>
            <button
              onClick={() => setShowHolidays(!showHolidays)}
              className="text-xs font-semibold flex items-center gap-1.5"
              style={{ color: 'var(--accent)' }}
            >
              {showHolidays ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              {showHolidays ? 'Hide' : 'Show'} Upcoming Holidays ({remaining.holidayList.length})
            </button>

            <AnimatePresence>
              {showHolidays && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-3 overflow-hidden"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                    {remaining.holidayList.length > 0 ? (
                      remaining.holidayList.map((h, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between p-2.5 rounded-xl border text-xs"
                          style={{ background: 'var(--surface-3)', borderColor: 'var(--border-subtle)' }}
                        >
                          <span className="font-semibold" style={{ color: 'var(--text-1)' }}>{h.name}</span>
                          <span style={{ color: 'var(--text-3)' }}>
                            {h.date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="text-xs p-3" style={{ color: 'var(--text-3)' }}>
                        No upcoming holidays in range.
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </section>
  );
}
