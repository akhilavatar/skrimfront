import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { getLive } from '../../lib/creatorAnalyticsApi';
import { DatePicker, TimePicker } from '../ui/SkrimDatePicker';

interface LiveTabProps {
  onBoostNextStream: () => void;
}


const SHOW_SCHEDULE_STREAM = false;

export function LiveTab({ onBoostNextStream }: LiveTabProps) {
  const [loading, setLoading] = useState(true);
  const [scheduleOpen, setScheduleOpen] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        // Always resolves to {available: false} today — no past-livestream-
        // session table exists anywhere in skrimchat-signaling (see
        // creatorAnalyticsService.ts's getCreatorLiveStats doc comment).
        // Called anyway (rather than skipped) so a future real
        // implementation is picked up automatically without a client change.
        await getLive();
      } catch (err) {
        console.warn('Creator live-stats fetch failed:', err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center text-center py-24 px-6">
        <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-neon-pink animate-spin mb-4" />
        <p className="text-sm text-gray-500 font-mono tracking-wider">RETRIEVING LIVE STREAM STATS...</p>
      </div>
    );
  }

  return (
    <div className="p-4 flex flex-col gap-6">
      <div className="flex flex-col items-center justify-center text-center py-16 px-6 bg-skrim-surface rounded-2xl border border-white/5">
        <span className="text-5xl mb-4">📡</span>
        <h3 className="text-lg font-bold text-white mb-1">Live analytics aren't tracked yet</h3>
        <p className="text-sm text-gray-500 max-w-xs">
          Skrim doesn't yet record past-stream stats (viewers, gifts, duration) anywhere — so there's nothing real to show here. This will fill in once that's built.
        </p>
      </div>

      {/* CRT-B02: scheduling only set local state (even for past dates) and
          was lost on reload; nobody was told. Hidden until it's saved for real. */}
      {SHOW_SCHEDULE_STREAM && (
        <button
          onClick={() => setScheduleOpen(true)}
          className="w-full py-3.5 bg-skrim-surface border border-white/10 text-white font-bold rounded-xl text-sm"
        >
          Schedule a Live Stream →
        </button>
      )}

      <AnimatePresence>
        {SHOW_SCHEDULE_STREAM && scheduleOpen && <ScheduleModal onClose={() => setScheduleOpen(false)} />}
      </AnimatePresence>
    </div>
  );
}

function ScheduleModal({ onClose }: { onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [scheduled, setScheduled] = useState(false);

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[200] bg-black/70" />
      <motion.div
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="sheet-panel w-full fixed bottom-0 inset-x-0 z-[210] bg-skrim-surface-3 rounded-t-3xl border-t border-white/10 p-6 pb-safe-bottom"
      >
        {!scheduled ? (
          <>
            <h3 className="text-lg font-bold text-white mb-4">Schedule a Live Stream</h3>
            <div className="flex flex-col gap-3 mb-5">
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Stream title" className="bg-skrim-bg border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none" />
              <div className="flex gap-3">
                <DatePicker label="Date" value={date} onChange={(v) => setDate(v)} className="flex-1 bg-skrim-bg border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none" />
                <TimePicker label="Time" placeholder="Time" value={time} onChange={(v) => setTime(v)} className="flex-1 bg-skrim-bg border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none" />
              </div>
            </div>
            <button
              disabled={!title || !date || !time}
              onClick={() => setScheduled(true)}
              className={`w-full py-3.5 rounded-xl font-bold text-sm ${title && date && time ? 'bg-neon-purple text-white' : 'bg-white/5 text-white/30'}`}
            >
              Schedule Stream
            </button>
          </>
        ) : (
          <div className="text-center py-4">
            <span className="text-4xl mb-3 block">Done</span>
            <h3 className="text-lg font-bold text-white mb-1">Stream scheduled!</h3>
            <p className="text-sm text-gray-400 mb-5">"{title}" on {date} at {time}</p>
            <button onClick={onClose} className="w-full py-3 bg-white/10 text-white font-bold rounded-xl text-sm">Done</button>
          </div>
        )}
      </motion.div>
    </>
  );
}
