/**
 * The play panel under the Truth or Dare room:
 * - CHOOSE: two big buttons (your turn) or "X is choosing…";
 * - TRUTH (solo): the question + "Answered" / chicken out;
 * - DARE (solo): the mini challenge (tap / memory / quick-fire / reaction /
 *   scramble) with its own timer;
 * - DO / VOTE (friends): the prompt; the player taps Done or chickens out;
 *   everyone else votes 👍/👎;
 * - RESULT: what happened.
 */
import { motion } from 'motion/react';
import type { Challenge, State } from '../../lib/truthdare/engine';
import { FRIEND_SKIPS } from '../../lib/truthdare/engine';

interface Props {
  s: State; me: number; avatars: string[]; busy?: boolean;
  onChoose: (kind: 'T' | 'D') => void;
  onDone: () => void;
  onChicken: () => void;
  onVote?: (yes: boolean) => void;
  onTap?: () => void; onPick?: (i: number) => void; onLetter?: (i: number, undo?: boolean) => void;
  /** Round 11 (GAM-I10) */
  onGotIt?: () => void; onSkip?: () => void;
}

export function TodPanel({ s, me, avatars, busy, onChoose, onDone, onChicken, onVote, onTap, onPick, onLetter, onGotIt, onSkip }: Props) {
  const name = (i: number) => (i === me && !s.cfg.friends ? 'You' : s.players[i]?.name ?? '');
  const mine = s.who === me;
  const left = Math.max(0, s.limit - Math.max(0, s.t));
  const timed = s.phase === 'choose' || s.phase === 'truth' || s.phase === 'do' || s.phase === 'vote';
  const skipsLeft = s.cfg.friends ? s.players[me]?.skipsLeft ?? 0 : s.skips;
  const last = [...s.events].reverse().find((e) => e.k === 'result') as Extract<State['events'][number], { k: 'result' }> | undefined;

  return (
    <div className="w-full max-w-[640px] mt-3 px-1">
      {timed && (
        <div className="flex items-center gap-2 mb-2">
          <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
            <div className={`h-full rounded-full transition-[width] duration-100 ${left / s.limit < 0.25 ? 'bg-red-400' : 'bg-emerald-400'}`} style={{ width: `${(left / s.limit) * 100}%` }} />
          </div>
          <span className="text-sm font-black tabular-nums w-8 text-right text-white">{Math.ceil(left)}</span>
        </div>
      )}

      {s.phase === 'spin' && <p className="text-center text-white/70 font-black py-4">🍾 Spinning the bottle…</p>}

      {s.phase === 'choose' && (mine ? (
        <div className="grid grid-cols-2 gap-3">
          <motion.button whileTap={{ scale: 0.93 }} disabled={busy} onClick={() => onChoose('T')} className="py-6 rounded-3xl font-black text-xl text-white bg-gradient-to-br from-sky-500 to-indigo-600 border-b-4 border-indigo-900 shadow-lg">💬 TRUTH{!s.cfg.friends && <span className="block text-[11px] font-bold opacity-80">+40 · safe</span>}</motion.button>
          <motion.button whileTap={{ scale: 0.93 }} disabled={busy} onClick={() => onChoose('D')} className="py-6 rounded-3xl font-black text-xl text-white bg-gradient-to-br from-orange-500 to-red-600 border-b-4 border-red-900 shadow-lg">🔥 DARE{!s.cfg.friends && <span className="block text-[11px] font-bold opacity-80">+100–150 · a challenge</span>}</motion.button>
        </div>
      ) : <p className="text-center text-white font-black py-4">{avatars[s.who]} {name(s.who)} is choosing…</p>)}

      {s.phase === 'truth' && mine && (
        <div className="flex flex-col gap-2">
          <p className="text-white/60 text-xs text-center">Say your answer out loud (or type it to yourself) — then tap Answered.</p>
          <div className="flex gap-2">
            <button disabled={busy} onClick={onDone} className="flex-1 py-3.5 rounded-2xl font-black text-black bg-gradient-to-r from-emerald-300 to-teal-400">✅ Answered</button>
            <button disabled={busy || skipsLeft <= 0} onClick={onChicken} className="px-4 py-3.5 rounded-2xl font-black text-white bg-white/10 disabled:opacity-30">🐔 Skip ×{skipsLeft}</button>
          </div>
        </div>
      )}

      {s.phase === 'dare' && s.ch && mine && (
        <div className="flex flex-col gap-2">
          <ChallengeView c={s.ch} onTap={onTap!} onPick={onPick!} onLetter={onLetter!} onGotIt={onGotIt} />
          {s.ch.t < 0 && <button disabled={busy || skipsLeft <= 0} onClick={onChicken} className="self-center px-4 py-2 rounded-xl text-xs font-black text-white/80 bg-white/10 disabled:opacity-30">🐔 Chicken out ×{skipsLeft} (−20)</button>}
        </div>
      )}

      {s.phase === 'do' && (mine ? (
        <div className="flex flex-col gap-2">
          <p className="text-white/70 text-xs text-center">{s.kind === 'D' ? 'Do it now — on the call or in the room.' : 'Answer out loud.'} Then tap Done and the others vote.</p>
          <div className="flex gap-2">
            <button disabled={busy} onClick={onDone} className="flex-1 py-3.5 rounded-2xl font-black text-black bg-gradient-to-r from-emerald-300 to-teal-400">✅ Done!</button>
            <button disabled={busy} onClick={onChicken} className="px-4 py-3.5 rounded-2xl font-black text-white bg-white/10">🐔 Chicken out{skipsLeft < FRIEND_SKIPS ? ` (${skipsLeft} left)` : ''}</button>
          </div>
        </div>
      ) : <p className="text-center text-white font-black py-3">👀 Watch {name(s.who)} {s.kind === 'D' ? 'do the dare' : 'answer'}…</p>)}

      {s.phase === 'vote' && (mine || s.votes[me] >= 0 ? (
        <p className="text-center text-white/80 font-black py-3">🗳️ Waiting for the votes… ({s.votes.filter((v) => v >= 0).length}/{s.players.filter((p, i) => !p.left && i !== s.who).length})</p>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-white font-black text-center">Did {name(s.who)} really do it?</p>
          <div className="grid grid-cols-2 gap-3">
            <button disabled={busy} onClick={() => onVote?.(true)} className="py-4 rounded-2xl font-black text-2xl bg-emerald-500/80 text-white">👍</button>
            <button disabled={busy} onClick={() => onVote?.(false)} className="py-4 rounded-2xl font-black text-2xl bg-red-500/80 text-white">👎</button>
          </div>
        </div>
      ))}

      {s.phase === 'result' && last && (
        <motion.div initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center py-3">
          <p className="text-2xl">{last.chicken ? '🐔' : last.ok ? (last.kind === 'D' ? '🔥' : '💬') : '💥'}</p>
          <p className="text-white font-black">
            {avatars[last.who]} {name(last.who)} {last.chicken ? 'chickened out' : last.ok ? (last.kind === 'D' ? 'did the dare!' : 'told the truth!') : last.kind === 'D' ? 'failed the dare' : 'ran out of time'}
            {last.gained ? <span className={last.gained > 0 ? 'text-amber-200' : 'text-red-300'}> {last.gained > 0 ? '+' : ''}{last.gained}</span> : null}
          </p>
          {last.yes !== undefined && <p className="text-white/60 text-xs">👍 {last.yes} · 👎 {last.no}</p>}
          {/* Round 11 (GAM-I10): the pause can be skipped. */}
          {onSkip && !s.cfg.friends && (
            <button onClick={onSkip} className="mt-2 min-h-11 px-5 rounded-full bg-white/10 text-white text-sm font-bold" data-testid="tod-skip">
              Next ({Math.max(1, Math.ceil(s.limit - s.t))}s) ›
            </button>
          )}
        </motion.div>
      )}
    </div>
  );
}

function ChallengeView({ c, onTap, onPick, onLetter, onGotIt }: { c: Challenge; onTap: () => void; onPick: (i: number) => void; onLetter: (i: number, undo?: boolean) => void; onGotIt?: () => void }) {
  if (c.t < 0) return <motion.p key={Math.ceil(-c.t)} initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center text-white text-5xl font-black py-6">{Math.ceil(-c.t)}</motion.p>;
  const left = Math.max(0, c.limit - c.t);
  const bar = <div className="h-2 rounded-full bg-white/10 overflow-hidden mb-2"><div className={`h-full ${left / c.limit < 0.3 ? 'bg-red-400' : 'bg-orange-400'}`} style={{ width: `${(left / c.limit) * 100}%` }} /></div>;
  if (c.done) return <p className={`text-center font-black text-xl py-6 ${c.ok ? 'text-emerald-300' : 'text-red-300'}`}>{c.ok ? '🎉 Done!' : c.early ? '🚦 Too early!' : '⏰ Missed it!'}</p>;
  if (c.type === 'spot') {
    const grid = c.grids![c.gi!], cols = grid.length === 9 ? 'grid-cols-3' : 'grid-cols-4';
    return (
      <div>{bar}
        <p className="text-center text-white/70 text-xs mb-1">Tap the one that's different · {c.gi! + 1}/{c.grids!.length}</p>
        <div className={`grid ${cols} gap-2 mt-1`} data-testid="tod-spot">{grid.map((e, i) => <button key={`${c.gi}-${i}`} onClick={() => onPick(i)} className="py-3 rounded-2xl bg-white/10 text-3xl active:scale-90 select-none touch-manipulation">{e}</button>)}</div>
      </div>
    );
  }
  if (c.type === 'reaction') {
    const green = c.t >= c.greenAt!;
    return (
      <div>
        <p className="text-white/70 text-xs text-center mb-2">Tap when it turns GREEN · {c.times!.length}/{c.rounds} · under {c.maxMs} ms</p>
        <button onPointerDown={(e) => { e.preventDefault(); onTap(); }} className={`w-full py-14 rounded-full font-black text-2xl text-white select-none touch-manipulation transition-colors ${green ? 'bg-emerald-500' : 'bg-red-600'}`}>{green ? 'TAP!' : 'wait…'}</button>
        {c.times!.length > 0 && <p className="text-center text-white/60 text-xs mt-1">{c.times!.map((t) => `${t} ms`).join(' · ')}</p>}
      </div>
    );
  }
  if (c.type === 'memory') {
    const showing = c.t < c.showFor!;
    return (
      <div>{!showing && bar}
        {showing ? (
          <div className="text-center py-4"><p className="text-white/70 text-xs mb-2">Remember this row!</p><p className="text-4xl tracking-wider">{c.seq!.join(' ')}</p>
            {/* Round 11 (GAM-I10): the row stays until you're ready. */}
            {c.hold && onGotIt && c.t >= 0 && <button onClick={onGotIt} className="mt-3 min-h-11 px-6 rounded-full bg-white text-black font-black text-sm" data-testid="tod-got-it">Got it</button>}
          </div>
        ) : (
          <>
            <p className="text-center text-white/70 text-xs mb-1">Tap them in order · {c.picks!.length}/{c.seq!.length}</p>
            <p className="text-center text-2xl min-h-[36px]">{c.picks!.map((i) => c.options![i]).join(' ')}</p>
            <div className="grid grid-cols-4 gap-2 mt-2">{c.options!.map((e, i) => <button key={i} onClick={() => onPick(i)} className="py-3 rounded-2xl bg-white/10 text-3xl active:scale-90">{e}</button>)}</div>
          </>
        )}
      </div>
    );
  }
  if (c.type === 'quick') {
    const q = c.qs![c.qi!];
    return (
      <div>{bar}
        <p className="text-center text-white/60 text-xs">{c.qi! + 1} / {c.qs!.length}</p>
        <p className="text-center text-white font-black text-2xl my-2">{q.q}</p>
        <div className="grid grid-cols-2 gap-2">{q.opts.map((o, i) => <button key={`${c.qi}-${i}`} onClick={() => onPick(i)} className="py-4 rounded-2xl bg-white text-gray-900 font-black text-2xl active:scale-95">{o}</button>)}</div>
      </div>
    );
  }
  // scramble
  return (
    <div>{bar}
      <p className="text-center text-white/70 text-xs mb-1">Rebuild the word</p>
      <div className="flex justify-center gap-1 mb-3 flex-wrap">{c.word!.split('').map((_, k) => { const ti = c.slots![k]; return <button key={k} onClick={() => ti != null && onLetter(ti, true)} className={`w-9 h-11 rounded-lg font-black text-lg ${ti != null ? 'bg-white text-black' : 'bg-white/10'}`}>{ti != null ? c.letters![ti] : ''}</button>; })}</div>
      <div className="flex justify-center gap-1.5 flex-wrap">{c.letters!.map((l, i) => <button key={i} disabled={c.slots!.includes(i)} onClick={() => onLetter(i)} className="w-10 h-11 rounded-xl font-black text-lg bg-gradient-to-b from-amber-200 to-amber-400 text-black border-b-4 border-amber-700 disabled:opacity-10">{l}</button>)}</div>
    </div>
  );
}
