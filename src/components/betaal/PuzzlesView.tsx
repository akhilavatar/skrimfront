/**
 * Vikram aur Betaal — the puzzle path: 10 trees, each opening after puzzle
 * 100 of the tree before. Pick the next puzzle or any solved one, solve it
 * from four choices (two wrong tries end it), use up to two hints (each adds
 * time), earn stars and coins. Every 10 puzzles something new opens: a
 * lantern, a robe for Vikram or a face for Betaal.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Lightbulb, Lock, Share2, Star } from 'lucide-react';
import { puzzleLink, shareOut } from '../../lib/betaal/share';
import confetti from 'canvas-confetti';
import { useGameScoreSession } from '../../hooks/useGameScoreSession';
import { getPuzzle, HINT_SECONDS, scoreFor, starsFor, TREE_SIZE, triesUsed, type Label, type Puzzle, type Txt } from '../../lib/betaal/puzzles';
import { cachedAll, highestDone, loadAll, nextInTree, puzzleOpen, saveLevel, starsAt, treeOpen, TREE_COUNT, UNLOCK_AFTER, type TreeProgress } from '../../lib/betaal/progress';
import { allOf, loadKit, lookForPuzzle, openCount, saveKit, usableKit, type Kit, type Look } from '../../lib/betaal/looks';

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

export function PuzzlesView({ t, friendPuzzle, onSolvedCount, onRight, onWrong }: { t: T; friendPuzzle?: number | null; onSolvedCount?: (n: number) => void; onRight?: () => void; onWrong?: () => void }) {
  const { all, refresh, highest } = useHighest();
  const [tree, setTree] = useState(1);
  const [page, setPage] = useState(0);
  const [playing, setPlaying] = useState<number | null>(friendPuzzle ?? null);
  const [kit, setKit] = useState<Kit>(() => usableKit(loadKit(), highestDone(cachedAll())));
  const [looksOpen, setLooksOpen] = useState(false);
  useEffect(() => { onSolvedCount?.(highest); }, [highest, onSolvedCount]);

  if (playing !== null) {
    return <PuzzlePlay key={playing} level={playing} t={t} all={all} onRight={onRight} onWrong={onWrong} fromFriend={playing === friendPuzzle}
      onDone={() => refresh()} onMap={() => { setPlaying(null); refresh(); }}
      onNext={() => setPlaying(Math.min(tree * TREE_SIZE, playing + 1))} />;
  }

  const next = nextInTree(all, tree);
  const open = treeOpen(all, tree);
  const first = (tree - 1) * TREE_SIZE + page * 100 + 1;
  return (
    <div className="mt-3">
      <div className="flex gap-1 overflow-x-auto pb-2">
        {Array.from({ length: TREE_COUNT }, (_, i) => i + 1).map((n) => (
          <button key={n} onClick={() => { setTree(n); setPage(0); }}
            className={`shrink-0 px-3 py-1.5 rounded-xl text-sm font-semibold ${tree === n ? 'bg-amber-300 text-[#2b1d12]' : 'bg-white/10'} ${treeOpen(all, n) ? '' : 'opacity-50'}`}>
            🌳 {n}
          </button>
        ))}
      </div>
      {!open ? (
        <p className="text-sm text-indigo-200 py-6 text-center"><Lock className="w-4 h-4 inline mr-1" />{t('treeLocked', { n: UNLOCK_AFTER })}</p>
      ) : (
        <>
          <button onClick={() => setPlaying(next)} className="w-full py-3 rounded-2xl bg-[#3b2a6a] font-bold">{t('puzzleNext', { n: next.toLocaleString('en-IN') })}</button>
          <button onClick={() => setLooksOpen(!looksOpen)} className="w-full mt-2 py-2 rounded-2xl bg-white/10 text-sm">{t('looks')}</button>
          {looksOpen && <LooksPicker t={t} kit={kit} highest={highest} onKit={(k) => { setKit(k); saveKit(k); }} />}
          <div className="grid grid-cols-10 gap-1 mt-3">
            {Array.from({ length: 100 }, (_, i) => first + i).map((n) => {
              const ok = puzzleOpen(all, n), s = starsAt(all, n);
              return (
                <button key={n} disabled={!ok} onClick={() => setPlaying(n)}
                  className={`aspect-square rounded-lg text-[10px] font-semibold flex flex-col items-center justify-center ${!ok ? 'bg-white/5 text-indigo-200/70' : s ? 'bg-amber-200/90 text-[#2b1d12]' : 'bg-white/15'}`}>
                  {n - (tree - 1) * TREE_SIZE}
                  {s > 0 && <span className="text-[8px] leading-none">{'★'.repeat(s)}</span>}
                </button>
              );
            })}
          </div>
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
  return <div className="rounded-2xl bg-white/5 p-3 mt-2">{row('lantern')}{row('robe')}{row('face')}<p className="text-[11px] text-indigo-300 mt-2">{t('looksLine')}</p></div>;
}

function PuzzlePlay({ level, t, all, onDone, onMap, onNext, onRight, onWrong, fromFriend }: { level: number; t: T; all: TreeProgress; onDone: () => void; onMap: () => void; onNext: () => void; onRight?: () => void; onWrong?: () => void; fromFriend?: boolean }) {
  // A puzzle a friend sent that isn't open on your own path is just for fun: no coins, nothing saved.
  const practice = !puzzleOpen(all, level);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const p: Puzzle = getPuzzle(level);
  const [wrong, setWrong] = useState<number[]>([]);
  const [hints, setHints] = useState(0);
  const [result, setResult] = useState<null | { won: boolean; stars: number; score: number; look: Look | null }>(null);
  const started = useRef(Date.now());
  const [now, setNow] = useState(Date.now());
  const scorePlay = useGameScoreSession('betaal_puzzle');
  useEffect(() => { if (!practice) scorePlay.beginSession(); const id = window.setInterval(() => setNow(Date.now()), 500); return () => window.clearInterval(id); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const seconds = Math.round((now - started.current) / 1000) + hints * HINT_SECONDS;
  const hidden = hints >= 2 ? p.choices.map((_, i) => i).filter((i) => i !== p.answer).slice(0, 2) : [];

  const choose = (i: number) => {
    if (result || wrong.includes(i) || hidden.includes(i)) return;
    if (i === p.answer) {
      const secs = Math.round((Date.now() - started.current) / 1000) + hints * HINT_SECONDS;
      const stars = starsFor(triesUsed(wrong.length, hints), secs, p.par), score = scoreFor(stars, secs, p.par);
      const firstTime = !practice && level > highestDone(all);
      setResult({ won: true, stars, score, look: firstTime ? lookForPuzzle(level) : null });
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
        <div className="rounded-2xl bg-white/60 py-3 px-2 text-center">
          {p.picture.map((line, i) => <p key={i} className={`${p.kind === 'rangoli' ? 'text-2xl leading-tight tracking-[0.15em]' : 'text-xl'} font-bold`}>{line}</p>)}
        </div>
        <p className="mt-3 font-semibold leading-snug">{say(t, p.text)}</p>
        <div className="grid grid-cols-2 gap-2 mt-3">
          {p.choices.map((c, i) => {
            const isWrong = wrong.includes(i) || hidden.includes(i);
            const isRight = result && i === p.answer;
            return (
              <button key={i} disabled={!!result || isWrong} onClick={() => choose(i)}
                className={`py-3 rounded-xl border-2 font-bold text-lg ${isRight ? 'bg-emerald-600 text-white border-emerald-700' : isWrong ? 'bg-rose-100 border-rose-300 line-through opacity-50' : 'bg-white/80 border-[#d8c8a8] hover:bg-white'}`}>
                {say(t, c)}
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
