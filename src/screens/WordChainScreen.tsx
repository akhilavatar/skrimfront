/**
 * Word Chain, level-based, with a real English dictionary.
 *
 * Two views:
 * - Level map: continue, pages of 100, go-to, stars, "Play with a friend".
 * - The game: you and the bot take turns; each word starts with the last
 *   letter of the one before (the first letter is filled in for you). The
 *   fuse is your timer. Goals: SCORE points, keep the chain going for N
 *   WORDS, play LONG words, or BEAT the bot. Category levels (Animals, Food,
 *   Countries, Cities) only take words from that list.
 *
 * Rules + bot: lib/wordchain/engine.ts (the test player, which plays like a
 * person with a normal vocabulary, used the same code to finish every level).
 * Dictionary: lib/wordchain/dict.ts (79k words, its own chunk, loaded here).
 * Views: 3D (lib/wordchain/render3d.ts, downloaded only when used) or 2D
 * (lib/wordchain/draw.ts); the 2D/3D button is saved; no WebGL → 2D.
 *
 * Controls: the on-screen letter keyboard, or type on a real keyboard
 * (Enter = send, Backspace, Esc = pause). Coins/leaderboard: one score
 * session per level attempt. Friend mode (pass & play) saves nothing.
 *
 * Also: a half-played level is saved on the server + this phone and can be
 * continued on any phone (levelSave, `wcSave`); "New!" cards on the level
 * intro the first time a level brings something new (lib/wordchain/ui.ts);
 * "Challenge a friend" after a win (`?challenge=L&score=S&by=NAME` — beat
 * my score on this level); and online rooms for 2–8 friends
 * (WordChainFriends.tsx, `?friends=1` / `?party=CODE`).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, RotateCcw, Trophy, RefreshCw, Lock, Star, Pause, Play, Delete, Lightbulb, Users, Wifi, Swords } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import { goalProgress, GOAL_TEXT, HINT_COST, levelConfig, MAX_LEVEL, newGame, rng, starsFor, submit, takeHint, tick, turnsLeft, type Fx, type LevelConfig, type State } from '../lib/wordchain/engine';
import { loadDict, type Dict } from '../lib/wordchain/dict';
import { CATEGORY_INFO } from '../lib/wordchain/categories';
import type { Chain3D } from '../lib/wordchain/render3d';
import { themeFor } from '../lib/wordchain/theme';
import { drawFrame, freshView, H, W, type View } from '../lib/wordchain/draw';
import { cachedProgress, loadProgress, saveLevel, starsOf, wcSave, type Progress, type SavedState } from '../lib/wordchain/progress';
import { featuresOf, markSeen, restore, seenFeatures, snapshot, validSave } from '../lib/wordchain/ui';
import type { LevelSave } from '../lib/levelSave';
import { myPartyName } from '../lib/wordchain/partyApi';
import { GameInviteModal } from '../components/GameInviteModal';
import WordChainFriends from './WordChainFriends';
import { useGameNav } from '../lib/gameNav';
import { ViewWalletLink } from '../components/games/ViewWalletLink';
import { LevelRewardNote } from '../components/games/LevelRewardNote';
import { currentLevelProps, useScrollToCurrentLevel, useQuickStart } from '../lib/games/round11';

const PAGE = 100;
const VIEW_KEY = 'wordchain_view';
type ViewMode = '3d' | '2d';
function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
function initialMode(): ViewMode {
  try { const v = localStorage.getItem(VIEW_KEY); if (v === '2d') return '2d'; if (v === '3d') return hasWebGL() ? '3d' : '2d'; } catch { /* ignore */ }
  return hasWebGL() ? '3d' : '2d';
}
const GOAL_INFO: Record<LevelConfig['goal'], { icon: string; name: string }> = {
  score: { icon: '🎯', name: 'Score' },
  words: { icon: '🔗', name: 'Keep it going' },
  long: { icon: '📏', name: 'Long words' },
  beat: { icon: '🤖', name: 'Beat the bot' },
};
const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

// ---------------------------------------------------------------- level map

function LevelMap({ progress, saved, onPlay, onFriend, onOnline }: { progress: Progress; saved: LevelSave<SavedState> | null; onPlay: (level: number) => void; onFriend: () => void; onOnline: () => void }) {
  useScrollToCurrentLevel(); // Improvements round 11 (GAM-I02)
  const next = Math.min(MAX_LEVEL, progress.highestLevel + 1);
  const [page, setPage] = useState(Math.floor((next - 1) / PAGE));
  useEffect(() => { setPage(Math.floor((next - 1) / PAGE)); }, [next]);
  const [jump, setJump] = useState('');
  // Players never see a total: the map only goes as far as the page with their next level.
  const pages = Math.floor((next - 1) / PAGE) + 1;
  const first = page * PAGE + 1;
  const [jumpMsg, setJumpMsg] = useState<string | null>(null);
  const go = () => {
    const n = Math.floor(Number(jump));
    if (!n || n < 1) return;
    // Low round 9 (GAM-B18): a locked level says so instead of quietly opening another one.
    if (n > next) { setPage(Math.floor((next - 1) / PAGE)); setJumpMsg(`Level ${n.toLocaleString('en-IN')} is locked. Play level ${next.toLocaleString('en-IN')} to keep going.`); return; }
    setJumpMsg(null);
    const lvl = n;
    setPage(Math.floor((lvl - 1) / PAGE)); setJump(''); onPlay(lvl);
  };
  const th = themeFor(next), c = levelConfig(next), gi = GOAL_INFO[c.goal];
  const canResume = !!saved && validSave(saved.state) && saved.level <= next;
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--bottom-nav-h)+3rem)] w-full">
      <div className="max-w-xl mx-auto w-full">
        <div className="rounded-3xl bg-gradient-to-br from-teal-600/30 to-cyan-400/10 border border-white/10 p-4 mb-3 flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-white/60 text-xs font-bold uppercase tracking-widest">{progress.highestLevel >= MAX_LEVEL ? 'All levels done!' : 'Next up'}</p>
            <p className="text-white text-2xl font-black">Level {next.toLocaleString('en-IN')}</p>
            <p className="text-white/60 text-xs font-bold truncate">{gi.icon} {gi.name}{c.category ? ` · ${CATEGORY_INFO[c.category].icon} ${CATEGORY_INFO[c.category].label}` : ''} · {th.icon} {th.name}</p>
            <p className="text-yellow-300 text-xs font-bold flex items-center gap-1 mt-0.5"><Star className="w-3 h-3 fill-yellow-300" /> {progress.totalStars.toLocaleString('en-IN')} {progress.totalStars === 1 ? 'star' : 'stars'} · {progress.highestLevel.toLocaleString('en-IN')} {progress.highestLevel === 1 ? 'level' : 'levels'} cleared</p>
          </div>
          <button onClick={() => onPlay(next)} className="btn-primary px-6">Play</button>
        </div>
        {canResume && (
          <button onClick={() => onPlay(saved!.level)} className="w-full mb-3 rounded-2xl bg-gradient-to-r from-emerald-500/25 to-lime-400/10 border border-emerald-300/40 p-3 flex items-center gap-3 text-left active:scale-[0.98]">
            <span className="text-2xl">▶️</span>
            <span className="flex-1 min-w-0">
              <span className="block text-white font-black text-sm">Continue Level {saved!.level.toLocaleString('en-IN')}</span>
              <span className="block text-white/60 text-xs">Your saved game — {saved!.state.chain.filter((l) => !l.broke).length} words in the chain · score {saved!.state.score.toLocaleString('en-IN')}</span>
            </span>
          </button>
        )}
        <button onClick={onOnline} className="w-full mb-2 py-3 rounded-2xl bg-gradient-to-r from-teal-500/25 to-cyan-400/10 border border-teal-300/30 text-white font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98]">
          <Wifi className="w-4 h-4 text-teal-300" /> Word Chain with friends — online
        </button>
        <button onClick={onFriend} className="w-full mb-4 py-2.5 rounded-2xl bg-white/[0.03] border border-white/10 text-white/70 font-bold text-xs flex items-center justify-center gap-2 active:scale-[0.98]">
          <Users className="w-4 h-4" /> One phone, pass &amp; play
        </button>
        <div className="flex items-center gap-2 mb-3">
          <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} aria-label="Previous levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center disabled:opacity-30"><ChevronLeft className="w-4 h-4 text-white" /></button>
          <p className="flex-1 text-center text-white font-black text-sm">Levels {first.toLocaleString('en-IN')}–{Math.min(first + PAGE - 1, MAX_LEVEL).toLocaleString('en-IN')}</p>
          <button onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page >= pages - 1} aria-label="Next levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center disabled:opacity-30"><ChevronRight className="w-4 h-4 text-white" /></button>
        </div>
        <div className="flex gap-2 mb-3">
          <input value={jump} onChange={(e) => setJump(e.target.value.replace(/\D/g, '').slice(0, 5))} onKeyDown={(e) => e.key === 'Enter' && go()} inputMode="numeric" placeholder="Go to level…"
            className="flex-1 min-h-11 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none" aria-label="Level number" />
          <button onClick={go} aria-label="Go to this level" className="px-4 min-h-11 min-w-11 rounded-xl bg-white/10 text-white text-sm font-bold">Go</button>
        </div>
        {jumpMsg && <p role="status" className="text-amber-200 text-xs -mt-1 mb-3">{jumpMsg}</p>}
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: Math.min(PAGE, MAX_LEVEL - first + 1) }, (_, i) => first + i).map((lvl) => {
            const locked = lvl > next, st = starsOf(progress, lvl);
            const mark = lvl % 50 === 0 ? '👑' : lvl % 10 === 0 ? '🔥' : '';
            return (
              <button key={lvl} {...currentLevelProps(lvl === next)} disabled={locked} onClick={() => onPlay(lvl)} aria-label={`Level ${lvl}${locked ? ', locked' : st ? `, ${st} of 3 stars` : lvl === next ? ', play next' : ''}`}
                className={`aspect-square rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition active:scale-95
                  ${locked ? 'bg-white/[0.02] border-white/5 text-white/20' : lvl === next ? 'bg-teal-500/15 border-teal-300 text-white' : 'bg-white/5 border-white/10 text-white'}`}>
                {locked ? <Lock className="w-3.5 h-3.5" /> : <span className="text-sm font-black leading-none">{mark}{lvl}</span>}
                {!locked && <span className="text-[10px] leading-none text-yellow-300">{st ? '★'.repeat(st) + '☆'.repeat(3 - st) : canResume && saved?.level === lvl ? 'saved' : lvl === next ? 'play' : ''}</span>}
              </button>
            );
          })}
        </div>
        <p className="text-center text-white/60 text-xs mt-4">🔥 every 10th level is tough · 👑 every 50th is extra tough · a new place every 10 levels</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- screen

export default function WordChainScreen() {
  const [params, setParams] = useSearchParams();
  const nav = useGameNav(); // back buttons: one step, never out of SkrimChat (lib/gameNav.ts)
  const [progress, setProgress] = useState<Progress>(cachedProgress);
  const [saved, setSaved] = useState<LevelSave<SavedState> | null>(() => wcSave.local());
  const playing = Number(params.get('level')) || 0;
  const friend = params.get('friend') === '1';
  const challengeLevel = Math.min(MAX_LEVEL, Math.max(0, Math.floor(Number(params.get('challenge')) || 0)));
  const challenge = challengeLevel ? { by: (params.get('by') || 'Your friend').slice(0, 24), score: Math.max(0, Math.floor(Number(params.get('score')) || 0)) } : null;
  const lvl = challenge ? challengeLevel : playing;
  useEffect(() => { loadProgress().then(setProgress); wcSave.load().then(setSaved); }, [playing]);
  useEffect(() => { void loadDict().catch(() => {}); }, []); // start downloading the words early
  if (params.get('friends') === '1' || params.get('party')) return <WordChainFriends />;
  const play = (l: number) => nav.openLevel({ level: String(l) });
  const toMap = () => nav.toMap();
  const savedFor = !challenge && !friend && saved?.level === lvl && validSave(saved.state) ? saved : null;
  return (
    <div className="h-[100dvh] bg-[#06100f] flex flex-col overflow-hidden select-none">
      {lvl || friend ? (
        <Game key={friend ? 'friend' : `${lvl}-${challenge ? 'c' : 'l'}`} level={friend ? 1 : lvl} friend={friend} challenge={challenge} saved={savedFor} progress={progress} onProgress={setProgress} onMap={toMap} onNext={() => play(Math.min(MAX_LEVEL, lvl + 1))} />
      ) : (
        <>
          <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
            <button onClick={nav.exit} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <p className="text-white font-black text-lg">Word Chain 🔤</p>
            <div className="w-10" />
          </div>
          <LevelMap progress={progress} saved={saved} onPlay={play} onFriend={() => nav.openView({ friend: '1' })} onOnline={() => nav.openView({ friends: '1' })} />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the game

interface Hud { phase: State['phase']; letter: string; score: number; bot: number; lives: number; left: number; progress: number; secs: number; hints: number; chain: number }
const hudOf = (s: State): Hud => ({
  phase: s.phase, letter: s.letter, score: s.score, bot: s.botScore, lives: s.lives, left: turnsLeft(s), progress: goalProgress(s),
  secs: s.phase === 'you' || s.phase === 'p2' ? Math.max(0, Math.ceil(s.cfg.fuse - s.turnT)) : 0, hints: s.hints, chain: s.chain.length,
});
const sameHud = (a: Hud, b: Hud) => (Object.keys(a) as (keyof Hud)[]).every((k) => a[k] === b[k]);

function Game({ level, friend, challenge, saved, progress, onProgress, onMap, onNext }: {
  level: number; friend: boolean; challenge: { by: string; score: number } | null; saved: LevelSave<SavedState> | null;
  progress: Progress; onProgress: (p: Progress) => void; onMap: () => void; onNext: () => void;
}) {
  const unlocked = friend || !!challenge || level <= Math.min(MAX_LEVEL, progress.highestLevel + 1);
  const theme = useMemo(() => themeFor(friend ? 31 : level), [level, friend]);
  /** this attempt counts for levels, coins and the saved game (not pass & play, not a friend's challenge) */
  const counts = !friend && !challenge;
  const resumedRef = useRef(!!saved);
  const stateRef = useRef<State>(saved ? restore(level, saved.state) : newGame(level, friend));
  const [inviteOpen, setInviteOpen] = useState(false);
  const savedChain = useRef(-1);
  const cfg = stateRef.current.cfg;
  const [dict, setDict] = useState<Dict | null>(null);
  const [dictError, setDictError] = useState(false);
  const dictRef = useRef<Dict | null>(null);
  const scoreSave = useGameScoreSession('wordchain');
  const scoreSaveRef = useRef(scoreSave); scoreSaveRef.current = scoreSave;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<View>(freshView());
  const [mode, setMode] = useState<ViewMode>(initialMode);
  const r3dRef = useRef<Chain3D | null>(null);
  const [loading3d, setLoading3d] = useState(false);
  const switchMode = useCallback((m: ViewMode) => { setMode(m); try { localStorage.setItem(VIEW_KEY, m); } catch { /* ignore */ } }, []);
  const startedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState<Hud>(() => hudOf(stateRef.current));
  const hudRef = useRef(hud);
  const [typed, setTyped] = useState('');
  const typedRef = useRef(''); typedRef.current = typed;
  const [banner, setBanner] = useState<null | { fx: Fx; id: number }>(null);
  const [shakeId, setShakeId] = useState(0);
  const fxSeenRef = useRef(0);
  const finishedRef = useRef(false);
  const autoRef = useRef<null | ((s: State) => void)>(null);
  const [result, setResult] = useState<null | { won: boolean; stars: number; score: number }>(null);
  const gi = GOAL_INFO[cfg.goal];
  const newFeatures = useMemo(() => { if (friend) return []; const seen = seenFeatures(); return featuresOf(cfg).filter((f) => !seen.has(f.key)); }, [cfg, friend]);
  const saveNow = useCallback(() => {
    const s = stateRef.current;
    if (counts && startedRef.current && !finishedRef.current && (s.phase === 'you' || s.phase === 'bot')) wcSave.save(level, snapshot(s), true);
  }, [counts, level]);

  useEffect(() => {
    let alive = true;
    loadDict().then((d) => { if (alive) { dictRef.current = d; setDict(d); } }).catch(() => alive && setDictError(true));
    return () => { alive = false; };
  }, []);

  const setPause = useCallback((p: boolean) => {
    const s = stateRef.current;
    if (p && (!startedRef.current || s.phase === 'won' || s.phase === 'lost')) return;
    pausedRef.current = p; setPaused(p);
    if (p) saveNow();
  }, [saveNow]);
  const begin = useCallback(() => {
    if (startedRef.current || !dictRef.current) return;
    startedRef.current = true; setStarted(true);
    if (!friend) markSeen(featuresOf(stateRef.current.cfg).map((f) => f.key));
    if (counts) scoreSaveRef.current.beginSession();
    if (resumedRef.current) setBanner({ fx: { kind: 'skip', text: '▶️ Continuing your saved game', at: 0 }, id: -1 });
  }, [friend, counts]);
  useQuickStart(begin); // Improvements round 11 (GAM-I01)
  const restart = useCallback(() => {
    if (counts) wcSave.clear();
    resumedRef.current = false; savedChain.current = -1;
    stateRef.current = newGame(level, friend);
    viewRef.current = freshView();
    r3dRef.current?.dispose(); r3dRef.current = null; setRebuild((n) => n + 1);
    finishedRef.current = false; fxSeenRef.current = 0;
    pausedRef.current = false; setPaused(false);
    startedRef.current = false; setStarted(false);
    setResult(null); setTyped(''); setBanner(null);
    const h = hudOf(stateRef.current); hudRef.current = h; setHud(h);
    begin();
  }, [level, friend, begin, counts]);
  const [rebuild, setRebuild] = useState(0);
  const finish = useCallback((s: State) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const won = s.phase === 'won';
    const stars = starsFor(s);
    if (counts) {
      wcSave.clear();
      if (s.score > 0) void scoreSaveRef.current.submitFinalScore(s.score, { level, won });
      if (won) void saveLevel(level, stars as 1 | 2 | 3, s.score).then(onProgress);
    }
    if (won) setTimeout(() => confetti({ particleCount: 160, spread: 90, origin: { y: 0.5 } }), 250);
    try { navigator.vibrate?.(won ? [20, 40, 20] : 140); } catch { /* ignore */ }
    setTimeout(() => setResult({ won, stars, score: s.score }), 1100);
  }, [level, counts, onProgress]);
  const finishRef = useRef(finish); finishRef.current = finish;

  // ---- typing
  const myTurn = hud.phase === 'you' || hud.phase === 'p2';
  const send = useCallback(() => {
    const s = stateRef.current, d = dictRef.current;
    if (!d || !startedRef.current || pausedRef.current || finishedRef.current) return;
    if (s.phase !== 'you' && s.phase !== 'p2') return;
    // Low round 9 (GAM-B15): someone typing the whole word on a keyboard
    // ("apple" for A) gets "apple", not "aapple".
    const t = typedRef.current;
    const word = t.startsWith(s.letter) && !d.has(s.letter + t) && d.has(t) ? t : s.letter + t;
    const r = submit(s, d, word);
    if (r.ok) { setTyped(''); try { navigator.vibrate?.(15); } catch { /* ignore */ } }
    else {
      // a refused word is cleared, so the next try starts from the letter again
      setTyped('');
      setShakeId((n) => n + 1); try { navigator.vibrate?.([30, 30, 30]); } catch { /* ignore */ }
    }
  }, []);
  const press = useCallback((ch: string) => {
    if (!startedRef.current) { begin(); return; }
    if (pausedRef.current || finishedRef.current) return;
    const s = stateRef.current; if (s.phase !== 'you' && s.phase !== 'p2') return;
    setTyped((t) => (t.length < 14 ? t + ch.toLowerCase() : t));
  }, [begin]);
  const back = useCallback(() => setTyped((t) => t.slice(0, -1)), []);
  const hint = useCallback(() => {
    const s = stateRef.current, d = dictRef.current; if (!d) return;
    const h = takeHint(s, d); if (h) setTyped(h.slice(1));
  }, []);
  // new turn / new letter → clear the box
  const lastTurn = useRef('');
  useEffect(() => { const key = hud.phase + hud.letter + hud.chain; if (key !== lastTurn.current) { lastTurn.current = key; setTyped(''); } }, [hud.phase, hud.letter, hud.chain]);

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    const k = e.key;
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'Escape') { e.preventDefault(); setPause(!pausedRef.current); return; }
    if (result) { if (k === 'Enter') { e.preventDefault(); if (result.won && level < MAX_LEVEL && counts) onNext(); else restart(); } return; }
    if (!startedRef.current) { if (k === 'Enter' || k === ' ') { e.preventDefault(); begin(); } return; }
    if (pausedRef.current) { if (k === 'Enter' || k === ' ') { e.preventDefault(); setPause(false); } return; }
    if (k === 'Enter') { e.preventDefault(); send(); return; }
    if (k === 'Backspace') { e.preventDefault(); back(); return; }
    if (/^[a-zA-Z]$/.test(k)) { e.preventDefault(); press(k); }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current(e);
    const onHide = () => { if (document.hidden) setPause(true); };
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('blur', onHide);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('blur', onHide); };
  }, [setPause]);
  // leaving the screen mid-level keeps the game
  const saveRef = useRef(saveNow); saveRef.current = saveNow;
  useEffect(() => () => saveRef.current(), []);

  // ---- 3D view (downloaded when used; falls back to 2D)
  useEffect(() => {
    if (mode !== '3d' || !unlocked) return;
    const cv = canvasRef.current; if (!cv) return;
    let cancelled = false;
    setLoading3d(true);
    import('../lib/wordchain/render3d').then(({ create3D }) => {
      if (cancelled) return;
      r3dRef.current = create3D(cv, theme);
      setLoading3d(false);
    }).catch(() => { if (!cancelled) { setLoading3d(false); switchMode('2d'); } });
    return () => { cancelled = true; r3dRef.current?.dispose(); r3dRef.current = null; };
  }, [mode, unlocked, theme, switchMode, rebuild]);

  // ---- game loop (real time; paused when the app is hidden)
  useEffect(() => {
    const cv = canvasRef.current; if (!cv || !unlocked) return;
    const ctx = mode === '2d' ? cv.getContext('2d') : null;
    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const s = stateRef.current, d = dictRef.current;
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (d && startedRef.current && !pausedRef.current && s.phase !== 'won' && s.phase !== 'lost') {
        autoRef.current?.(s);
        tick(s, d, dt);
      }
      // banners from engine effects
      while (fxSeenRef.current < s.fx.length) {
        const f = s.fx[fxSeenRef.current++];
        if (f.kind === 'word' || f.kind === 'botword') continue;
        setBanner({ fx: f, id: fxSeenRef.current });
        if (f.kind === 'timeout') try { navigator.vibrate?.(120); } catch { /* ignore */ }
      }
      if (ctx) { ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); drawFrame(ctx, s, theme, viewRef.current, now); }
      else if (r3dRef.current) { try { r3dRef.current.draw(s, now); } catch { r3dRef.current = null; switchMode('2d'); } }
      const h = hudOf(s);
      if (!sameHud(h, hudRef.current)) { hudRef.current = h; setHud(h); }
      // after every turn (yours + the bot's), keep the game on the server + this phone
      if (s.phase === 'you' && s.chain.length !== savedChain.current && startedRef.current) { savedChain.current = s.chain.length; if (s.chain.length) saveRef.current(); }
      if ((s.phase === 'won' || s.phase === 'lost') && !finishedRef.current) finishRef.current(s);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [theme, unlocked, mode, switchMode]);
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 1600); return () => clearTimeout(t); }, [banner]);

  // dev-only hook so the automated test player can play through the real screen
  useEffect(() => {
    if (!(import.meta as any).env?.DEV) return;
    (window as any).__wordchain = {
      state: () => stateRef.current,
      start: begin,
      type: (w: string) => { setTyped(w.toLowerCase().slice(1)); setTimeout(send, 50); },
      autoplay: async (on: boolean) => {
        if (!on) { autoRef.current = null; return; }
        const { humanTurn } = await import('../lib/wordchain/autoPlayer');
        const r = rng(12345);
        let plan: { word: string | null; secs: number; key: string } | null = null;
        autoRef.current = (s: State) => {
          const d = dictRef.current; if (!d || s.phase !== 'you') { plan = null; return; }
          const key = s.letter + s.chain.length;
          if (!plan || plan.key !== key) { const p = humanTurn(s, d, r); plan = { ...p, secs: Math.min(p.secs * 0.3, s.cfg.fuse - 1), key }; }
          if (s.turnT >= plan.secs && plan.word) { setTyped(''); submit(s, d, plan.word); plan = null; }
        };
        begin();
      },
      retry: restart,
    };
    return () => { delete (window as any).__wordchain; };
  }, [begin, restart, send]);

  if (!unlocked) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <Lock className="w-10 h-10 text-white/40" />
        <p className="text-white font-black text-xl">Level {level.toLocaleString('en-IN')} is locked</p>
        <p className="text-white/50 text-sm">Finish level {(progress.highestLevel + 1).toLocaleString('en-IN')} first.</p>
        <button onClick={onMap} className="px-5 py-3 rounded-2xl bg-white/10 text-white font-bold">Back to levels</button>
      </div>
    );
  }

  const s = stateRef.current;
  const hearts = friend ? '' : '❤️'.repeat(Math.max(0, hud.lives)) + '🖤'.repeat(Math.max(0, cfg.lives - hud.lives));
  const goalChip = friend ? `P1 ${hud.score} · P2 ${hud.bot}`
    : cfg.goal === 'score' ? `🎯 ${hud.progress} / ${cfg.target}`
    : cfg.goal === 'words' ? `🔗 ${hud.progress} / ${cfg.target} words`
    : cfg.goal === 'long' ? `📏 ${hud.progress} / ${cfg.target} (${cfg.longLen}+ letters)`
    : `🤖 You ${hud.score} · Bot ${hud.bot}`;
  const who = friend ? (hud.phase === 'p2' ? 'Player 2' : 'Player 1') : 'Your';
  const turnText = hud.phase === 'bot' ? '🤖 Bot is thinking…' : myTurn ? `${who} turn — starts with ${hud.letter.toUpperCase()}` : '';
  const bannerColor = banner ? ({ timeout: 'text-red-300 border-red-400/50', bad: 'text-red-300 border-red-400/50', stump: 'text-cyan-300 border-cyan-400/50', skip: 'text-violet-200 border-violet-400/50', lost: 'text-red-300 border-red-400/50' } as Record<string, string>)[banner.fx.kind] ?? 'text-amber-300 border-amber-400/50' : '';
  const beat = !!challenge && !!result && result.won && result.score > challenge.score;
  const bannerText = banner ? (banner.fx.kind === 'won' ? (friend ? '🏁 Game over!' : '🏆 Level complete!') : banner.fx.kind === 'lost' ? (friend ? '🏁 Game over!' : '😵 Out of turns') : banner.fx.text) : '';

  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col pb-3">
      <div className="flex items-center justify-between px-4 pt-3 pb-2 shrink-0">
        <button onClick={onMap} aria-label="Back to levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <div className="text-center min-w-0">
          <p className="text-white font-black text-lg tracking-wide">{friend ? '👥 Friend match' : `${challenge ? '⚔️ ' : cfg.superTough ? '👑 ' : cfg.tough ? '🔥 ' : ''}Level ${level.toLocaleString('en-IN')}`}</p>
          <p className="text-teal-300 text-[11px] font-bold truncate">{friend ? 'Pass the phone after each word' : `${gi.icon} ${gi.name}${cfg.category ? ` · ${CATEGORY_INFO[cfg.category].icon} ${CATEGORY_INFO[cfg.category].label}` : ''} · ${theme.icon} ${theme.name}`}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setPause(!paused)} disabled={!started || !!result} aria-label={paused ? 'Resume' : 'Pause'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center disabled:opacity-30">
            {paused ? <Play className="w-4 h-4 text-white" /> : <Pause className="w-4 h-4 text-white" />}
          </button>
          <button onClick={restart} aria-label="Restart level" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><RotateCcw className="w-4 h-4 text-white" /></button>
          <button onClick={() => switchMode(mode === '3d' ? '2d' : '3d')} disabled={mode === '2d' && !hasWebGL()} aria-label={mode === '3d' ? 'Switch to 2D' : 'Switch to 3D'} title={mode === '3d' ? 'Switch to 2D' : 'Switch to 3D'}
            className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-[11px] font-black text-white disabled:opacity-30">{mode === '3d' ? '2D' : '3D'}</button>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-1.5 px-3 pb-2 text-[11px] font-bold shrink-0">
        {!friend && <span className="px-2.5 py-1 rounded-full bg-white/5 text-white/80">Score {hud.score}</span>}
        {challenge && <span className="px-2.5 py-1 rounded-full bg-white/5 text-orange-300">⚔️ {hud.score} / {challenge.score}</span>}
        <span className="px-2.5 py-1 rounded-full bg-white/5 text-white/90">{goalChip}</span>
        {!friend && <span className="px-2 py-1 rounded-full bg-white/5">{hearts}</span>}
        {cfg.goal !== 'words' && <span className="px-2.5 py-1 rounded-full bg-white/5 text-sky-300">{hud.left} turns left</span>}
        <span className="px-2.5 py-1 rounded-full bg-white/5 text-violet-300">{cfg.minLen}+ letters</span>
      </div>

      <div className="flex flex-col items-center px-3 shrink-0">
        <div className="relative w-full rounded-3xl overflow-hidden border border-white/10 shadow-2xl"
          style={{ maxWidth: 'min(460px, max(230px, calc(100dvh - 380px)))', aspectRatio: '1 / 1' }}>
          {mode === '2d'
            ? <canvas key="2d" ref={canvasRef} width={W * 2} height={H * 2} className="w-full h-full block" />
            : <canvas key={`3d${rebuild}`} ref={canvasRef} className="w-full h-full block" />}
          {loading3d && <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-white text-sm font-bold">Loading 3D…</div>}
          {started && myTurn && (
            <div className={`absolute right-3 top-3 px-2.5 py-1 rounded-full text-xs font-black ${hud.secs <= 4 ? 'bg-red-600 text-white animate-pulse' : 'bg-black/55 text-white'}`}>⏱ {hud.secs}s</div>
          )}
          <AnimatePresence>
            {banner && started && !result && (
              <motion.div key={banner.id} initial={{ opacity: 0, y: -12, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }}
                className={`absolute left-1/2 top-[22%] -translate-x-1/2 px-4 py-2 rounded-2xl bg-black/65 text-[15px] font-black whitespace-nowrap pointer-events-none border max-w-[94%] truncate ${bannerColor}`}>{bannerText}</motion.div>
            )}
          </AnimatePresence>
          {/* level intro (cinematic) */}
          <AnimatePresence>
            {!started && !result && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.08 }} transition={{ duration: 0.35 }}
                className="absolute inset-0 bg-black/70 flex flex-col items-center justify-start gap-1.5 p-4 text-center overflow-y-auto [&>*:first-child]:mt-auto [&>*:last-child]:mb-auto">
                <motion.p initial={{ x: -60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.1 }} className="text-white text-2xl font-black">
                  {friend ? '👥 Friend match' : challenge ? `⚔️ ${challenge.by}'s challenge` : cfg.superTough ? '👑 Extra tough level' : cfg.tough ? '🔥 Tough level' : `Level ${level.toLocaleString('en-IN')}`}
                </motion.p>
                <motion.p initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.2 }} className="text-teal-300 text-sm font-black">{theme.icon} {theme.name}</motion.p>
                <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.32 }}>
                  {friend
                    ? <p className="text-white/85 text-[13px]">8 words each — the higher score wins. Pass the phone after each word.</p>
                    : <>
                        <p className="text-white text-base font-black">{gi.icon} {gi.name}</p>
                        <p className="text-white/85 text-[13px]">{GOAL_TEXT[cfg.goal](cfg)}.</p>
                        {challenge && <p className="text-orange-300 text-[13px] font-black">⚔️ And score more than {challenge.by}'s {challenge.score.toLocaleString('en-IN')} points!</p>}
                        {cfg.category && <p className="text-amber-300 text-[13px] font-bold">{CATEGORY_INFO[cfg.category].icon} {CATEGORY_INFO[cfg.category].label}!</p>}
                      </>}
                  <p className="text-white/60 text-[11px] leading-snug mt-1">Each word starts with the last letter of the one before. Real words only, {cfg.minLen}+ letters, no repeats. ⏱ {Math.round(cfg.fuse)} s a turn{friend ? '' : ` · ${cfg.lives} ❤️`}.</p>
                </motion.div>
                {newFeatures.slice(0, 2).map((f, i) => (
                  <motion.div key={f.key} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.4 + i * 0.12, type: 'spring' }}
                    className="w-full max-w-[320px] rounded-2xl bg-teal-400/15 border border-teal-300/50 px-3 py-1.5 text-left">
                    <p className="text-teal-200 text-[11px] font-black tracking-widest">NEW! {f.icon} {f.title.toUpperCase()}</p>
                    <p className="text-white/85 text-[12px] leading-snug">{f.text}</p>
                  </motion.div>
                ))}
                {newFeatures.length > 2 && <p className="text-teal-200/90 text-[11px] font-bold">Also new: {newFeatures.slice(2).map((f) => `${f.icon} ${f.title}`).join(' · ')}</p>}
                {!challenge && <LevelRewardNote level={level} />}
                <motion.button initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.45, type: 'spring' }}
                  onClick={begin} disabled={!dict} className="mt-2 px-7 py-3 rounded-2xl font-black text-black bg-gradient-to-r from-teal-300 to-cyan-400 active:scale-95 disabled:opacity-50">
                  {dict ? (resumedRef.current ? '▶ CONTINUE' : "LET'S PLAY") : dictError ? 'Could not load words' : 'Loading words…'}
                </motion.button>
                {resumedRef.current && dict && <button onClick={restart} className="text-white/70 text-xs underline">Start the level again</button>}
                {dictError && <button onClick={() => window.location.reload()} className="text-white/70 text-xs underline">Try again</button>}
              </motion.div>
            )}
          </AnimatePresence>
          {paused && !result && (
            <button onClick={() => setPause(false)} className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center gap-2">
              <Play className="w-12 h-12 text-white" />
              <span className="text-white font-black text-lg">Paused</span>
              <span className="text-white/50 text-xs">{counts ? 'Saved — tap to continue' : 'Tap to continue'}</span>
            </button>
          )}
        </div>

        {/* the word box */}
        <div className="w-full mt-2" style={{ maxWidth: 460 }}>
          <p className="text-center text-white/60 text-[11px] font-bold h-4">{started ? turnText : ''}</p>
          <motion.div key={shakeId} animate={shakeId ? { x: [0, -10, 10, -6, 6, 0] } : {}} transition={{ duration: 0.35 }} className="flex items-center gap-2 mt-1">
            <div className={`flex-1 min-w-0 h-12 rounded-2xl border flex items-center px-3 gap-[2px] overflow-hidden ${myTurn && started ? 'bg-white/10 border-teal-300/50' : 'bg-white/5 border-white/10'}`}>
              {myTurn && started ? (
                <>
                  <span className="text-xl font-black text-violet-300 tracking-widest">{hud.letter.toUpperCase()}</span>
                  <span className="text-xl font-black text-white tracking-widest truncate">{typed.toUpperCase()}</span>
                  <span className="w-[2px] h-6 bg-teal-300 animate-pulse ml-0.5" />
                </>
              ) : <span className="text-white/30 text-sm font-bold">{hud.phase === 'bot' ? 'Wait for the bot…' : started ? '' : 'Press LET\'S PLAY'}</span>}
            </div>
            <button onClick={hint} disabled={!myTurn || !started || hud.hints <= 0} aria-label={`Hint (−${HINT_COST} points)`} title={`Hint (−${HINT_COST} points)`}
              className="h-12 px-3 rounded-2xl bg-white/5 border border-white/10 text-amber-300 font-black text-xs flex items-center gap-1 disabled:opacity-30"><Lightbulb className="w-4 h-4" />{hud.hints}</button>
            <button onClick={send} disabled={!myTurn || !started} className="h-12 px-4 rounded-2xl font-black text-black bg-gradient-to-r from-teal-300 to-cyan-400 active:scale-95 disabled:opacity-40">SEND</button>
          </motion.div>
          {/* on-screen keyboard */}
          <div className="mt-2 flex flex-col gap-1.5">
            {ROWS.map((row, ri) => (
              <div key={row} className="flex justify-center gap-1">
                {ri === 2 && <div className="w-[7%]" />}
                {[...row].map((ch) => (
                  <button key={ch} onPointerDown={(e) => { e.preventDefault(); press(ch); }}
                    className={`flex-1 max-w-[42px] h-10 rounded-lg font-black text-sm text-white active:scale-90 active:bg-teal-400/40 transition ${ch.toLowerCase() === hud.letter && myTurn && !typed ? 'bg-violet-500/40' : 'bg-white/10'}`}>{ch}</button>
                ))}
                {ri === 2 && <button onPointerDown={(e) => { e.preventDefault(); back(); }} aria-label="Delete" className="w-[13%] h-10 rounded-lg bg-white/10 text-white flex items-center justify-center active:scale-90"><Delete className="w-4 h-4" /></button>}
              </div>
            ))}
          </div>
          <p className="text-white/35 text-[10px] text-center mt-2 hidden sm:block">⌨️ Type on your keyboard · <b>Enter</b> send · <b>Backspace</b> delete · <b>Esc</b> pause</p>
        </div>
      </div>

      <AnimatePresence>
        {result && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.85, y: 30 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', damping: 16 }}
              className="bg-gradient-to-b from-[#0f2a28] to-[#071312] border border-teal-400/30 p-6 rounded-3xl max-w-xs w-full text-center shadow-2xl">
              {challenge ? (
                <>
                  <div className="text-5xl mb-2">{beat ? '🏆' : '⚔️'}</div>
                  <h3 className="text-2xl font-black text-white mb-1">{beat ? `You beat ${challenge.by}!` : `${challenge.by} wins this time`}</h3>
                  <p className="text-white/60 text-sm mb-1">You: {result.score.toLocaleString('en-IN')} · {challenge.by}: {challenge.score.toLocaleString('en-IN')}</p>
                  {!result.won && <p className="text-white/50 text-xs mb-3">You also need to finish the level to win the challenge.</p>}
                </>
              ) : friend ? (
                <>
                  <Trophy className="w-14 h-14 mx-auto text-yellow-400 mb-2" />
                  <h3 className="text-2xl font-black text-white mb-1">{s.score === s.botScore ? "It's a tie!" : s.score > s.botScore ? 'Player 1 wins! 🎉' : 'Player 2 wins! 🎉'}</h3>
                  <p className="text-white/70 text-sm mb-3">Player 1: {s.score} · Player 2: {s.botScore}</p>
                </>
              ) : result.won ? (
                <>
                  <Trophy className="w-14 h-14 mx-auto text-yellow-400 mb-2" />
                  <p className="text-sm font-bold text-white/50 uppercase tracking-widest">Level {level.toLocaleString('en-IN')}</p>
                  <h3 className="text-3xl font-black text-white mb-1">Shabash! 🎉</h3>
                  {level < MAX_LEVEL && <p className="text-green-400 text-sm font-bold mb-1">You're now on Level {(level + 1).toLocaleString('en-IN')}</p>}
                  <motion.p initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.25, type: 'spring' }} className="text-3xl tracking-widest text-yellow-300 mb-2"><span className="sr-only">{result.stars} of 3 stars</span><span aria-hidden="true">{'★'.repeat(result.stars)}</span><span aria-hidden="true" className="text-white/20">{'☆'.repeat(3 - result.stars)}</span></motion.p>
                </>
              ) : (
                <>
                  <div className="text-5xl mb-2">🔤</div>
                  <p className="text-sm font-bold text-white/50 uppercase tracking-widest">Level {level.toLocaleString('en-IN')}</p>
                  <h3 className="text-2xl font-black text-red-500 mb-1">Not this time!</h3>
                  <p className="text-white/60 text-xs mb-3">{cfg.goal === 'beat' ? 'Longer words and quick answers score more than the bot.' : cfg.goal === 'long' ? `Think of ${cfg.longLen}+ letter words — the 💡 hint can help.` : 'Answer quickly — a fast answer gets bonus points and keeps your combo.'}</p>
                </>
              )}
              {counts && (
                <div className="bg-black/30 rounded-2xl p-3 mb-4 border border-white/5 flex justify-around">
                  <div><div className="text-[10px] text-white/50 uppercase">Score</div><div className="text-lg font-black text-white">{result.score.toLocaleString('en-IN')}</div></div>
                  <div><div className="text-[10px] text-white/50 uppercase">Words</div><div className="text-lg font-black text-teal-300">{s.yourWords}</div></div>
                  {result.score > 0 && (
                    <div><div className="text-[10px] text-white/50 uppercase">Coins</div><div className="text-lg font-black text-[#FFD54A]">
                      {scoreSave.saveState === 'saved' ? `+${(scoreSave.coinsAwarded ?? 0).toLocaleString('en-IN')}` : scoreSave.saveState === 'failed' ? '—' : '…'}
                      {scoreSave.saveState === 'saved' && <ViewWalletLink />}
                    </div></div>
                  )}
                </div>
              )}
              {counts && scoreSave.saveState === 'failed' && (
                <div className="text-red-400 text-[11px] bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2 mb-3">
                  {scoreSave.saveMessage}
                  {scoreSave.canRetry && <button onClick={() => scoreSave.retry(result.score)} className="ml-2 underline font-bold">Retry</button>}
                </div>
              )}
              <div className="flex flex-col gap-2.5">
                {counts && result.won && level < MAX_LEVEL && (
                  <button onClick={onNext} className="w-full py-3.5 font-black text-black bg-gradient-to-r from-teal-300 to-cyan-400 rounded-xl active:scale-95">PLAY LEVEL {(level + 1).toLocaleString('en-IN')} →</button>
                )}
                {counts && result.won && level >= MAX_LEVEL && <p className="text-teal-300 font-black text-sm">🎉 You've finished every level! 🎉</p>}
                {!friend && result.won && (
                  <button onClick={() => setInviteOpen(true)} className="w-full py-3 font-black text-white bg-gradient-to-r from-teal-500 to-cyan-600 rounded-xl flex justify-center items-center gap-2 active:scale-95"><Swords className="w-4 h-4" /> CHALLENGE A FRIEND</button>
                )}
                {(friend || !result.won || challenge) && (
                  <button onClick={restart} className="w-full py-3.5 font-black text-white bg-gradient-to-r from-[#FF4444] to-[#FFCC00] rounded-xl flex justify-center items-center gap-2 active:scale-95"><RefreshCw className="w-4 h-4" /> {friend ? 'PLAY AGAIN' : 'TRY AGAIN'}</button>
                )}
                <div className="flex gap-2">
                  {counts && result.won && <button onClick={restart} className="flex-1 py-2.5 font-bold bg-white/5 border border-white/10 text-white/70 rounded-xl text-xs">Replay</button>}
                  <button onClick={onMap} className="flex-1 py-2.5 font-bold bg-white/5 border border-white/10 text-white/70 rounded-xl text-xs">{friend ? 'Back' : challenge ? 'My levels' : 'All levels'}</button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {!friend && (
        <GameInviteModal isOpen={inviteOpen} onClose={() => setInviteOpen(false)} gameId="wordchain" gameLabel="Word Chain" gameEmoji="🔤"
          link={`/games/wordchain?challenge=${level}&score=${s.score}&by=${encodeURIComponent(myPartyName())}`}
          message={`⚔️ Can you beat me on Word Chain Level ${level}? I scored ${s.score.toLocaleString('en-IN')} points!`} />
      )}
    </div>
  );
}
