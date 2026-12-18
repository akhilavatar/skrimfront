import React, { useState } from 'react';
import { motion } from 'motion/react';
import { X, Clock, Trash2 } from 'lucide-react';
import { DateTimePicker } from './ui/SkrimDatePicker';

interface Props {
  initialText: string;
  initialScheduledFor?: number; // present when editing an already-scheduled item
  onConfirm: (text: string, scheduledFor: number) => void;
  onDelete?: () => void;
  onClose: () => void;
}

function toLocalInputValue(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Next local midnight (12:00 AM) after `now` — for birthday wishes. */
export function nextMidnight(now: number = Date.now()): number {
  const d = new Date(now);
  d.setHours(24, 0, 0, 0);
  return d.getTime();
}

/** Tomorrow at the given local hour. */
export function tomorrowAt(hour: number, now: number = Date.now()): number {
  const d = new Date(now);
  d.setDate(d.getDate() + 1);
  d.setHours(hour, 0, 0, 0);
  return d.getTime();
}

/** Today at the given hour, or tomorrow if that time has passed. */
export function nextAt(hour: number, now: number = Date.now()): number {
  const d = new Date(now);
  d.setHours(hour, 0, 0, 0);
  if (d.getTime() <= now) d.setDate(d.getDate() + 1);
  return d.getTime();
}

// CON-I16: midnight (birthday wishes) and early-morning presets.
export const SCHEDULE_PRESETS = [
  { label: 'In 1 hour', getTime: () => Date.now() + 60 * 60 * 1000 },
  { label: 'Tonight 8 PM', getTime: () => nextAt(20) },
  { label: '12:00 AM tonight', getTime: () => nextMidnight() },
  { label: 'Tomorrow 7 AM', getTime: () => tomorrowAt(7) },
  { label: 'Tomorrow 9 AM', getTime: () => tomorrowAt(9) },
];

export function ScheduleSendSheet({ initialText, initialScheduledFor, onConfirm, onDelete, onClose }: Props) {
  const isEditing = !!initialScheduledFor;
  const [text, setText] = useState(initialText);
  const defaultTime = initialScheduledFor || Date.now() + 60 * 60 * 1000;
  const [customValue, setCustomValue] = useState(() => toLocalInputValue(defaultTime));
  const [error, setError] = useState<string | null>(null);

  const commit = (scheduledFor: number) => {
    if (!text.trim()) { setError("Message can't be empty"); return; }
    if (scheduledFor <= Date.now()) { setError('Pick a time in the future'); return; }
    onConfirm(text.trim(), scheduledFor);
  };

  return (
    <div className="fixed inset-0 z-[10001] flex items-end justify-center">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
      />
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        className="relative w-full max-w-md bg-[#0F0F16] border-t border-white/10 rounded-t-3xl px-5 pt-4 pb-8 max-h-[85vh] overflow-y-auto"
      >
        <div className="w-10 h-1 rounded-full bg-white/15 mx-auto mb-4" />
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-white font-bold text-lg flex items-center gap-2">
            <Clock className="w-4 h-4 text-neon-purple" /> {isEditing ? 'Edit Scheduled Message' : 'Schedule Message'}
          </h2>
          <button aria-label="Close" onClick={onClose} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center">
            <X className="w-4 h-4 text-white/70" />
          </button>
        </div>

        <textarea
          value={text}
          onChange={e => setText(e.target.value)}
          rows={3}
          className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-neon-purple/60 resize-none mb-4"
        />

        <div className="flex gap-2 flex-wrap mb-4">
          {SCHEDULE_PRESETS.map(p => (
            <button
              key={p.label}
              onClick={() => commit(p.getTime())}
              className="min-h-[36px] px-3 py-1.5 rounded-full text-xs font-bold bg-white/5 text-gray-300 border border-transparent hover:border-neon-purple/40 hover:text-neon-purple transition-colors"
            >
              {p.label}
            </button>
          ))}
        </div>

        <label className="text-white/50 text-xs font-medium mb-1.5 block">Custom date &amp; time</label>
        <DateTimePicker
          label="Send at"
          value={customValue}
          min={toLocalInputValue(Date.now() + 60000)}
          onChange={v => setCustomValue(v)}
          className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-neon-purple/60 mb-2"
        />

        {error && <div className="text-red-400 text-xs font-medium mb-2">{error}</div>}

        {/* CON-I17: say plainly when a scheduled message actually goes out. */}
        <p className="text-white/55 text-xs leading-snug mb-2" data-testid="schedule-open-note">
          Scheduled messages send from this device while Skrim is open on this chat. If you're away at that time, it sends the next time you open this chat.
        </p>

        <div className="flex gap-2 mt-2">
          {isEditing && onDelete && (
            <button aria-label="Delete"
              onClick={onDelete}
              className="w-11 h-11 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => {
              const t = new Date(customValue).getTime();
              if (isNaN(t)) { setError('Pick a valid time'); return; }
              commit(t);
            }}
            className="flex-1 py-3 rounded-xl bg-gradient-to-r from-neon-purple-2 to-neon-purple text-white text-sm font-bold"
          >
            {isEditing ? 'Save Changes' : 'Schedule'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
