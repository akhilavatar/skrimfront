/**
 * The spelling board under the stage: the timer bar, the hint line, answer
 * slots (one row per word) and the letter tiles. Solo games drive the
 * engine's tiles (`State.slots`); friends rooms keep their own tiles on the
 * phone and only send the finished word (`local` mode).
 */
import { motion, AnimatePresence } from 'motion/react';
import { Shuffle, Delete, Flag } from 'lucide-react';
import type { State } from '../../lib/emoji/engine';
import { current, wordLengths } from '../../lib/emoji/engine';

export interface TileView { order: number[]; slots: number[]; fixed: boolean[]; gone: boolean[] }
interface Props {
  s: State;
  view: TileView;               // the tiles to draw (engine's own or the phone's in friends rooms)
  catLabel: string;
  hint: string | null;          // hint line to show (null = hidden)
  wrongPulse: number;           // bump to shake the slots
  done: boolean;                // you already solved this one
  onTile: (i: number) => void;
  onSlot: (slot: number) => void;
  onShuffle: () => void;
  onClear: () => void;
  lifelines?: { hints: number; reveals: number; removes: number; canHint: boolean; onHint: () => void; onLetter: () => void; onDecoys: () => void; onGiveUp: () => void };
}

export function TileBoard({ s, view, catLabel, hint, wrongPulse, done, onTile, onSlot, onShuffle, onClear, lifelines }: Props) {
  const p = current(s);
  if (!p) return null;
  const words = wordLengths(p.a);
  const left = Math.max(0, s.limit - Math.max(0, s.t));
  const frac = s.limit ? left / s.limit : 0;
  const asking = s.phase === 'ask';
  let k = 0;
  const rows = words.map((len) => { const r = Array.from({ length: len }, () => k++); return r; });
  const slotSize = Math.max(...words) > 10 ? 'w-7 h-9 text-base' : 'w-9 h-11 text-lg';
  return (
    <div className="w-full max-w-[640px] mt-3 px-1">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-[11px] font-bold text-white/60 shrink-0">{catLabel}</span>
        <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
          <div className={`h-full rounded-full transition-[width] duration-100 ${frac < 0.25 ? 'bg-red-400' : frac < 0.5 ? 'bg-amber-300' : 'bg-emerald-400'}`} style={{ width: `${asking ? frac * 100 : 0}%` }} />
        </div>
        <span className={`text-sm font-black tabular-nums w-8 text-right ${frac < 0.25 && asking ? 'text-red-300' : 'text-white'}`}>{asking ? Math.ceil(left) : '–'}</span>
      </div>
      <AnimatePresence>
        {hint && asking && (
          <motion.p initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-center text-amber-200 text-sm font-bold mb-2">💡 {hint}</motion.p>
        )}
      </AnimatePresence>
      <motion.div key={wrongPulse} animate={wrongPulse ? { x: [0, -10, 10, -6, 6, 0] } : {}} transition={{ duration: 0.4 }} className="flex flex-col items-center gap-1.5 mb-3">
        {rows.map((r, ri) => (
          <div key={ri} className="flex gap-1 flex-wrap justify-center">
            {r.map((slot) => {
              const ti = view.slots[slot];
              const ch = !asking ? p.a.replace(/ /g, '')[slot] : ti >= 0 ? p.tiles[ti] : '';
              return (
                <button key={slot} onClick={() => onSlot(slot)} disabled={!asking || view.fixed[slot] || done}
                  className={`${slotSize} rounded-lg font-black flex items-center justify-center border-b-4 transition
                    ${!asking ? 'bg-emerald-400/90 text-black border-emerald-700' : view.fixed[slot] ? 'bg-sky-300 text-black border-sky-600' : ti >= 0 ? 'bg-white text-black border-gray-400' : 'bg-white/10 border-white/20 text-white'}`}>
                  {ch}
                </button>
              );
            })}
          </div>
        ))}
      </motion.div>
      {done && asking ? (
        <p className="text-center text-emerald-300 font-black text-sm mb-2">✅ Solved! Waiting for the others…</p>
      ) : (
        <div className="flex flex-wrap justify-center gap-1.5 mb-3">
          {view.order.map((ti) => {
            const used = view.slots.includes(ti), gone = view.gone[ti];
            return (
              <motion.button key={ti} layout onClick={() => onTile(ti)} disabled={!asking || used || gone}
                whileTap={{ scale: 0.85 }}
                className={`w-10 h-11 rounded-xl font-black text-lg border-b-4 transition
                  ${gone ? 'opacity-0 pointer-events-none' : used ? 'bg-white/5 border-white/5 text-white/10' : 'bg-gradient-to-b from-amber-200 to-amber-400 text-black border-amber-700 shadow-md'}`}>
                {p.tiles[ti]}
              </motion.button>
            );
          })}
        </div>
      )}
      {asking && !done && (
        <div className="flex flex-wrap justify-center gap-1.5">
          <button onClick={onShuffle} className="px-3 py-2 rounded-xl bg-white/10 text-white text-xs font-bold flex items-center gap-1"><Shuffle className="w-3.5 h-3.5" /> Shuffle</button>
          <button onClick={onClear} className="px-3 py-2 rounded-xl bg-white/10 text-white text-xs font-bold flex items-center gap-1"><Delete className="w-3.5 h-3.5" /> Clear</button>
          {lifelines && (
            <>
              <button onClick={lifelines.onHint} disabled={!lifelines.canHint} className="px-3 py-2 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-100 text-xs font-bold disabled:opacity-30">💡 Hint ×{lifelines.hints}</button>
              {lifelines.reveals > 0 && <button onClick={lifelines.onLetter} className="px-3 py-2 rounded-xl bg-sky-400/20 border border-sky-300/40 text-sky-100 text-xs font-bold">🔠 Letter ×{lifelines.reveals}</button>}
              {lifelines.removes > 0 && <button onClick={lifelines.onDecoys} className="px-3 py-2 rounded-xl bg-fuchsia-400/20 border border-fuchsia-300/40 text-fuchsia-100 text-xs font-bold">🧹 Decoys ×{lifelines.removes}</button>}
              <button onClick={lifelines.onGiveUp} className="px-3 py-2 rounded-xl bg-white/5 text-white/60 text-xs font-bold flex items-center gap-1"><Flag className="w-3.5 h-3.5" /> Give up</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
