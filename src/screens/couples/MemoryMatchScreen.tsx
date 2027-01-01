import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { CouplesGameShell, type CouplesGameApi } from '../../components/couplesGames/CouplesGameShell';
import { sfx } from '../../lib/truthdare/ui';
import { applyMem, memWinner, newMem, parseMemMove, MEMORY_QUESTIONS, type MemMove, type MemState } from '../../lib/couplesGames/memory';

/**
 * Couples round 4: Memory Match from Skrim. Take turns flipping two cards;
 * a pair is yours (and you go again), but first your partner answers a sweet
 * couples question. Most pairs wins. One phone, or online with your partner
 * (the rules are lib/couplesGames/memory.ts, so both phones agree).
 */
export default function MemoryMatchScreen() {
  return (
    <CouplesGameShell skrimId="memory" title="Memory Match" emoji="🃏" blurb="Flip cards to find pairs. Every pair you find, your partner answers a sweet question.">
      {(api) => <MemoryMatch api={api} />}
    </CouplesGameShell>
  );
}

const COLORS = ['#ec4899', '#8b5cf6'];

function MemoryMatch({ api }: { api: CouplesGameApi }) {
  const online = api.mode === 'online';
  const me = api.seat, them: 0 | 1 = me === 0 ? 1 : 0;
  const [s, setS] = useState<MemState>(newMem);
  const [busy, setBusy] = useState(false);
  const [hideMiss, setHideMiss] = useState(false);
  const names = api.names;

  useEffect(() => {
    if (!online) return;
    return api.onMove((raw) => { const m = parseMemMove(raw); if (m) setS((prev) => applyMem(prev, m, them)); });
  }, [online, api.onMove, them]);

  const act = async (m: MemMove) => {
    if (busy) return;
    if (!online) { setS((prev) => applyMem(prev, m, null)); return; }
    setBusy(true);
    const ok = await api.send(m);
    setBusy(false);
    if (ok) setS((prev) => applyMem(prev, m, me));
  };

  // A missed pair stays visible for a moment, then shows face down (the next flip turns it over for good).
  useEffect(() => {
    setHideMiss(false);
    if (s.open.length < 2) return;
    const t = window.setTimeout(() => setHideMiss(true), 1300);
    return () => window.clearTimeout(t);
  }, [s.open]);

  // sounds and confetti for what just happened (on both phones)
  const prev = useRef<MemState>(s);
  useEffect(() => {
    const p = prev.current; prev.current = s;
    if (s.r !== p.r) return;
    if (s.pairs[0] + s.pairs[1] > p.pairs[0] + p.pairs[1]) { sfx.play('star'); confetti({ particleCount: 40, spread: 60, origin: { y: 0.6 } }); }
    else if (s.open.length === 2 && p.open.length < 2) sfx.play('hop');
    else if (s.open.length > p.open.length) sfx.play('tap');
    if (s.phase === 'over' && p.phase !== 'over') { sfx.play('win'); confetti({ particleCount: 150, spread: 100, origin: { y: 0.6 } }); }
  }, [s]);

  if (s.phase === 'setup') {
    if (online && me === 1) return <Centre><p className="text-4xl">🃏</p><p className="font-black mt-2">Waiting for {names[them]} to deal the cards…</p></Centre>;
    return (
      <Centre>
        <p className="text-5xl">🃏</p>
        <p className="text-xl font-black mt-2">Memory Match</p>
        <p className="text-sm text-gray-300 mt-1 max-w-xs">Take turns flipping two cards. Find a pair and it's yours, and your partner answers a sweet question. Most pairs wins.</p>
        <button type="button" disabled={busy} onClick={() => void act({ t: 'start', r: s.r + 1, seed: Math.floor(Math.random() * 2 ** 31) })} className="mt-5 min-h-14 px-10 rounded-2xl bg-pink-500 font-black text-lg disabled:opacity-50">Deal the cards</button>
      </Centre>
    );
  }

  const myTurn = s.phase === 'play' && (!online || s.turn === me) && !busy;
  const iAnswer = s.phase === 'question' && (!online || s.turn !== me);
  const answerer: 0 | 1 = s.turn === 0 ? 1 : 0;

  return (
    <div className="px-4 py-4 max-w-md mx-auto">
      <div className="flex justify-center gap-2 mb-3" data-testid="mem-scores">
        {[0, 1].map((i) => (
          <div key={i} className={`flex items-center gap-1.5 rounded-full px-3 py-1 border text-xs font-bold ${s.turn === i && s.phase !== 'over' ? 'border-amber-300 bg-amber-400/15' : 'border-white/10 bg-white/5'}`}>
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[i] }} />
            <span className="max-w-[90px] truncate">{names[i]}</span>
            <span className="text-amber-200 font-black">{s.pairs[i]} {s.pairs[i] === 1 ? 'pair' : 'pairs'}</span>
          </div>
        ))}
      </div>
      {s.phase === 'play' && <p className="text-center text-sm font-bold mb-3">{myTurn ? (online ? 'Your turn: flip two cards' : `${names[s.turn]}'s turn: flip two cards`) : `${names[s.turn]}'s turn…`}</p>}

      <div className="grid grid-cols-4 gap-2" data-testid="mem-grid">
        {s.cards.map((c, i) => {
          const owner = s.owner[i];
          const up = owner !== null || (s.open.includes(i) && !(s.open.length === 2 && hideMiss));
          return (
            <button key={`${s.r}-${i}`} type="button" disabled={!myTurn || owner !== null} onClick={() => void act({ t: 'flip', r: s.r, i })}
              aria-label={up ? c : 'Face-down card'} className="aspect-square [perspective:600px]">
              <motion.div animate={{ rotateY: up ? 180 : 0 }} transition={{ duration: 0.35 }} className="relative w-full h-full [transform-style:preserve-3d]">
                <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-pink-500 to-purple-700 border-2 border-white/20 flex items-center justify-center text-2xl [backface-visibility:hidden]">💗</div>
                <div className="absolute inset-0 rounded-2xl bg-white flex items-center justify-center text-4xl [backface-visibility:hidden] [transform:rotateY(180deg)]"
                  style={owner !== null ? { boxShadow: `0 0 0 3px ${COLORS[owner]}` } : undefined}>{c}</div>
              </motion.div>
            </button>
          );
        })}
      </div>

      <AnimatePresence>
        {s.phase === 'question' && s.question !== null && (
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 rounded-3xl bg-gradient-to-br from-rose-500 to-fuchsia-700 p-5 text-center shadow-2xl" data-testid="mem-question">
            <p className="text-xs font-black tracking-widest opacity-80">{names[s.turn]} found a pair! 💞</p>
            <p className="text-sm mt-2 opacity-90">{names[answerer]}, answer this:</p>
            <p className="text-xl font-black mt-1">{MEMORY_QUESTIONS[s.question]}</p>
            {iAnswer ? (
              <button type="button" disabled={busy} onClick={() => void act({ t: 'answered', r: s.r })} className="mt-4 w-full min-h-12 rounded-2xl bg-white text-black font-black disabled:opacity-50">Answered ✓</button>
            ) : <p className="mt-4 text-sm opacity-90">Waiting for {names[answerer]} to answer…</p>}
          </motion.div>
        )}
        {s.phase === 'over' && (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="mt-5 text-center" data-testid="mem-over">
            <p className="text-5xl">🏆</p>
            <p className="text-2xl font-black mt-1">{memWinner(s) === null ? "It's a tie!" : `${names[memWinner(s)!]} ${names[memWinner(s)!] === 'You' ? 'win' : 'wins'}!`}</p>
            <p className="text-sm text-gray-300">{s.pairs[0]} – {s.pairs[1]}</p>
            {!online || me === 0 ? (
              <button type="button" disabled={busy || api.partnerGone} onClick={() => void act({ t: 'start', r: s.r + 1, seed: Math.floor(Math.random() * 2 ** 31) })} className="mt-4 w-full min-h-12 rounded-2xl bg-pink-500 font-black disabled:opacity-50">Play again</button>
            ) : <p className="mt-4 text-sm text-gray-300">{names[them]} can deal another game.</p>}
          </motion.div>
        )}
      </AnimatePresence>
      {api.partnerGone && <p className="mt-4 text-center text-xs text-amber-200">{names[them]} left the game.</p>}
    </div>
  );
}

function Centre({ children }: { children: ReactNode }) {
  return <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-6">{children}</div>;
}
