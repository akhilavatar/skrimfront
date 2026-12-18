/** Improvements round 10: Social Calendar pieces (month grid, birthdays from chats, sharing). */
import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { monthWeeks, daysWithItems } from '../../lib/calendar/round10';
import {
  listBirthdaySuggestions, getBirthdaySharing, setBirthdaySharing, createCalendarEvent,
  type BirthdaySuggestion, type BirthdaySharing, type CalendarEventRow,
} from '../../lib/calendarApi';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** CAL-I06: a small month with dots on days that have something. */
export function MonthGrid({ items, selected, onSelect }: {
  items: { month: number; day: number }[];
  selected: { month: number; day: number } | null;
  onSelect: (d: { month: number; day: number } | null) => void;
}) {
  const now = new Date();
  const [view, setView] = useState({ year: now.getFullYear(), month: now.getMonth() + 1 });
  const weeks = monthWeeks(view.year, view.month);
  const marked = daysWithItems(items, view.year, view.month);
  const isToday = (d: number) => d === now.getDate() && view.month === now.getMonth() + 1 && view.year === now.getFullYear();
  const move = (delta: number) => setView((v) => {
    const m = v.month + delta;
    return m < 1 ? { year: v.year - 1, month: 12 } : m > 12 ? { year: v.year + 1, month: 1 } : { year: v.year, month: m };
  });
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3" data-testid="calendar-month-grid">
      <div className="flex items-center justify-between mb-2">
        <button onClick={() => move(-1)} aria-label="Previous month" className="min-h-11 min-w-11 inline-flex items-center justify-center text-white/60"><ChevronLeft size={18} /></button>
        <p className="text-white text-sm font-semibold">{MONTHS[view.month - 1]} {view.year}</p>
        <button onClick={() => move(1)} aria-label="Next month" className="min-h-11 min-w-11 inline-flex items-center justify-center text-white/60"><ChevronRight size={18} /></button>
      </div>
      <div className="grid grid-cols-7 text-center text-[10px] text-white/35 mb-1">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i}>{d}</span>)}
      </div>
      {weeks.map((w, wi) => (
        <div key={wi} className="grid grid-cols-7">
          {w.map((d, di) => {
            if (!d) return <span key={di} />;
            const on = selected && selected.month === view.month && selected.day === d;
            return (
              <button key={di} onClick={() => onSelect(on ? null : { month: view.month, day: d })}
                aria-label={`${d} ${MONTHS[view.month - 1]}${marked.has(d) ? ', has reminders' : ''}`} aria-pressed={!!on}
                className={`h-10 flex flex-col items-center justify-center rounded-lg text-[12px] ${on ? 'bg-purple-500/30 text-white' : isToday(d) ? 'text-purple-300 font-bold' : 'text-white/70'}`}>
                {d}
                <span className={`w-1 h-1 rounded-full mt-0.5 ${marked.has(d) ? 'bg-pink-400' : 'bg-transparent'}`} />
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** CAL-I07: birthdays of people you chat with who chose to show them. */
export function BirthdayImportCard({ onAdded }: { onAdded: (rows: CalendarEventRow[]) => void }) {
  const [people, setPeople] = useState<BirthdaySuggestion[]>([]);
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let active = true;
    listBirthdaySuggestions()
      .then((list) => { if (active) { setPeople(list); setPicked(new Set(list.map((p) => p.userId))); } })
      .catch(() => { /* nothing to suggest */ });
    return () => { active = false; };
  }, []);

  if (hidden || people.length === 0) return null;

  const add = async () => {
    const chosen = people.filter((p) => picked.has(p.userId));
    if (!chosen.length || busy) return;
    setBusy(true);
    setError(null);
    const added: CalendarEventRow[] = [];
    for (const p of chosen) {
      try {
        added.push(await createCalendarEvent({
          eventType: 'birthday',
          personName: p.displayName || p.username || 'Friend',
          linkedUserId: p.userId,
          eventMonth: p.month,
          eventDay: p.day,
          remindDaysBefore: 1,
        }));
      } catch { /* keep going; counted below */ }
    }
    setBusy(false);
    if (added.length) onAdded(added);
    const left = people.filter((p) => !added.some((a) => a.linkedUserId === p.userId));
    setPeople(left);
    setPicked(new Set());
    if (added.length < chosen.length) setError(`Added ${added.length} of ${chosen.length}. Try the rest again.`);
  };

  return (
    <div className="rounded-2xl border border-pink-500/25 bg-pink-500/[0.06] p-4" data-testid="birthday-import">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-white text-sm font-semibold">🎂 Birthdays from your chats</p>
          <p className="text-white/50 text-[11px] mt-0.5">These people chose to show their birthday. Only the day and month are shared.</p>
        </div>
        <button onClick={() => setHidden(true)} className="min-h-11 px-2 text-white/40 text-[11px]">Not now</button>
      </div>
      <div className="flex flex-col mt-2">
        {people.map((p) => (
          <label key={p.userId} className="min-h-11 flex items-center gap-3 text-sm text-white/80">
            <input type="checkbox" className="w-5 h-5 accent-pink-500" checked={picked.has(p.userId)}
              onChange={() => setPicked((prev) => { const n = new Set(prev); if (n.has(p.userId)) n.delete(p.userId); else n.add(p.userId); return n; })} />
            <span className="flex-1 truncate">{p.displayName || p.username}</span>
            <span className="text-white/45 text-[12px]">{p.day} {MONTHS_SHORT[p.month - 1]}</span>
          </label>
        ))}
      </div>
      {error && <p className="text-red-300 text-[11px] mt-1">{error}</p>}
      <button onClick={add} disabled={busy || picked.size === 0}
        className="min-h-11 w-full mt-2 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 text-white text-sm font-semibold disabled:opacity-50">
        {busy ? 'Adding…' : `Add ${picked.size} birthday${picked.size === 1 ? '' : 's'}`}
      </button>
    </div>
  );
}

/** CAL-I07: "Show my birthday to people I chat with" (off unless turned on). */
export function BirthdaySharingRow() {
  const [state, setState] = useState<BirthdaySharing | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    getBirthdaySharing().then((s) => { if (active) setState(s); }).catch(() => {});
    return () => { active = false; };
  }, []);
  if (!state) return null;
  const toggle = async () => {
    if (busy || !state.hasDateOfBirth) return;
    setBusy(true);
    setError(null);
    try { setState(await setBirthdaySharing(!state.showBirthday)); }
    catch { setError("Couldn't save. Try again."); }
    finally { setBusy(false); }
  };
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 flex items-start justify-between gap-3" data-testid="birthday-sharing">
      <div className="flex-1">
        <p className="text-white text-sm font-semibold">Show my birthday</p>
        <p className="text-white/50 text-[11px] mt-0.5">
          {state.hasDateOfBirth
            ? 'People you chat with one-to-one can add it to their calendar. Only the day and month, never your age.'
            : 'Add your date of birth in your profile first.'}
        </p>
        {error && <p className="text-red-300 text-[11px] mt-1">{error}</p>}
      </div>
      <button role="switch" aria-checked={state.showBirthday} aria-label="Show my birthday" onClick={toggle} disabled={busy || !state.hasDateOfBirth}
        className={`relative w-14 h-8 rounded-full shrink-0 transition-colors disabled:opacity-50 ${state.showBirthday ? 'bg-pink-500' : 'bg-white/20'}`}>
        <span className={`w-6 h-6 rounded-full bg-white absolute top-1 transition-all ${state.showBirthday ? 'left-7' : 'left-1'}`} />
      </button>
    </div>
  );
}
