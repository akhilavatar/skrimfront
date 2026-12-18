/**
 * Bluff Quiz, level-based (10,000 levels of "fool the table" trivia).
 *
 * - Level map: continue, a saved half-played level, pages of 100, go-to,
 *   stars, "Play with friends" (BluffFriends.tsx: an online room for 2–8 by
 *   code) and "Classic mode" (BluffQuizClassicScreen: the old quick game).
 * - The game (lib/bluff/engine.ts): 4–8 rounds from ~10,000 questions (3,000
 *   strange-but-true + 7,000 short-answer trivia; new ones first). Each
 *   round: write a fake answer (type it, or tap a suggestion), then spot the
 *   truth among everyone's bluffs at a 3D card table. Points for finding the
 *   truth and for every bot your bluff fools. Goals: find the truth /
 *   fool the bots / finish on top / boss (every 50th). Lifelines: 🔍 remove
 *   a fake (L4+), ✂️ half the fakes (L12+). 3D table or 2D.
 * - Restart keeps the level; a new attempt after it ends. A half-played
 *   level is saved on the server + this phone (levelSave.ts).
 * - "Challenge a friend" after a win: beat my score on this level.
 * - Keys: Enter sends the bluff, 1–8 pick a card, Shift+E/F lifelines,
 *   Esc pause. One score session per attempt.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, RotateCcw, Trophy, RefreshCw, Lock, Star, Pause, Play, Users, Volume2, VolumeX, Swords } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import { readChallengeContext } from '../lib/challengeFlow';
import BluffQuizClassicScreen from './BluffQuizClassicScreen';
import BluffFriends from './BluffFriends';
import { current, GOAL_TEXT, levelConfig, MAX_LEVEL, newGame, REVEAL_TIME, scoreOf, skipReveal, starsFor, takeElim, takeHalf, themeById, tick, vote, writeBluff, type Ev, type LevelConfig, type State } from '../lib/bluff/engine';
import { votePlan, writePlan } from '../lib/bluff/autoPlayer';
import { CATS } from '../lib/bluff/cats';
import { loadBank, type LoadedBank } from '../lib/bluff/loadBank';
import { BOT_AVATARS, BOSS_AVATAR, attemptOf, featuresOf, markAsked, markSeen, nextAttempt, playEvents, seenFeatures, seenQuestions, sfx } from '../lib/bluff/ui';
import { cachedProgress, loadProgress, saveLevel, bluffSave, starsOf, type Progress, type SavedState } from '../lib/bluff/progress';
import { myPartyName } from '../lib/quiz/partyApi';
import type { LevelSave } from '../lib/levelSave';
import { BluffStage, hasWebGL, type ViewMode } from '../components/bluff/BluffStage';
import { BluffPanel } from '../components/bluff/BluffPanel';
import { GameInviteModal } from '../components/GameInviteModal';
import { useGameNav } from '../lib/gameNav';
import { ViewWalletLink } from '../components/games/ViewWalletLink';
import { LevelRewardNote } from '../components/games/LevelRewardNote';
import { currentLevelProps, useScrollToCurrentLevel, useQuickStart } from '../lib/games/round11';

const PAGE = 100;
const VIEW_KEY = 'bluff_view';
function initialMode(): ViewMode {
  try { const v = localStorage.getItem(VIEW_KEY); if (v === '2d') return '2d'; if (v === '3d') return hasWebGL() ? '3d' : '2d'; } catch { /* ignore */ }
  return hasWebGL() ? '3d' : '2d';
}
const GOAL_INFO: Record<LevelConfig['goal'], { icon: string; name: string }> = {
  truth: { icon: '🕵️', name: 'Find the truth' }, fool: { icon: '😈', name: 'Fool the bots' }, win: { icon: '🏆', name: 'Top the table' }, boss: { icon: '🎩', name: 'Boss battle' },
};

// ---------------------------------------------------------------- level map

function LevelMap({ progress, saved, onPlay, onFriends, onClassic }: { progress: Progress; saved: LevelSave<SavedState> | null; onPlay: (level: number) => void; onFriends: () => void; onClassic: () => void }) {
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
  const c = levelConfig(next), th = themeById(c.theme), gi = GOAL_INFO[c.goal];
  const canResume = saved && saved.level <= next;
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--bottom-nav-h)+3rem)] w-full">
      <div className="max-w-xl mx-auto w-full">
        {canResume && (
          <button onClick={() => onPlay(saved!.level)} className="w-full mb-3 rounded-2xl bg-gradient-to-r from-emerald-500/25 to-lime-400/10 border border-emerald-300/40 p-3 flex items-center gap-3 text-left active:scale-[0.98]">
            <span className="text-2xl">▶️</span>
            <span className="flex-1 min-w-0">
              <span className="block text-white font-black text-sm">Continue Level {saved!.level.toLocaleString('en-IN')}</span>
              <span className="block text-white/60 text-xs">Your saved game — round {(saved!.state.qi ?? 0) + 1}</span>
            </span>
            <ChevronRight className="w-4 h-4 text-white/60" />
          </button>
        )}
        <div className="rounded-3xl bg-gradient-to-br from-emerald-500/30 via-amber-500/10 to-lime-500/30 border border-white/10 p-4 mb-3 flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-white/60 text-xs font-bold uppercase tracking-widest">{progress.highestLevel >= MAX_LEVEL ? 'All levels done!' : 'Next up'}</p>
            <p className="text-white text-2xl font-black">Level {next.toLocaleString('en-IN')}</p>
            <p className="text-white/60 text-xs font-bold truncate">{gi.icon} {gi.name} · {th.icon} {th.name} · {c.n} rounds</p>
            <p className="text-yellow-300 text-xs font-bold flex items-center gap-1 mt-0.5"><Star className="w-3 h-3 fill-yellow-300" /> {progress.totalStars.toLocaleString('en-IN')} {progress.totalStars === 1 ? 'star' : 'stars'} · {progress.highestLevel.toLocaleString('en-IN')} {progress.highestLevel === 1 ? 'level' : 'levels'} cleared</p>
          </div>
          <button onClick={() => onPlay(next)} className="btn-primary px-6">Play</button>
        </div>
        <button onClick={onFriends} className="w-full mb-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-white font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98]">
          <Users className="w-4 h-4" /> Bluff night with friends — online
        </button>
        <button onClick={onClassic} className="w-full -mt-2 mb-4 py-2.5 rounded-2xl bg-white/[0.03] border border-white/10 text-white/70 font-bold text-xs active:scale-[0.98]">
          🗂️ Classic mode — the quick pass &amp; play game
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
                  ${locked ? 'bg-white/[0.02] border-white/5 text-white/20' : lvl === next ? 'bg-amber-500/15 border-amber-300 text-white' : 'bg-white/5 border-white/10 text-white'}`}>
                {locked ? <Lock className="w-3.5 h-3.5" /> : <span className="text-sm font-black leading-none">{mark}{lvl}</span>}
                {!locked && <span className="text-[10px] leading-none text-yellow-300">{st ? '★'.repeat(st) + '☆'.repeat(3 - st) : saved?.level === lvl ? 'saved' : lvl === next ? 'play' : ''}</span>}
              </button>
            );
          })}
        </div>
        <p className="text-center text-white/60 text-xs mt-4">🔥 every 10th level is tough · 👑 every 50th is a boss battle · new questions every level</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- screen

export default function BluffQuizScreen() {
  const [params, setParams] = useSearchParams();
  const nav = useGameNav(); // back buttons: one step, never out of SkrimChat (lib/gameNav.ts)
  const chatChallenge = readChallengeContext(params);
  const [progress, setProgress] = useState<Progress>(cachedProgress);
  const [saved, setSaved] = useState<LevelSave<SavedState> | null>(() => bluffSave.local());
  const [bank, setBank] = useState<LoadedBank | null>(null);
  const [bankError, setBankError] = useState(false);
  const playing = Number(params.get('level')) || 0;
  const challengeLevel = Math.min(MAX_LEVEL, Math.max(0, Math.floor(Number(params.get('challenge')) || 0)));
  const challenge = challengeLevel ? { by: (params.get('by') || 'Your friend').slice(0, 24), score: Math.max(0, Math.floor(Number(params.get('score')) || 0)) } : null;
  useEffect(() => { loadProgress().then(setProgress); bluffSave.load().then(setSaved); }, [playing]);
  const lvl = challenge ? challengeLevel : playing;
  useEffect(() => { if (lvl && !bank) loadBank().then(setBank).catch(() => setBankError(true)); }, [lvl, bank]);
  if (chatChallenge || params.get('classic') === '1') return <BluffQuizClassicScreen />;
  if (params.get('friends') === '1' || params.get('party')) return <BluffFriends />;
  const play = (l: number) => nav.openLevel({ level: String(l) });
  const toMap = () => nav.toMap();
  return (
    <div className="h-[100dvh] bg-[#06120c] flex flex-col overflow-hidden select-none">
      {lvl ? (
        bank ? (
          <Game key={`${lvl}-${challenge ? 'c' : 'l'}`} bank={bank} level={lvl} challenge={challenge} progress={progress} saved={!challenge && saved?.level === lvl ? saved : null}
            onProgress={setProgress} onMap={toMap} onNext={() => play(Math.min(MAX_LEVEL, playing + 1))} />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center p-6">
            {bankError ? (
              <>
                <p className="text-white font-black">Couldn't load the questions</p>
                <button onClick={() => { setBankError(false); loadBank().then(setBank).catch(() => setBankError(true)); }} className="px-5 py-2.5 rounded-xl bg-white/10 text-white font-bold">Try again</button>
                <button onClick={toMap} className="text-white/60 text-sm underline">Back to levels</button>
              </>
            ) : (
              <>
                <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.2, ease: 'linear' }} className="text-4xl">🃏</motion.div>
                <p className="text-white/70 font-bold text-sm">Shuffling the cards…</p>
              </>
            )}
          </div>
        )
      ) : (
        <>
          <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
            <button onClick={nav.exit} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <p className="text-white font-black text-lg">Bluff Quiz 🃏</p>
            <div className="w-10" />
          </div>
          <LevelMap progress={progress} saved={saved} onPlay={play} onFriends={() => nav.openView({ friends: '1' })} onClassic={() => nav.openView({ classic: '1' })} />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the game

function restore(level: number, sv: SavedState): State { return { ...(sv as unknown as State), cfg: levelConfig(level), events: [] }; }
function snapshot(s: State): SavedState { const { cfg: _c, events: _e, ...rest } = s; void _c; void _e; return JSON.parse(JSON.stringify(rest)) as SavedState; }

function Game({ bank, level, challenge, progress, saved, onProgress, onMap, onNext }: {
  bank: LoadedBank; level: number; challenge: { by: string; score: number } | null; progress: Progress; saved: LevelSave<SavedState> | null;
  onProgress: (p: Progress) => void; onMap: () => void; onNext: () => void;
}) {
  const unlocked = !!challenge || level <= Math.min(MAX_LEVEL, progress.highestLevel + 1);
  const resumedRef = useRef(!!saved && Array.isArray(saved.state.qs) && saved.state.qs.length > 0 && Array.isArray(saved.state.cards));
  const attemptRef = useRef(challenge ? Math.floor(Math.random() * 1e6) : attemptOf(level));
  const fresh = useCallback(() => newGame(level, attemptRef.current, bank.bank, challenge ? undefined : seenQuestions(), 'You'), [level, bank, challenge]);
  const stateRef = useRef<State>(resumedRef.current ? restore(level, saved!.state) : fresh());
  const cfg = stateRef.current.cfg;
  const theme = themeById(cfg.theme);
  const avatars = useMemo(() => ['😎', ...stateRef.current.players.slice(1).map((_, i) => (cfg.goal === 'boss' && i === 0 ? BOSS_AVATAR : BOT_AVATARS[(level + i) % BOT_AVATARS.length]))], [cfg.goal, level]);
  const clock = useRef(0);
  const lastNow = useRef(0);
  const lastUi = useRef(0);
  const scoreSave = useGameScoreSession('bluff');
  const scoreSaveRef = useRef(scoreSave); scoreSaveRef.current = scoreSave;
  const [mode, setMode] = useState<ViewMode>(initialMode);
  const [rebuild, setRebuild] = useState(0);
  const switchMode = useCallback((m: ViewMode) => { setMode(m); try { localStorage.setItem(VIEW_KEY, m); } catch { /* ignore */ } }, []);
  const startedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(sfx.muted);
  const finishedRef = useRef(false);
  const autoRef = useRef(false);
  const autoPlan = useRef<{ qi: number; w?: { at: number; text: string }; v?: { at: number; card: number } }>({ qi: -1 });
  const [message, setMessage] = useState('');
  const [banner, setBanner] = useState<null | { text: string; tone: string; id: number }>(null);
  const [result, setResult] = useState<null | { won: boolean; stars: number; score: number }>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [, force] = useState(0);
  const newFeatures = useMemo(() => { const seen = seenFeatures(); return featuresOf(cfg).filter((f) => !seen.has(f.key)); }, [cfg]);
  const gi = GOAL_INFO[cfg.goal];
  const say = (text: string, tone = 'text-white') => setBanner({ text, tone, id: Date.now() + Math.random() });

  const setPause = useCallback((p: boolean) => {
    const s = stateRef.current;
    if (p && (!startedRef.current || !(s.phase === 'write' || s.phase === 'vote' || s.phase === 'reveal'))) return;
    pausedRef.current = p; setPaused(p);
    if (p && !finishedRef.current && !challenge) bluffSave.save(level, snapshot(s), true);
  }, [level, challenge]);
  const begin = useCallback(() => {
    if (startedRef.current) return;
    startedRef.current = true; setStarted(true);
    markSeen(featuresOf(stateRef.current.cfg).map((f) => f.key));
    if (!challenge) scoreSaveRef.current.beginSession();
    const q = current(stateRef.current); if (q && !challenge) markAsked(q.id);
    sfx.play('turn');
    if (resumedRef.current) say('▶️ Continuing your saved game', 'text-emerald-300');
    else say(`${theme.icon} ${theme.name} — round 1!`, 'text-amber-200');
  }, [challenge, theme]);
  useQuickStart(begin); // Improvements round 11 (GAM-I01)
  const restart = useCallback(() => {
    if (!challenge) bluffSave.clear();
    resumedRef.current = false;
    stateRef.current = fresh();
    autoPlan.current = { qi: -1 };
    setRebuild((n) => n + 1);
    finishedRef.current = false;
    pausedRef.current = false; setPaused(false);
    startedRef.current = false; setStarted(false);
    setResult(null); setBanner(null); setMessage('');
    begin();
  }, [begin, challenge, fresh]);
  const finish = useCallback((s: State) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const won = s.phase === 'won', stars = starsFor(s), score = scoreOf(s);
    if (!challenge) {
      bluffSave.clear();
      nextAttempt(level); attemptRef.current = attemptOf(level);
      if (score > 0) void scoreSaveRef.current.submitFinalScore(score, { level, won });
      if (won) void saveLevel(level, stars as 1 | 2 | 3, score).then(onProgress);
    }
    if (won) setTimeout(() => confetti({ particleCount: 170, spread: 100, origin: { y: 0.45 } }), 300);
    try { navigator.vibrate?.(won ? [20, 40, 20] : 140); } catch { /* ignore */ }
    setTimeout(() => setResult({ won, stars, score }), 1900);
  }, [level, onProgress, challenge]);

  // ---- your moves
  const act = useCallback((fn: (s: State) => boolean | void) => {
    if (!startedRef.current) { begin(); return; }
    if (pausedRef.current) return;
    if (fn(stateRef.current) !== false) force((n) => n + 1);
  }, [begin]);
  const doBluff = (text: string, typed: boolean) => act((s) => {
    const r = writeBluff(s, 0, text, typed);
    if (r === 'truth') { setMessage("😮 That's the real answer! Write a fake one."); try { navigator.vibrate?.([40, 30, 40]); } catch { /* ignore */ } return false; }
    if (r === 'empty') { setMessage('Write something first.'); return false; }
    setMessage(''); return r === 'ok';
  });
  const doVote = (k: number) => act((s) => vote(s, 0, k));
  const doSkipReveal = () => act((s) => skipReveal(s));
  const toggleMute = () => { const m = !sfx.muted; sfx.setMuted(m); setMuted(m); };

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    const k = e.key;
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (k === 'Escape') { e.preventDefault(); setPause(!pausedRef.current); return; }
    if (result) { if (k === 'Enter' || k === ' ') { e.preventDefault(); if (result.won && level < MAX_LEVEL && !challenge) onNext(); else restart(); } return; }
    if (pausedRef.current) { if (k === ' ' || k === 'Enter') { e.preventDefault(); setPause(false); } return; }
    if ((k === ' ' || k === 'Enter') && !startedRef.current) { e.preventDefault(); begin(); return; }
    const s = stateRef.current;
    if (s.phase === 'vote' && /^[1-8]$/.test(k)) { e.preventDefault(); doVote(Number(k) - 1); return; }
    if (e.shiftKey) { const u = k.toUpperCase(); if (u === 'E') act(takeElim); else if (u === 'F') act(takeHalf); else if (u === 'P') setPause(!pausedRef.current); else if (u === 'R') restart(); else if (u === 'M') toggleMute(); }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current(e);
    const onHide = () => { if (document.hidden) setPause(true); };
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('blur', onHide);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('blur', onHide); };
  }, [setPause]);
  useEffect(() => () => {
    const s = stateRef.current;
    if (!challenge && startedRef.current && !finishedRef.current && (s.phase === 'write' || s.phase === 'vote' || s.phase === 'reveal')) bluffSave.save(level, snapshot(s), true);
  }, [level, challenge]);

  // ---- per frame: time moves on; autoplay plays like a person
  const before = (now: number) => {
    const dt = Math.min(0.1, Math.max(0, now - lastNow.current)); lastNow.current = now;
    const s = stateRef.current;
    if (!startedRef.current || !(s.phase === 'write' || s.phase === 'vote' || s.phase === 'reveal')) return;
    if (autoRef.current) {
      const ap = autoPlan.current;
      if (ap.qi !== s.qi) autoPlan.current = { qi: s.qi };
      if (s.phase === 'write' && s.t >= 0 && s.players[0].bluff === null) { ap.w ??= writePlan(s, Math.random); if (s.t >= ap.w.at) writeBluff(s, 0, ap.w.text, false); }
      if (s.phase === 'vote' && s.players[0].vote < 0) { ap.v ??= votePlan(s, Math.random); if (s.t >= ap.v.at) vote(s, 0, ap.v.card); }
    }
    tick(s, dt);
    if (now - lastUi.current > 0.1) { lastUi.current = now; force((n) => (n + 1) % 1e6); }
  };
  const after = (_now: number, evs: Ev[]) => {
    const s = stateRef.current;
    playEvents(evs, 0);
    for (const e of evs) {
      if (e.k === 'ask') { setMessage(''); const q = current(s); if (q && !challenge) markAsked(q.id); }
      else if (e.k === 'cards') say(s.players[0].bluff ? '🃏 Cards are down — spot the truth!' : "⏰ Too slow to bluff — now spot the truth!", 'text-sky-200');
      else if (e.k === 'reveal') {
        const fooled = e.fooledBy.filter((x) => x === 0).length;
        if (e.votes[0] === e.truth) say(`🕵️ You found the truth!${fooled ? ` · 😈 fooled ${fooled}` : ''}`, 'text-emerald-300');
        else if (e.votes[0] >= 0) say(`😵 Fooled${e.fooledBy[0] > 0 ? ` by ${s.players[e.fooledBy[0]].name}` : ''}!${fooled ? ` · but you fooled ${fooled}` : ''}`, 'text-red-300');
        else say(fooled ? `😈 You fooled ${fooled}!` : '⏰ Time up!', 'text-amber-200');
      } else if (e.k === 'goal') say('🎯 Goal reached!', 'text-yellow-200');
      else if (e.k === 'elim') say('🔍 One fake gone', 'text-sky-200');
      else if (e.k === 'half') say('✂️ Half the fakes gone', 'text-fuchsia-200');
    }
    if (!challenge && evs.some((e) => e.k === 'reveal') && s.phase === 'reveal') bluffSave.save(level, snapshot(s));
    if ((s.phase === 'won' || s.phase === 'lost') && !finishedRef.current) finish(s);
    force((n) => (n + 1) % 1e6);
  };
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 1900); return () => clearTimeout(t); }, [banner]);

  // dev-only hook so the automated test player can play through the real screen
  useEffect(() => {
    if (!(import.meta as any).env?.DEV) return;
    (window as any).__bluff = {
      state: () => stateRef.current, start: begin, bluff: doBluff, vote: doVote,
      autoplay: (on: boolean) => { autoRef.current = on; if (on) begin(); }, retry: restart,
    };
    return () => { delete (window as any).__bluff; };
  });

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
  const you = s.players[0];
  const q = current(s);
  const myName = myPartyName();
  const challengeLink = `/games/bluffquiz?challenge=${level}&score=${you.score}&by=${encodeURIComponent(myName)}`;
  const beat = challenge && result && you.score > challenge.score;
  const shownNo = Math.min(s.qi + 1, s.qs.length);
  const top = Math.max(...s.players.slice(1).map((p) => p.score));
  const goalLine = cfg.goal === 'truth' ? `🕵️ ${you.found} / ${cfg.need} truths` : cfg.goal === 'fool' ? `😈 ${you.fooled} / ${cfg.need} fooled` : `🏆 best bot ${top.toLocaleString('en-IN')}`;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col pb-4">
      <div className="flex items-center justify-between px-3 pt-3 pb-2 shrink-0 gap-1">
        <button onClick={onMap} aria-label="Back to levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center shrink-0"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <div className="text-center min-w-0 flex-1">
          <p className="text-white font-black text-lg tracking-wide truncate">{challenge ? '⚔️ ' : cfg.superTough ? '🎩 ' : cfg.tough ? '🔥 ' : ''}Level {level.toLocaleString('en-IN')}</p>
          <p className="text-amber-300 text-[11px] font-bold truncate">{challenge ? `Beat ${challenge.by}'s ${challenge.score.toLocaleString('en-IN')} points` : `${gi.icon} ${gi.name} · ${theme.icon} ${theme.name}`}</p>
        </div>
        <div className="flex gap-1.5 shrink-0">
          <button onClick={toggleMute} aria-label={muted ? 'Sound on' : 'Sound off'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center">{muted ? <VolumeX className="w-4 h-4 text-white/60" /> : <Volume2 className="w-4 h-4 text-white" />}</button>
          <button onClick={() => setPause(!paused)} disabled={!started || !!result} aria-label={paused ? 'Resume' : 'Pause'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center disabled:opacity-30">
            {paused ? <Play className="w-4 h-4 text-white" /> : <Pause className="w-4 h-4 text-white" />}
          </button>
          <button onClick={restart} aria-label="Restart level" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><RotateCcw className="w-4 h-4 text-white" /></button>
          <button onClick={() => switchMode(mode === '3d' ? '2d' : '3d')} disabled={mode === '2d' && !hasWebGL()} aria-label={mode === '3d' ? 'Switch to 2D' : 'Switch to 3D'} title={mode === '3d' ? 'Switch to 2D' : 'Switch to 3D'}
            className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-[11px] font-black text-white disabled:opacity-30">{mode === '3d' ? '2D' : '3D'}</button>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-1.5 px-3 pb-2 text-[11px] font-bold shrink-0">
        <span className="px-2.5 py-1 rounded-full bg-white/5 text-white/80">🃏 Round {shownNo} / {s.qs.length}</span>
        <span className="px-2.5 py-1 rounded-full bg-white/5 text-amber-200">⭐ {you.score.toLocaleString('en-IN')}</span>
        {!challenge && <span className="px-2.5 py-1 rounded-full bg-white/5 text-emerald-200">{goalLine}</span>}
        {challenge && <span className="px-2.5 py-1 rounded-full bg-white/5 text-orange-300">⚔️ {you.score.toLocaleString('en-IN')} / {challenge.score.toLocaleString('en-IN')}</span>}
      </div>

      <div className="flex flex-col items-center px-3 shrink-0">
        <BluffStage stateRef={stateRef} clockRef={clock} pausedRef={pausedRef} mode={mode} onFail3d={() => switchMode('2d')} rebuild={rebuild}
          avatars={avatars} hue={theme.hue} me={0} before={before} after={after}>
          <AnimatePresence>
            {banner && started && !result && (
              <motion.div key={banner.id} initial={{ opacity: 0, y: 12, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }}
                className={`absolute left-1/2 bottom-2 -translate-x-1/2 px-4 py-1.5 rounded-2xl bg-black/75 text-[13px] font-black pointer-events-none border border-white/15 max-w-[94%] text-center ${banner.tone}`}>{banner.text}</motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {!started && !result && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.08 }} transition={{ duration: 0.35 }}
                className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center gap-1.5 p-3 text-center overflow-y-auto z-10">
                <motion.p initial={{ x: -60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.1 }} className="text-white text-2xl font-black">
                  {challenge ? `⚔️ ${challenge.by}'s challenge` : cfg.superTough ? '🎩 Boss battle!' : cfg.tough ? '🔥 Tough level' : `Level ${level.toLocaleString('en-IN')}`}
                </motion.p>
                <motion.p initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.2 }} className="text-amber-300 text-sm font-black">{theme.icon} {theme.name} · {cfg.n} rounds · {cfg.bots} bots</motion.p>
                <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.32 }}>
                  <p className="text-white text-base font-black">{gi.icon} {gi.name}</p>
                  <p className="text-white/85 text-[13px]">{challenge ? `Score more than ${challenge.score.toLocaleString('en-IN')} points.` : `${GOAL_TEXT[cfg.goal](cfg)}.`}</p>
                  <p className="text-white/60 text-[11px] mt-0.5">✍️ write a fake answer → 🃏 spot the real one</p>
                </motion.div>
                {newFeatures.slice(0, 2).map((f, i) => (
                  <motion.div key={f.key} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.4 + i * 0.12, type: 'spring' }}
                    className="w-full max-w-[320px] rounded-2xl bg-amber-400/15 border border-amber-300/50 px-3 py-1.5 text-left">
                    <p className="text-amber-200 text-[11px] font-black tracking-widest">NEW! {f.icon} {f.title.toUpperCase()}</p>
                    <p className="text-white/85 text-[12px] leading-snug">{f.text}</p>
                  </motion.div>
                ))}
                {newFeatures.length > 2 && <p className="text-amber-200/90 text-[11px] font-bold">Also new: {newFeatures.slice(2).map((f) => `${f.icon} ${f.title}`).join(' · ')}</p>}
                {!challenge && <LevelRewardNote level={level} />}
                <motion.button initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.45 + Math.min(2, newFeatures.length) * 0.12, type: 'spring' }}
                  onClick={begin} className="mt-1 px-7 py-3 rounded-2xl font-black text-black bg-gradient-to-r from-amber-300 to-orange-400 active:scale-95">
                  {resumedRef.current ? '▶ CONTINUE' : "LET'S PLAY"}
                </motion.button>
                {resumedRef.current && <button onClick={restart} className="text-white/70 text-xs underline">Start the level again</button>}
              </motion.div>
            )}
          </AnimatePresence>
          {paused && !result && (
            <button onClick={() => setPause(false)} className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center gap-2 z-10">
              <Play className="w-12 h-12 text-white" />
              <span className="text-white font-black text-lg">Paused</span>
              <span className="text-white/50 text-xs">{challenge ? 'Tap to continue' : 'Saved — tap to continue'}</span>
            </button>
          )}
        </BluffStage>

        {started && q && !result && !paused && (
          <BluffPanel s={s} me={0} avatars={avatars} catLabel={`${CATS[q.cat]?.icon ?? '🃏'} ${CATS[q.cat]?.name ?? ''}`} message={message}
            onBluff={doBluff} onVote={doVote} lifelines={{ elims: s.left.elims, halves: s.left.halves, onElim: () => act(takeElim), onHalf: () => act(takeHalf) }} />
        )}
        {/* Round 11 (GAM-I10): the reveal pause counts down and can be skipped. */}
        {started && !result && !paused && s.phase === 'reveal' && !s.cfg.friends && (
          <button onClick={doSkipReveal} className="mt-2 min-h-11 px-5 rounded-full bg-white/10 text-white text-sm font-bold" data-testid="bluff-skip">
            Next ({Math.max(1, Math.ceil(REVEAL_TIME - s.rt))}s) ›
          </button>
        )}
        {!started && <button onClick={begin} className="mt-3 px-8 py-4 rounded-2xl font-black text-black text-lg bg-gradient-to-r from-amber-300 to-orange-400 active:scale-95">{resumedRef.current ? '▶ CONTINUE' : '🃏 START'}</button>}
        <p className="text-white/35 text-[10px] text-center hidden sm:block mt-2">⌨️ <b>Enter</b> send bluff · <b>1–8</b> pick a card · <b>Shift+E</b> remove a fake · <b>Shift+F</b> half · <b>Esc</b> pause</p>
      </div>

      <AnimatePresence>
        {result && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.85, y: 30 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', damping: 16 }}
              className="bg-gradient-to-b from-[#123a24] to-[#06120c] border border-amber-400/30 p-6 rounded-3xl max-w-xs w-full text-center shadow-2xl">
              {challenge ? (
                <>
                  <div className="text-5xl mb-2">{beat ? '🏆' : '⚔️'}</div>
                  <h3 className="text-2xl font-black text-white mb-1">{beat ? `You beat ${challenge.by}!` : `${challenge.by} wins this time`}</h3>
                  <p className="text-white/60 text-sm mb-3">You: {you.score.toLocaleString('en-IN')} · {challenge.by}: {challenge.score.toLocaleString('en-IN')}</p>
                </>
              ) : result.won ? (
                <>
                  <Trophy className="w-14 h-14 mx-auto text-yellow-400 mb-2" />
                  <p className="text-sm font-bold text-white/50 uppercase tracking-widest">Level {level.toLocaleString('en-IN')}</p>
                  <h3 className="text-3xl font-black text-white mb-1">Master bluffer! 🎉</h3>
                  {level < MAX_LEVEL && <p className="text-green-400 text-sm font-bold mb-1">You're now on Level {(level + 1).toLocaleString('en-IN')}</p>}
                  <motion.p initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.25, type: 'spring' }} className="text-3xl tracking-widest text-yellow-300 mb-1"><span className="sr-only">{result.stars} of 3 stars</span><span aria-hidden="true">{'★'.repeat(result.stars)}</span><span aria-hidden="true" className="text-white/20">{'☆'.repeat(3 - result.stars)}</span></motion.p>
                  <p className="text-white/50 text-xs mb-2">★★★ = find the truth every round with at most 1 lifeline</p>
                </>
              ) : (
                <>
                  <div className="text-5xl mb-2">🃏</div>
                  <p className="text-sm font-bold text-white/50 uppercase tracking-widest">Level {level.toLocaleString('en-IN')}</p>
                  <h3 className="text-2xl font-black text-red-400 mb-1">{cfg.goal === 'truth' ? `${you.found} of ${cfg.need} truths found` : cfg.goal === 'fool' ? `${you.fooled} of ${cfg.need} bots fooled` : 'The bots scored more'}</h3>
                  <p className="text-white/60 text-xs mb-3">Tip: the best bluffs look like the real thing — a number for a number, a name for a name, about the same length.</p>
                </>
              )}
              {!challenge && (
                <div className="bg-black/30 rounded-2xl p-3 mb-4 border border-white/5 flex justify-around">
                  <div><div className="text-[10px] text-white/50 uppercase">Score</div><div className="text-lg font-black text-white">{result.score.toLocaleString('en-IN')}</div></div>
                  <div><div className="text-[10px] text-white/50 uppercase">Truths</div><div className="text-lg font-black text-emerald-300">{you.found}</div></div>
                  <div><div className="text-[10px] text-white/50 uppercase">Fooled</div><div className="text-lg font-black text-pink-300">{you.fooled}</div></div>
                  {result.score > 0 && (
                    <div><div className="text-[10px] text-white/50 uppercase">Coins</div><div className="text-lg font-black text-[#FFD54A]">
                      {scoreSave.saveState === 'saved' ? `+${(scoreSave.coinsAwarded ?? 0).toLocaleString('en-IN')}` : scoreSave.saveState === 'failed' ? '—' : '…'}
                      {scoreSave.saveState === 'saved' && <ViewWalletLink />}
                    </div></div>
                  )}
                </div>
              )}
              {!challenge && scoreSave.saveState === 'failed' && (
                <div className="text-red-400 text-[11px] bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2 mb-3">
                  {scoreSave.saveMessage}
                  {scoreSave.canRetry && <button onClick={() => scoreSave.retry(result.score)} className="ml-2 underline font-bold">Retry</button>}
                </div>
              )}
              <div className="flex flex-col gap-2.5">
                {!challenge && result.won && level < MAX_LEVEL && (
                  <button onClick={onNext} className="w-full py-3.5 font-black text-black bg-gradient-to-r from-amber-300 to-orange-400 rounded-xl active:scale-95">PLAY LEVEL {(level + 1).toLocaleString('en-IN')} →</button>
                )}
                {!challenge && result.won && level >= MAX_LEVEL && <p className="text-lime-300 font-black text-sm">🎉 You've finished every level! 🎉</p>}
                {result.won && (
                  <button onClick={() => setInviteOpen(true)} className="w-full py-3 font-black text-white bg-gradient-to-r from-orange-500 to-pink-500 rounded-xl flex justify-center items-center gap-2 active:scale-95"><Swords className="w-4 h-4" /> CHALLENGE A FRIEND</button>
                )}
                {(!result.won || challenge) && (
                  <button onClick={restart} className="w-full py-3.5 font-black text-white bg-gradient-to-r from-[#16a34a] to-[#ca8a04] rounded-xl flex justify-center items-center gap-2 active:scale-95"><RefreshCw className="w-4 h-4" /> TRY AGAIN</button>
                )}
                <div className="flex gap-2">
                  {!challenge && result.won && <button onClick={restart} className="flex-1 py-2.5 font-bold bg-white/5 border border-white/10 text-white/70 rounded-xl text-xs">Replay</button>}
                  <button onClick={onMap} className="flex-1 py-2.5 font-bold bg-white/5 border border-white/10 text-white/70 rounded-xl text-xs">{challenge ? 'My levels' : 'All levels'}</button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <GameInviteModal isOpen={inviteOpen} onClose={() => setInviteOpen(false)} gameId="bluffquiz" gameLabel="Bluff Quiz" gameEmoji="🃏"
        link={challengeLink} message={`⚔️ Can you beat me on Bluff Quiz Level ${level}? I scored ${you.score.toLocaleString('en-IN')} points!`} />
    </div>
  );
}
