/**
 * The play panel under the Bluff Quiz table: the timer, then
 * - WRITE: type a bluff (or tap one of the suggestions), "Bluff it!";
 * - VOTE: the cards as big buttons (your own bluff can't be picked; removed
 *   fakes fade), lifelines in solo;
 * - REVEAL: every card with who wrote it and who fell for it.
 */
import { useState } from 'react';
import { motion } from 'motion/react';
import type { State } from '../../lib/bluff/engine';
import { current, MAX_ANSWER } from '../../lib/bluff/engine';

interface Props {
  s: State;
  me: number;
  avatars: string[];
  catLabel: string;
  message: string;           // e.g. "That's the real answer — write a fake!"
  busy?: boolean;
  onBluff: (text: string, typed: boolean) => void;
  onVote: (card: number) => void;
  lifelines?: { elims: number; halves: number; onElim: () => void; onHalf: () => void };
}

export function BluffPanel({ s, me, avatars, catLabel, message, busy, onBluff, onVote, lifelines }: Props) {
  const [text, setText] = useState('');
  const q = current(s);
  if (!q) return null;
  const mine = s.players[me];
  const left = Math.max(0, s.limit - Math.max(0, s.t));
  const frac = s.limit ? left / s.limit : 0;
  const timed = s.phase === 'write' || s.phase === 'vote';
  const name = (i: number) => (i === me && !s.cfg.friends ? 'You' : s.players[i]?.name ?? '?');
  const send = (t: string, typed: boolean) => { if (!t.trim() || busy) return; onBluff(t, typed); setText(''); };

  return (
    <div className="w-full max-w-[640px] mt-3 px-1">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-[11px] font-bold text-white/60 shrink-0">{catLabel}{q.strange ? ' · 🤯 strange but true' : ''}</span>
        <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
          <div className={`h-full rounded-full transition-[width] duration-100 ${frac < 0.25 ? 'bg-red-400' : frac < 0.5 ? 'bg-amber-300' : 'bg-emerald-400'}`} style={{ width: `${timed ? frac * 100 : 0}%` }} />
        </div>
        <span className={`text-sm font-black tabular-nums w-8 text-right ${frac < 0.25 && timed ? 'text-red-300' : 'text-white'}`}>{timed && s.t >= 0 ? Math.ceil(left) : '–'}</span>
      </div>

      {s.phase === 'write' && (mine?.bluff == null ? (
        <div className="rounded-2xl bg-white/5 border border-white/10 p-3">
          <p className="text-white font-black text-sm mb-2">✍️ Write a fake answer that sounds real</p>
          <form onSubmit={(e) => { e.preventDefault(); send(text, true); }} className="flex gap-2">
            <input value={text} onChange={(e) => setText(e.target.value.slice(0, MAX_ANSWER))} maxLength={MAX_ANSWER} disabled={s.t < 0} placeholder="Your bluff…" autoComplete="off"
              className="flex-1 min-w-0 px-3 py-3 rounded-xl bg-black/40 border border-white/15 text-white font-bold outline-none focus:border-amber-300" />
            <button type="submit" disabled={!text.trim() || s.t < 0 || busy} className="px-4 rounded-xl font-black text-black bg-gradient-to-r from-amber-300 to-orange-400 disabled:opacity-40">Bluff it!</button>
          </form>
          {message && <p className="text-red-300 text-xs font-bold mt-1.5">{message}</p>}
          {s.ideas.length > 0 && (
            <div className="mt-2">
              <p className="text-white/50 text-[11px] mb-1">No idea? Play one of these (typed bluffs score ×1.5):</p>
              <div className="flex flex-wrap gap-1.5">
                {s.ideas.map((x) => <button key={x} disabled={s.t < 0 || busy} onClick={() => send(x, false)} className="px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-white text-xs font-bold disabled:opacity-40">{x}</button>)}
              </div>
            </div>
          )}
        </div>
      ) : (
        <p className="text-center text-emerald-300 font-black text-sm py-3">✅ Your bluff: “{mine.bluff}” — waiting for the others…</p>
      ))}

      {s.phase === 'vote' && (
        <div>
          <p className="text-white font-black text-sm mb-2 text-center">{mine?.vote >= 0 ? '🗳️ Locked in — waiting for the others…' : '🕵️ Which one is TRUE?'}</p>
          <div className="grid grid-cols-2 gap-2">
            {s.cards.map((c, k) => {
              const own = c.by.includes(me), gone = s.gone[k] && !s.cfg.friends, picked = mine?.vote === k;
              return (
                <motion.button key={k} initial={{ y: 20, opacity: 0, rotate: -4 }} animate={{ y: 0, opacity: gone ? 0.25 : 1, rotate: 0 }} transition={{ delay: k * 0.06, type: 'spring', damping: 14 }}
                  whileTap={{ scale: 0.94 }} disabled={own || gone || (mine?.vote ?? -1) >= 0 || busy} onClick={() => onVote(k)}
                  className={`min-h-[58px] px-2 py-2 rounded-2xl font-black text-[15px] leading-tight border-b-4 transition
                    ${picked ? 'bg-sky-300 text-black border-sky-600' : own ? 'bg-amber-200/20 text-amber-100 border-amber-300/30' : 'bg-white text-gray-900 border-gray-400'}`}>
                  {c.text}{own && <span className="block text-[10px] font-bold">your bluff</span>}
                </motion.button>
              );
            })}
          </div>
          {lifelines && mine?.vote < 0 && (
            <div className="flex justify-center gap-2 mt-2.5">
              <button onClick={lifelines.onElim} disabled={lifelines.elims <= 0} className="px-3 py-2 rounded-xl bg-sky-400/20 border border-sky-300/40 text-sky-100 text-xs font-bold disabled:opacity-30">🔍 Remove a fake ×{lifelines.elims}</button>
              {lifelines.halves > 0 && <button onClick={lifelines.onHalf} className="px-3 py-2 rounded-xl bg-fuchsia-400/20 border border-fuchsia-300/40 text-fuchsia-100 text-xs font-bold">✂️ Half the fakes ×{lifelines.halves}</button>}
            </div>
          )}
        </div>
      )}

      {s.phase === 'reveal' && (
        <div className="flex flex-col gap-1.5">
          {s.cards.map((c, k) => {
            const voters = s.players.map((p, i) => (p.vote === k ? i : -1)).filter((i) => i >= 0);
            if (!c.truth && !voters.length && c.house) return null;
            return (
              <motion.div key={k} initial={{ x: -20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.2 + k * 0.12 }}
                className={`rounded-2xl px-3 py-2 border ${c.truth ? 'bg-emerald-500/25 border-emerald-300' : 'bg-white/5 border-white/10'}`}>
                <div className="flex items-center gap-2">
                  <span className="font-black text-white flex-1">{c.truth ? '✅ ' : ''}{c.text}</span>
                  <span className="text-[11px] font-bold text-white/60">{c.truth ? 'TRUE' : c.house ? 'house fake' : `by ${c.by.map(name).join(', ')} 😈`}</span>
                </div>
                {voters.length > 0 && <p className="text-[12px] text-white/75 mt-0.5">{voters.map((i) => `${avatars[i] ?? '🙂'} ${name(i)}`).join('  ')} {c.truth ? 'found it' : 'fell for it'}</p>}
              </motion.div>
            );
          })}
          {mine && <p className="text-center text-amber-200 font-black text-sm mt-1">{mine.gained > 0 ? `You got +${mine.gained}` : mine.vote < 0 ? 'You didn\'t vote' : 'No points this round'}</p>}
        </div>
      )}
    </div>
  );
}
