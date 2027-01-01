import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { CouplesGameShell, type CouplesGameApi } from '../../components/couplesGames/CouplesGameShell';
import { TodWheel } from '../../components/truthdare/TodWheel';
import { SPICY_DECK } from '../../constants/truthOrDarePacks';
import { loadBank } from '../../lib/truthdare/loadBank';
import { sfx } from '../../lib/truthdare/ui';
import { DOUBLE_AFTER, PARTY_POINTS, WIN_AT, ranking } from '../../lib/truthdare/partyScore';
import { applyCtd, makeSpin, newCtd, parseCtdMove, pickPrompt, type CtdKind, type CtdMove, type CtdPack, type CtdState } from '../../lib/couplesGames/truthdare';

/**
 * Couples round 4: Truth or Dare for two, from the Couples tab. Together on
 * one phone, or online with your partner invited from a chat: both phones
 * show the same 3D wheel, the same card and the same scores (the rules are
 * lib/couplesGames/truthdare.ts). Packs: Couples (the bank's Couples pack)
 * or Spicy (18+, flirty, never explicit). The Couples tab is 18+ only.
 */
export default function CouplesTruthDareScreen() {
  return (
    <CouplesGameShell skrimId="truthdare" title="Truth or Dare: Couples" emoji="💞" blurb="Spin the wheel, pick truth or dare, and race to 10 points. Couples or Spicy questions.">
      {(api) => <CouplesTruthDare api={api} />}
    </CouplesGameShell>
  );
}

const COLORS = ['#ec4899', '#8b5cf6'];
interface Decks { couples: { T: string[]; D: string[] }; spicy: { T: string[]; D: string[] } }

function CouplesTruthDare({ api }: { api: CouplesGameApi }) {
  const online = api.mode === 'online';
  const me = api.seat, them: 0 | 1 = me === 0 ? 1 : 0;
  const [decks, setDecks] = useState<Decks | null>(null);
  const [deckError, setDeckError] = useState(false);
  const [s, setS] = useState<CtdState>(newCtd);
  const [pack, setPack] = useState<CtdPack>('couples');
  const [landedId, setLandedId] = useState(0);
  const [busy, setBusy] = useState(false);
  const sRef = useRef(s); sRef.current = s;

  const fetchDecks = useCallback(() => {
    setDeckError(false);
    loadBank().then((bank) => {
      const c = bank.filter((p) => p.mode === 'couples');
      setDecks({ couples: { T: c.filter((p) => p.kind === 'T').map((p) => p.text), D: c.filter((p) => p.kind === 'D').map((p) => p.text) }, spicy: { T: SPICY_DECK.truths, D: SPICY_DECK.dares } });
    }).catch(() => setDeckError(true));
  }, []);
  useEffect(fetchDecks, [fetchDecks]);
  const size = useCallback((p: CtdPack, k: CtdKind) => (decks ? decks[p][k].length : 0), [decks]);

  // The partner's moves, once the questions are here (so a prompt number can be checked).
  useEffect(() => {
    if (!online || !decks) return;
    return api.onMove((raw) => {
      const m = parseCtdMove(raw);
      if (m) setS((prev) => applyCtd(prev, m, them, size));
    });
  }, [online, decks, api.onMove, them, size]);

  /** Play a move: on one phone straight away; online once it reached the server (then both phones have it). */
  const act = async (m: CtdMove) => {
    if (busy) return;
    if (!online) { setS((prev) => applyCtd(prev, m, null, size)); return; }
    setBusy(true);
    const ok = await api.send(m);
    setBusy(false);
    if (ok) setS((prev) => applyCtd(prev, m, me, size));
  };

  // sounds for what just happened (on both phones)
  const lastKey = useRef('');
  useEffect(() => {
    const key = `${s.r}/${s.phase}/${s.spin?.id ?? 0}/${s.scores.turns}`;
    if (key === lastKey.current) return;
    lastKey.current = key;
    if (s.phase === 'choose' && s.spin) sfx.play('dice');
    if (s.phase === 'spin' && s.last) sfx.play(s.last.gained < 0 ? 'mud' : s.last.usedDouble || s.last.earnedDouble ? 'six' : 'hop');
    if (s.phase === 'over') { sfx.play('win'); confetti({ particleCount: 150, spread: 100, origin: { y: 0.6 } }); }
  }, [s]);

  const names = api.names;
  const canSpin = s.phase === 'spin' && (!online || me === s.spinner) && !busy;
  const landed = s.phase !== 'choose' || !s.spin || landedId === s.spin.id;
  const myPick = s.who !== null && (!online || s.who === me);
  const text = s.kind !== null && s.prompt !== null && decks ? decks[s.pack][s.kind][s.prompt] : '';

  if (deckError) return <Centre><p className="font-bold">Couldn't load the questions.</p><button type="button" onClick={fetchDecks} className="mt-3 min-h-11 px-5 rounded-xl bg-white/10 font-bold">Try again</button></Centre>;
  if (!decks) return <Centre><p className="text-sm text-gray-300">Getting the questions…</p></Centre>;

  // ---- set up: pick the pack
  if (s.phase === 'setup') {
    if (online && me === 1) return <Centre><p className="text-4xl">💞</p><p className="font-black mt-2">{names[them]} is picking the questions…</p></Centre>;
    return (
      <div className="px-5 py-6 max-w-md mx-auto" data-testid="ctd-setup">
        <p className="text-lg font-black text-center">Which questions?</p>
        <div className="grid grid-cols-2 gap-3 mt-4">
          {(['couples', 'spicy'] as const).map((p) => (
            <button key={p} type="button" aria-pressed={pack === p} onClick={() => setPack(p)}
              className={`p-4 rounded-2xl border-2 flex flex-col items-center gap-1 ${pack === p ? 'border-pink-400 bg-pink-500/20' : 'border-white/10 bg-white/5'}`}>
              <span className="text-3xl">{p === 'couples' ? '💞' : '🌶️'}</span>
              <span className="font-black">{p === 'couples' ? 'Couples' : 'Spicy 18+'}</span>
              <span className="text-[11px] text-gray-300">{p === 'couples' ? 'Sweet and romantic' : 'Flirty and bold, never explicit'}</span>
            </button>
          ))}
        </div>
        <p className="text-[11px] text-gray-400 text-center mt-3">First to {WIN_AT} wins · truth +{PARTY_POINTS.truth} · dare +{PARTY_POINTS.dare} · chicken {PARTY_POINTS.chicken} · {DOUBLE_AFTER} dares in a row = Double Dare</p>
        <button type="button" disabled={busy} onClick={() => void act({ t: 'start', r: s.r + 1, pack })} className="mt-5 w-full min-h-14 rounded-2xl bg-pink-500 font-black text-lg disabled:opacity-50">Start</button>
      </div>
    );
  }

  const scoreRow = (
    <div className="flex justify-center gap-2 mb-2" data-testid="ctd-scores">
      {[0, 1].map((i) => {
        const sc = s.scores.players[i];
        return (
          <div key={i} className={`flex items-center gap-1.5 rounded-full px-3 py-1 border text-xs font-bold ${s.who === i ? 'border-amber-300 bg-amber-400/15' : 'border-white/10 bg-white/5'}`}>
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[i] }} />
            <span className="max-w-[90px] truncate">{names[i]}</span>
            <span className="text-amber-200 font-black">{sc.score}</span>
            {sc.streak >= 2 && <span>🔥{sc.streak}</span>}
            {sc.double && <span className="text-[10px] font-black text-fuchsia-200 bg-fuchsia-500/30 rounded px-1">2×</span>}
          </div>
        );
      })}
    </div>
  );

  // ---- game over
  if (s.phase === 'over' && s.scores.winner !== null) {
    const w = s.scores.winner;
    return (
      <div className="px-5 py-8 max-w-sm mx-auto text-center" data-testid="ctd-over">
        <p className="text-6xl">🏆</p>
        <p className="text-3xl font-black mt-2" style={{ color: COLORS[w] }}>{names[w]} {names[w] === 'You' ? 'win' : 'wins'}!</p>
        <ol className="mt-5 space-y-1.5 text-left">
          {ranking(s.scores).map((i) => (
            <li key={i} className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i] }} />
              <span className="flex-1 font-bold">{names[i]}</span>
              <span className="text-xs text-gray-400">{s.scores.players[i].dares} dares · best streak {s.scores.players[i].best}</span>
              <span className="font-black text-amber-200 w-8 text-right">{s.scores.players[i].score}</span>
            </li>
          ))}
        </ol>
        {!online || me === 0 ? (
          <button type="button" disabled={busy || api.partnerGone} onClick={() => void act({ t: 'start', r: s.r + 1, pack: s.pack })} className="mt-6 w-full min-h-12 rounded-2xl bg-pink-500 font-black disabled:opacity-50">Play again</button>
        ) : <p className="mt-6 text-sm text-gray-300">{names[them]} can start another game.</p>}
      </div>
    );
  }

  // ---- the card
  if (s.phase === 'card' && s.who !== null && s.kind) {
    const dbl = s.kind === 'D' && s.scores.players[s.who].double;
    return (
      <div className="px-5 py-5 max-w-sm mx-auto">
        {scoreRow}
        <motion.div key={`${s.r}-${s.scores.turns}`} initial={{ rotateY: 90, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 20 }}
          className={`rounded-3xl p-6 min-h-[300px] flex flex-col text-center shadow-2xl bg-gradient-to-b ${s.kind === 'T' ? 'from-blue-600 to-indigo-900' : 'from-rose-600 to-orange-800'}`} data-testid="ctd-card">
          <p className="text-sm font-black tracking-widest opacity-80">{s.kind === 'T' ? 'TRUTH' : 'DARE'}{s.pack === 'spicy' ? ' 🌶️' : ''}</p>
          <div className="flex-1 flex items-center justify-center"><p className="text-2xl font-black leading-snug">{text}</p></div>
          <p className="text-sm opacity-80">For <b>{names[s.who]}</b>{dbl ? ' · Double Dare!' : ''}</p>
        </motion.div>
        {myPick ? (
          <div className="mt-5 space-y-2">
            <button type="button" disabled={busy} onClick={() => void act({ t: 'result', r: s.r, res: 'done' })} className="w-full min-h-14 rounded-2xl bg-white text-black font-black text-lg disabled:opacity-50">
              {s.kind === 'T' ? `Answered ✓  +${PARTY_POINTS.truth}` : `Dare done ✓  +${PARTY_POINTS.dare * (dbl ? 2 : 1)}`}
            </button>
            <button type="button" disabled={busy} onClick={() => void act({ t: 'result', r: s.r, res: 'chicken' })} className="w-full min-h-12 rounded-2xl border border-white/20 text-white/80 font-bold disabled:opacity-50">Chicken out 🐔  {PARTY_POINTS.chicken}</button>
          </div>
        ) : <p className="mt-5 text-center text-sm text-gray-300">Waiting for {names[s.who]}…</p>}
      </div>
    );
  }

  // ---- spin and choose
  return (
    <div className="px-4 py-4 flex flex-col items-center">
      {scoreRow}
      {s.last && s.phase === 'spin' && (
        <p className="text-sm font-bold text-center" role="status">
          {names[s.last.who]} {s.last.gained > 0 ? `+${s.last.gained}` : s.last.gained < 0 ? `${s.last.gained}` : '±0'}
          {s.last.usedDouble ? ' · Double Dare!' : ''}{s.last.earnedDouble ? ' · 🔥 Double Dare earned' : ''}
        </p>
      )}
      <p className="text-xl font-black mt-1 mb-2 text-center bg-clip-text text-transparent bg-gradient-to-r from-pink-300 to-amber-300">
        {s.phase === 'spin' ? (canSpin ? 'Flick the wheel or tap Spin' : online ? `${names[s.spinner]} spins…` : 'Flick the wheel or tap Spin') : !landed ? 'Round and round…' : `${names[s.who!]}!`}
      </p>
      <TodWheel names={[names[0], names[1]]} colors={COLORS} spin={landed ? null : s.spin} startAt={s.phase === 'spin' || !s.spin ? s.rest : s.spin.to - 1440}
        onLanded={() => { setLandedId(sRef.current.spin?.id ?? 0); sfx.play('star'); }}
        onFlick={(v) => void act(makeSpin(sRef.current, v))} canFlick={canSpin} winner={s.phase === 'choose' && landed ? s.who : null} />
      <AnimatePresence mode="wait">
        {s.phase === 'spin' && canSpin && (
          <motion.button key="spin" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} type="button" onClick={() => void act(makeSpin(sRef.current, 0))}
            className="mt-4 px-12 py-4 rounded-full font-black text-2xl border-2 border-pink-300/60 bg-gradient-to-r from-pink-500/30 to-purple-500/30">SPIN</motion.button>
        )}
        {s.phase === 'choose' && landed && s.who !== null && (myPick ? (
          <motion.div key="choose" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mt-4 w-full max-w-sm grid grid-cols-2 gap-3">
            {(['T', 'D'] as const).map((k) => (
              <button key={k} type="button" disabled={busy} onClick={() => void act({ t: 'choose', r: s.r, kind: k, prompt: pickPrompt(s, k, size(s.pack, k)) })}
                className={`min-h-20 rounded-3xl font-black text-2xl disabled:opacity-50 bg-gradient-to-br ${k === 'T' ? 'from-blue-400 to-indigo-600' : 'from-red-500 to-orange-500'}`}>
                {k === 'T' ? '🤔 TRUTH' : '💪 DARE'}
              </button>
            ))}
          </motion.div>
        ) : <motion.p key="wait" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 text-sm text-gray-300">{names[s.who]} is choosing…</motion.p>)}
      </AnimatePresence>
      {api.partnerGone && <p className="mt-4 text-xs text-amber-200">{names[them]} left the game.</p>}
    </div>
  );
}

function Centre({ children }: { children: ReactNode }) {
  return <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-6">{children}</div>;
}
