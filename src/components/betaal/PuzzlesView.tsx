/**
 * Vikram aur Betaal — the puzzle path: 10 trees, each opening after puzzle
 * 100 of the tree before. Each page of 100 puzzles is a moonlit forest walk:
 * a winding path with a lantern for every puzzle (lit with stars once solved,
 * the next one glowing with Vikram and Betaal beside it, locked ones dim).
 * Pick the next puzzle or any solved one, solve it from four choices (two
 * wrong tries end it), use up to two hints (each adds time), earn stars and
 * coins. Betaal asks each puzzle in a speech bubble over a drawn picture.
 * Every 10 puzzles something new opens: a lantern, a robe for Vikram or a
 * face for Betaal.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lightbulb, Lock, Share2, Star } from 'lucide-react';
import { puzzleLink, shareOut } from '../../lib/betaal/share';
import confetti from 'canvas-confetti';
import { useGameScoreSession } from '../../hooks/useGameScoreSession';
import { getPuzzle, HINT_SECONDS, scoreFor, starsFor, TREE_SIZE, triesUsed, type Label, type Puzzle, type Txt } from '../../lib/betaal/puzzles';
import { cachedAll, highestDone, loadAll, nextInTree, puzzleOpen, saveLevel, starsAt, treeOpen, TREE_COUNT, UNLOCK_AFTER, type TreeProgress } from '../../lib/betaal/progress';
import { allOf, CAPE_COLOURS, EXTRA_KINDS, EXTRA_NAMES, extraForPuzzle, extraOpen, extraOpensAt, loadExtraKit, loadKit, lookForPuzzle, openCount, saveExtraKit, saveKit, usableExtraKit, usableKit, type ExtraKit, type Kit, type Look } from '../../lib/betaal/looks';
import { BetaalHead, ChoiceArt, choiceName, hasChoiceArt, PuzzlePicture } from './PuzzlePicture';

type T = (key: string, vars?: Record<string, string | number>) => string;

/** Turns a text key and its values into words, translating any day or hour values. */
export function say(t: T, x: Txt | Label): string {
  if (typeof x === 'string') return x;
  const v: Record<string, string | number> = {};
  for (const [k, val] of Object.entries(x.v ?? {})) v[k] = typeof val === 'string' && /^day_\d$/.test(val) ? t(val) : val;
  if (x.k === 'hours' && v.n === 1) return t('hour1');
  return t(x.k, v);
}

function useHighest() {
  const [all, setAll] = useState<TreeProgress>(cachedAll);
  const refresh = useCallback(() => { void loadAll().then(setAll); }, []);
  useEffect(() => { refresh(); }, [refresh]);
  return { all, refresh, highest: highestDone(all) };
}

export function PuzzlesView({ t, friendPuzzle, onSolvedCount, onRight, onWrong, onPick }: { t: T; friendPuzzle?: number | null; onSolvedCount?: (n: number) => void; onRight?: () => void; onWrong?: () => void; onPick?: () => void }) {
  const { all, refresh, highest } = useHighest();
  const [tree, setTree] = useState(1);
  const [page, setPage] = useState(0);
  const [playing, setPlaying] = useState<number | null>(friendPuzzle ?? null);
  const [kit, setKit] = useState<Kit>(() => usableKit(loadKit(), highestDone(cachedAll())));
  const [looksOpen, setLooksOpen] = useState(false);
  useEffect(() => { onSolvedCount?.(highest); }, [highest, onSolvedCount]);

  if (playing !== null) {
    return <PuzzlePlay key={playing} level={playing} t={t} all={all} onRight={onRight} onWrong={onWrong} onPick={onPick} fromFriend={playing === friendPuzzle}
      onDone={() => refresh()} onMap={() => { setPlaying(null); refresh(); }}
      onNext={() => setPlaying(Math.min(tree * TREE_SIZE, playing + 1))} />;
  }

  const next = nextInTree(all, tree);
  const open = treeOpen(all, tree);
  const first = (tree - 1) * TREE_SIZE + page * 100 + 1;
  return (
    <div className="mt-3">
      <div className="flex gap-1 overflow-x-auto pb-2">
        {Array.from({ length: TREE_COUNT }, (_, i) => i + 1).map((n) => {
          const isOpen = treeOpen(all, n);
          return (
            <button key={n} onClick={() => { setTree(n); setPage(0); }} aria-label={`${t('treeNo', { n })}${isOpen ? '' : ' 🔒'}`} aria-pressed={tree === n}
              className={`shrink-0 w-12 rounded-xl pt-1 pb-0.5 flex flex-col items-center ${tree === n ? 'bg-amber-300/90 text-[#2b1d12]' : 'bg-white/10'}`}>
              <TreeIcon open={isOpen} on={tree === n} />
              <span className="text-[11px] font-bold leading-none">{n}</span>
            </button>
          );
        })}
      </div>
      {!open ? (
        <div className="py-4 text-center">
          <LockedGate />
          <p className="text-sm text-indigo-200 mt-2"><Lock className="w-4 h-4 inline mr-1" />{t('treeLocked', { n: UNLOCK_AFTER })}</p>
        </div>
      ) : (
        <>
          <button onClick={() => setPlaying(next)} className="w-full py-3 rounded-2xl bg-[#3b2a6a] font-bold">{t('puzzleNext', { n: next.toLocaleString('en-IN') })}</button>
          <button onClick={() => setLooksOpen(!looksOpen)} className="w-full mt-2 py-2 rounded-2xl bg-white/10 text-sm">{t('looks')}</button>
          {looksOpen && <LooksPicker t={t} kit={kit} highest={highest} onKit={(k) => { setKit(k); saveKit(k); }} />}
          <ForestWalk t={t} all={all} first={first} tree={tree} next={next} onPlay={setPlaying} />
          <div className="flex justify-between mt-2 text-sm">
            <button disabled={page === 0} onClick={() => setPage(page - 1)} className="px-3 py-1 rounded-lg bg-white/10 disabled:opacity-30">←</button>
            <span className="text-indigo-200">{first - (tree - 1) * TREE_SIZE}–{first + 99 - (tree - 1) * TREE_SIZE}</span>
            <button disabled={page === 9 || first + 100 > next} onClick={() => setPage(page + 1)} className="px-3 py-1 rounded-lg bg-white/10 disabled:opacity-30">→</button>
          </div>
        </>
      )}
    </div>
  );
}

function LooksPicker({ t, kit, highest, onKit }: { t: T; kit: Kit; highest: number; onKit: (k: Kit) => void }) {
  const row = (kind: Look['kind']) => (
    <div className="mt-2">
      <p className="text-xs text-indigo-200 mb-1">{t(`look_${kind}`)}</p>
      <div className="flex gap-1 flex-wrap">
        {allOf(kind).map((l) => {
          const ok = l.id < openCount(highest, kind), on = kit[kind] === l.id;
          return (
            <button key={l.id} disabled={!ok} onClick={() => onKit({ ...kit, [kind]: l.id })} title={l.name}
              className={`w-9 h-9 rounded-lg border-2 ${on ? 'border-amber-300' : 'border-transparent'} ${ok ? '' : 'opacity-25'}`} style={{ background: l.colour }}>
              {kind === 'face' ? '👻' : kind === 'lantern' ? '🪔' : ''}
            </button>
          );
        })}
      </div>
    </div>
  );
  return <div className="rounded-2xl bg-white/5 p-3 mt-2">{row('lantern')}{row('robe')}{row('face')}<ExtraRows t={t} highest={highest} /><p className="text-[11px] text-indigo-300 mt-2">{t('looksLine')}</p></div>;
}

/** Round 10: robe patterns, crowns, swords and capes for Vikram and outfits for Betaal, drawn in the scene. */
function ExtraRows({ t, highest }: { t: T; highest: number }) {
  const [x, setX] = useState<ExtraKit>(() => usableExtraKit(loadExtraKit(), highest));
  return (
    <>
      {EXTRA_KINDS.map((kind) => (
        <div key={kind} className="mt-2">
          <p className="text-xs text-indigo-200 mb-1">{t(`look_${kind}`)}</p>
          <div className="flex gap-1 flex-wrap">
            {EXTRA_NAMES[kind].map((name, id) => {
              const ok = extraOpen(kind, id, highest), on = x[kind] === id;
              return (
                <button key={id} disabled={!ok} onClick={() => { const k = { ...x, [kind]: id }; setX(k); saveExtraKit(k); }}
                  title={ok ? name : t('extraAt', { n: extraOpensAt(kind, id) })}
                  className={`px-2 h-8 rounded-lg border-2 text-[11px] ${on ? 'border-amber-300 bg-white/15' : 'border-transparent bg-white/10'} ${ok ? '' : 'opacity-30'}`}
                  style={kind === 'cape' ? { background: CAPE_COLOURS[id] } : undefined}>
                  {ok ? name : `🔒 ${extraOpensAt(kind, id)}`}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </>
  );
}

function PuzzlePlay({ level, t, all, onDone, onMap, onNext, onRight, onWrong, onPick, fromFriend }: { level: number; t: T; all: TreeProgress; onDone: () => void; onMap: () => void; onNext: () => void; onRight?: () => void; onWrong?: () => void; onPick?: () => void; fromFriend?: boolean }) {
  // A puzzle a friend sent that isn't open on your own path is just for fun: no coins, nothing saved.
  const practice = !puzzleOpen(all, level);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const p: Puzzle = getPuzzle(level);
  // the drawing only changes with the puzzle (the clock below re-renders twice a second)
  const picture = useMemo(() => <PuzzlePicture p={p} t={t} />, [level, t]); // eslint-disable-line react-hooks/exhaustive-deps
  const [wrong, setWrong] = useState<number[]>([]);
  const [hints, setHints] = useState(0);
  const [result, setResult] = useState<null | { won: boolean; stars: number; score: number; look: Look | { name: string } | null }>(null);
  const started = useRef(Date.now());
  const [now, setNow] = useState(Date.now());
  const scorePlay = useGameScoreSession('betaal_puzzle');
  useEffect(() => { if (!practice) scorePlay.beginSession(); const id = window.setInterval(() => setNow(Date.now()), 500); return () => window.clearInterval(id); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const seconds = Math.round((now - started.current) / 1000) + hints * HINT_SECONDS;
  const hidden = hints >= 2 ? p.choices.map((_, i) => i).filter((i) => i !== p.answer).slice(0, 2) : [];

  const choose = (i: number) => {
    if (result || wrong.includes(i) || hidden.includes(i)) return;
    onPick?.(); // round 9: a soft tick and buzz
    if (i === p.answer) {
      const secs = Math.round((Date.now() - started.current) / 1000) + hints * HINT_SECONDS;
      const stars = starsFor(triesUsed(wrong.length, hints), secs, p.par), score = scoreFor(stars, secs, p.par);
      const firstTime = !practice && level > highestDone(all);
      setResult({ won: true, stars, score, look: firstTime ? (lookForPuzzle(level) ?? extraForPuzzle(level)) : null });
      if (!practice) {
        void scorePlay.submitFinalScore(score, { level, won: true });
        void saveLevel(level, stars as 1 | 2 | 3, score).then(onDone);
      }
      onRight?.();
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.5 }, colors: ['#ffe27a', '#8c9bff', '#e8f0ff'] });
    } else {
      const w = [...wrong, i];
      setWrong(w);
      const out = triesUsed(w.length, hints) >= 2;
      if (out) onWrong?.();
      if (out) { setResult({ won: false, stars: 0, score: 0, look: null }); if (!practice) void scorePlay.submitFinalScore(0, { level, won: false }); }
    }
  };

  const tag = p.special === 'big' ? t('bigPuzzle') : p.special === 'challenge' ? t('challengePuzzle') : null;
  return (
    <div className="mt-3">
      <div className="flex items-center justify-between text-sm mb-2">
        <button onClick={onMap} className="text-indigo-200">← {t('allPuzzles')}</button>
        <span className="font-semibold">{t('puzzleNo', { n: level.toLocaleString('en-IN') })}{tag ? ` · ${tag}` : ''}</span>
        <span className="text-indigo-200">{seconds}s</span>
      </div>
      {fromFriend && <p className="text-sm text-amber-200 mb-2">{t('fromFriend', { n: level.toLocaleString('en-IN') })}{practice ? ` ${t('friendNoCoins')}` : ''}</p>}
      <div className="rounded-3xl bg-[#f4ead2] text-[#2b1d12] p-4 shadow-xl">
        {picture}
        {/* Betaal asks the puzzle in a speech bubble */}
        <div className="flex items-start gap-2 mt-3">
          <div className="shrink-0 rounded-full bg-[#1b2350] p-1"><BetaalHead size={34} /></div>
          <div className="relative flex-1 rounded-2xl bg-[#fffaf0] border border-[#d8c8a8] px-3 py-2">
            <span aria-hidden="true" className="absolute -left-[7px] top-5 w-3 h-3 rotate-45 bg-[#fffaf0] border-l border-b border-[#d8c8a8]" />
            <p className="text-[11px] font-bold text-[#7a5a3a]">{t('betaalAsks')}</p>
            <p className="font-semibold leading-snug">{say(t, p.text)}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-3">
          {p.choices.map((c, i) => {
            const isWrong = wrong.includes(i) || hidden.includes(i);
            const isRight = result && i === p.answer;
            return (
              <button key={i} disabled={!!result || isWrong} onClick={() => choose(i)}
                className={`py-3 px-2 rounded-xl border-2 font-bold ${hasChoiceArt(c) ? 'text-sm' : 'text-lg'} flex items-center justify-center gap-2 ${isRight ? 'bg-emerald-600 text-white border-emerald-700' : isWrong ? 'bg-rose-100 border-rose-300 line-through opacity-50' : 'bg-white/80 border-[#d8c8a8] hover:bg-white'}`}>
                {hasChoiceArt(c) && <ChoiceArt c={c} size={34} />}
                <span>{hasChoiceArt(c) ? choiceName(c, t) ?? say(t, c) : say(t, c)}</span>
              </button>
            );
          })}
        </div>
        {!result && (
          <div className="flex items-center gap-2 mt-3">
            {/* the second hint uses a try, so it can't be taken after a wrong pick (that would end the puzzle) */}
            <button disabled={hints >= 2 || (hints === 1 && wrong.length >= 1)} onClick={() => setHints(hints + 1)} className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#2b1d12] text-[#f4ead2] text-sm disabled:opacity-40">
              <Lightbulb className="w-4 h-4" />{t('hint', { n: 2 - hints })}
            </button>
            <span className="text-[11px] text-[#7a5a3a]">{hints === 1 ? t('hint2Try') : t('hintCost', { s: HINT_SECONDS })}</span>
          </div>
        )}
        {hints >= 1 && !result && <p className="text-sm mt-2 italic">{say(t, p.hint)}</p>}
        {hints >= 2 && !result && <p className="text-xs mt-1 text-[#7a5a3a]">{t('hint2Used')}</p>}
        {triesUsed(wrong.length, hints) === 1 && !result && <p className="text-sm mt-2 text-rose-700">{t('oneMoreTry')}</p>}
        {result && (
          <div className="mt-3 text-center">
            <p className="font-bold">{result.won ? t('solved') : t('notSolved')}</p>
            {result.won && <p className="text-amber-600 text-xl">{[1, 2, 3].map((s) => <Star key={s} className={`w-6 h-6 inline ${s <= result.stars ? 'fill-amber-500' : ''}`} />)}</p>}
            {result.won && <p className="text-sm">{t('points', { n: result.score })}</p>}
            {scorePlay.coinsAwarded ? <p className="text-sm font-bold text-amber-700">{t('coins', { n: scorePlay.coinsAwarded })}</p> : null}
            {result.look && <p className="text-sm mt-1">🎁 {t('newLook', { name: result.look.name })}</p>}
            {result.won && (
              <button onClick={() => void shareOut(`${t('askText', { n: level.toLocaleString('en-IN') })}\n${puzzleLink(level)}`).then((h) => setShareNote(h === 'copied' ? t('copied') : null))}
                className="mt-3 w-full py-2 rounded-xl bg-[#3b2a6a] text-white font-semibold flex items-center justify-center gap-2"><Share2 className="w-4 h-4" />{t('askFriend')}</button>
            )}
            {shareNote && <p className="text-xs mt-1">{shareNote}</p>}
            <div className="flex gap-2 mt-3">
              <button onClick={onMap} className="flex-1 py-2 rounded-xl border-2 border-[#2b1d12] font-semibold">{t('allPuzzles')}</button>
              {result.won && level % TREE_SIZE !== 0 && <button onClick={onNext} className="flex-1 py-2 rounded-xl bg-[#2b1d12] text-[#f4ead2] font-semibold">{t('nextPuzzle')}</button>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ the forest walk
const ROW_H = 64, TOP = 46, WALK_H = TOP + 9 * ROW_H + 52;
/** Where lantern i (0–99) of a page stands: rows of 10 that wind down the page, left to right and back. */
function lanternAt(i: number): [number, number] {
  const row = Math.floor(i / 10), col = i % 10, c = row % 2 ? 9 - col : col;
  return [28 + c * 29.3, TOP + row * ROW_H + Math.sin(c * 0.9 + row) * 4];
}
/** The path through every lantern, swinging round at the end of each row. */
const WALK_PATH = (() => {
  let d = '';
  for (let i = 0; i < 100; i++) {
    const [x, y] = lanternAt(i);
    if (i === 0) d = `M${x - 24} ${y - 10} Q${x - 14} ${y} ${x} ${y}`;
    else if (i % 10 === 0) { const [px, py] = lanternAt(i - 1), side = px > 160 ? 1 : -1; d += ` C${px + side * 34} ${py} ${x + side * 34} ${y} ${x} ${y}`; }
    else d += ` L${x} ${y}`;
  }
  return d;
})();
/** Little trees between the rows (fixed, so the page doesn't change each time). */
const WALK_TREES = Array.from({ length: 9 }, (_, r) => [0, 1, 2].map((k) => ({ x: 52 + ((r * 67 + k * 97) % 216), y: TOP + r * ROW_H + 34, s: 0.7 + ((r + k) % 3) * 0.15 }))).flat();
const FIREFLIES = Array.from({ length: 14 }, (_, i) => ({ x: (i * 83) % 310 + 5, y: TOP + ((i * 151) % (9 * ROW_H)), d: (i % 5) * 0.7 }));

function ForestWalk({ t, all, first, tree, next, onPlay }: { t: T; all: TreeProgress; first: number; tree: number; next: number; onPlay: (n: number) => void }) {
  const still = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const local = (n: number) => n - (tree - 1) * TREE_SIZE;
  return (
    <div className="mt-3 rounded-3xl overflow-hidden">
      <style>{`
        @keyframes bt-lamp { 0%,100% { opacity: .35; transform: scale(.9) } 50% { opacity: .85; transform: scale(1.15) } }
        @keyframes bt-fly2 { 0%,100% { opacity: .1 } 50% { opacity: .9 } }
      `}</style>
      <svg viewBox={`0 0 320 ${WALK_H}`} className="w-full h-auto block" role="group" aria-label={t('forestPath', { a: local(first), b: local(first) + 99 })}>
        <defs>
          <linearGradient id="bt-walk-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b1030" /><stop offset="0.5" stopColor="#1b2350" /><stop offset="1" stopColor="#15301f" /></linearGradient>
          <radialGradient id="bt-walk-moon"><stop offset="0" stopColor="#fff8dc" stopOpacity="0.7" /><stop offset="1" stopColor="#fff8dc" stopOpacity="0" /></radialGradient>
          <linearGradient id="bt-walk-dirt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6d5a8a" /><stop offset="1" stopColor="#a58e6e" /></linearGradient>
        </defs>
        <rect width="320" height={WALK_H} fill="url(#bt-walk-sky)" />
        <circle cx="270" cy="22" r="44" fill="url(#bt-walk-moon)" /><circle cx="270" cy="22" r="13" fill="#fff6d5" />
        {[[30, 12], [90, 24], [150, 8], [200, 30], [310, 50], [12, 40]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="0.9" fill="#fff" opacity="0.8" />)}
        {/* the path, soft and wide, with a lighter line down the middle */}
        <path d={WALK_PATH} stroke="url(#bt-walk-dirt)" strokeWidth="16" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity="0.55" />
        <path d={WALK_PATH} stroke="#e8d6a8" strokeWidth="1.2" fill="none" strokeDasharray="3 6" opacity="0.35" />
        {WALK_TREES.map((tr, i) => (
          <g key={i} transform={`translate(${tr.x} ${tr.y}) scale(${tr.s})`} opacity="0.9">
            <rect x="-2" y="2" width="4" height="10" fill="#3a2a22" />
            <circle cx="0" cy="-4" r="9" fill="#173a2a" /><circle cx="-6" cy="0" r="6" fill="#1c4532" /><circle cx="6" cy="0" r="6" fill="#143224" />
          </g>
        ))}
        {FIREFLIES.map((f, i) => <circle key={i} cx={f.x} cy={f.y} r="1.4" fill="#f7ff8a" style={still ? { opacity: 0.6 } : { animation: `bt-fly2 ${2 + f.d}s ease-in-out ${f.d}s infinite` }} />)}
        {Array.from({ length: 100 }, (_, i) => {
          const n = first + i, [x, y] = lanternAt(i), ok = puzzleOpen(all, n), s = starsAt(all, n), isNext = n === next;
          const state = !ok ? 'locked' : isNext ? 'next' : s > 0 ? 'done' : 'open';
          const body = state === 'locked' ? '#3a4070' : state === 'next' ? '#fff2b0' : state === 'done' ? '#ffcf6b' : '#e8d6a8';
          const label = state === 'locked' ? t('lanternLocked', { n: local(n) }) : state === 'next' ? t('lanternNext', { n: local(n) }) : state === 'done' ? t('lanternDone', { n: local(n), s }) : t('puzzleNo', { n: local(n) });
          const go = () => { if (ok) onPlay(n); };
          return (
            <g key={n} role="button" tabIndex={ok ? 0 : -1} aria-label={label} aria-disabled={!ok} onClick={go}
              onKeyDown={(e: { key: string; preventDefault: () => void }) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }} style={{ cursor: ok ? 'pointer' : 'default' }}>
              <rect x={x - 14} y={y - 22} width="28" height="50" fill="transparent" />
              {state !== 'locked' && <circle cx={x} cy={y - 2} r={state === 'next' ? 15 : 11} fill="#ffd34d" opacity={state === 'open' ? 0.12 : 0.3}
                style={state === 'next' && !still ? { transformBox: 'fill-box', transformOrigin: 'center', animation: 'bt-lamp 1.6s ease-in-out infinite' } : undefined} />}
              <line x1={x} y1={y - 18} x2={x} y2={y - 11} stroke={state === 'locked' ? '#6a74b8' : '#8a6a3a'} strokeWidth="1" />
              <rect x={x - 4.5} y={y - 12} width="9" height="2.5" rx="1" fill={state === 'locked' ? '#5a64a8' : '#8a5a24'} />
              <rect x={x - 6} y={y - 9.5} width="12" height="13" rx="4" fill={body} stroke={state === 'locked' ? '#7f8ad6' : '#b8862a'} strokeWidth="0.8" />
              {state !== 'locked' && <path d={`M${x} ${y - 6} C${x - 2.5} ${y - 3} ${x - 1.5} ${y} ${x} ${y + 1} C${x + 1.5} ${y} ${x + 2.5} ${y - 3} ${x} ${y - 6} Z`} fill="#ff9e3a" opacity="0.9" />}
              <rect x={x - 4.5} y={y + 3.5} width="9" height="2" rx="1" fill={state === 'locked' ? '#5a64a8' : '#8a5a24'} />
              <text x={x} y={y + 16} fontSize="9" fontWeight="700" textAnchor="middle" fill={state === 'locked' ? '#c8d0ff' : '#fff3d0'} fontFamily="system-ui, sans-serif">{local(n)}</text>
              {s > 0 && <text x={x} y={y + 25} fontSize="7" textAnchor="middle" fill="#ffe27a">{'★'.repeat(s)}</text>}
            </g>
          );
        })}
        {/* Vikram carrying Betaal, waiting at the next puzzle */}
        {next >= first && next < first + 100 && (() => {
          const [x, y] = lanternAt(next - first), mx = x > 280 ? x - 14.6 : x + 14.6;
          return (
            <g transform={`translate(${mx} ${y + 2}) scale(0.8)`} pointerEvents="none" aria-hidden="true">
              <ellipse cx="0" cy="13" rx="7" ry="1.6" fill="#000" opacity="0.4" />
              <path d="M-5 -2 Q0 -4 5 -2 L4 12 L-4 12 Z" fill="#8c1d2c" />
              <circle cx="0" cy="-7" r="4" fill="#e0b07a" />
              <path d="M-3.5 -10 L-3 -14 L-1.2 -11.5 L0 -15 L1.2 -11.5 L3 -14 L3.5 -10 Z" fill="#f2c230" />
              <g transform="translate(3 -12)"><path d="M-4 0 C-5 -7 5 -7 4 0 C4 3 3 6 1.5 8 L0 6 L-1.5 8 C-3 6 -4 3 -4 0 Z" fill="#e8f0ff" /><circle cx="-1.5" cy="-2" r="1" fill="#1b2350" /><circle cx="1.5" cy="-2" r="1" fill="#1b2350" /></g>
            </g>
          );
        })()}
      </svg>
    </div>
  );
}

/** A little tree for the tree tabs; a locked tree is grey with a padlock. */
function TreeIcon({ open, on }: { open: boolean; on: boolean }) {
  const leaf = !open ? '#5a6080' : on ? '#1f5a34' : '#3f9e5a';
  return (
    <svg viewBox="0 0 28 26" width="28" height="26" aria-hidden="true">
      <rect x="12.5" y="15" width="3" height="9" fill={open ? '#6a4a2a' : '#4a4a5a'} />
      <circle cx="14" cy="9" r="7" fill={leaf} /><circle cx="8" cy="13" r="5" fill={leaf} /><circle cx="20" cy="13" r="5" fill={leaf} />
      {!open && <g><rect x="16" y="15" width="9" height="7" rx="1.5" fill="#c8d0ff" /><path d="M18 15 V13 Q20.5 10 23 13 V15" stroke="#c8d0ff" strokeWidth="1.5" fill="none" /></g>}
    </svg>
  );
}
/** A locked forest gate, shown for a tree that isn't open yet. */
function LockedGate() {
  return (
    <svg viewBox="0 0 160 90" className="w-40 h-auto mx-auto" aria-hidden="true">
      <circle cx="80" cy="40" r="40" fill="#173a2a" /><circle cx="44" cy="50" r="26" fill="#143224" /><circle cx="116" cy="50" r="26" fill="#143224" />
      <rect x="34" y="34" width="12" height="54" fill="#7a6a5a" /><rect x="114" y="34" width="12" height="54" fill="#7a6a5a" />
      <rect x="31" y="30" width="18" height="6" fill="#9a8a7a" /><rect x="111" y="30" width="18" height="6" fill="#9a8a7a" />
      {[52, 64, 76, 88, 100].map((x) => <rect key={x} x={x} y="44" width="6" height="44" fill="#6a4a2a" />)}
      <rect x="46" y="52" width="68" height="5" fill="#5a3a1e" /><rect x="46" y="74" width="68" height="5" fill="#5a3a1e" />
      <path d="M73 58 V52 Q80 44 87 52 V58" stroke="#e0c060" strokeWidth="3" fill="none" />
      <rect x="70" y="58" width="20" height="16" rx="3" fill="#ffe27a" /><circle cx="80" cy="65" r="2" fill="#5a3a1e" />
    </svg>
  );
}
