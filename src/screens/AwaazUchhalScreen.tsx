/**
 * Awaaz Uchhal — the voice game. Kukdi the hen runs through Indian worlds;
 * you jump over gaps and obstacles.
 *
 * Two views: the world and level map, and the game. All rules are in
 * lib/awaaz/engine.ts (the same code the level checker uses). The picture is
 * 2.5D with Three.js (lib/awaaz/render3d.ts, downloaded only when used), or a
 * plain 2D drawing where WebGL doesn't work.
 *
 * Controls, touch: tap and hold anywhere on the game to jump (hold = higher,
 * keep holding while falling = glide); the Duck button (or S / ↓) to crouch.
 * Controls, voice (lib/awaaz/voice.ts — loudness only, measured on the phone,
 * never recorded or sent): soft sound = walk, louder = run, shout = jump,
 * keep shouting = glide. Touch still works in voice mode.
 * Keyboard: Space / ↑ / W jump, S / ↓ duck, P / Esc pause, R restart,
 * Enter on the result card = next level / try again.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Lock, Pause, Star, Heart, RefreshCw, Trophy } from 'lucide-react';
import confetti from 'canvas-confetti';
import { GamePauseSheet } from '../components/games/GamePauseSheet';
import { useGameNav } from '../lib/gameNav';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import { DT, newState, resumeAt, scoreFor, starsFor, step, timeBadge, type Level, type State } from '../lib/awaaz/engine';
import { addBadge, addRun, allDone, HATS, hatOpen, loadBadges, loadGoals, loadHat, loadStreak, nextStreak, saveGoals, saveStreak, streakNow, type DayGoals } from '../lib/awaaz/loop';
import { clearPlace, gotList, loadPlace, savePlace } from '../lib/awaaz/resume';
import { getLevel, HAND_MADE_COUNT, levelsAvailable, WORLD_SIZE } from '../lib/awaaz/levels';
import { dailyKey, dailyLevel, endlessEnd, ENDLESS_STRETCHES, growEndless, planFor, startEndless, type EndlessRun } from '../lib/awaaz/generator';
import { worldDef } from '../lib/awaaz/worlds';
import { chaseEmoji, chaseKey, newThingKey, worldTagKey } from '../lib/awaaz/worldText';
import { FINAL_BOSS } from '../lib/awaaz/skins';
import { getLeaderboard, type LeaderboardEntry } from '../lib/gamesApi';
import { THEMES, themeFor } from '../lib/awaaz/theme';
import { cachedAll, loadAll, levelOpen, nextInWorld, saveLevel, starsAt, totalStars, worldOpen, UNLOCK_AFTER, type WorldProgress } from '../lib/awaaz/progress';
import type { Renderer } from '../lib/awaaz/render3d';
import { create2D } from '../lib/awaaz/render2d';
import { loadCalibration, loadMode, loadPitchCalibration, loadSettings, Microphone, PitchDecoder, saveCalibration, saveMode, VoiceDecoder, type Calibration, type PlayMode } from '../lib/awaaz/voice';
import { VoiceSetup } from '../components/awaaz/VoiceSetup';
import { GameSettings } from '../components/awaaz/GameSettings';
import { ShareResult } from '../components/awaaz/ShareResult';
import { LevelRoad } from '../components/awaaz/LevelRoad';
import type { Input } from '../lib/awaaz/engine';
import { useAwaazT } from '../lib/awaaz/i18n';
import { GameSound, loadSound } from '../lib/awaaz/sound';
import { speedCheck } from '../lib/awaaz/hqSteps';
import { heroUnlocked, loadHero, loadHqOk, loadQuality, loadShowFps, saveAutoLighter, saveHqOk, saveQuality } from '../lib/awaaz/heroes';

const PAGE = 100;
// the result card ignores jump keys this long after it comes up
const RESULT_KEY_WAIT_MS = 1500;
// the automatic picture lighter: seconds of warm-up, the frame rate it aims to keep,
// seconds of slow frames before a step, and seconds between steps
const LIGHTER_WARMUP_S = 4;
const LIGHTER_MIN_FPS = 30;
const LIGHTER_SLOW_S = 4;
const LIGHTER_GAP_S = 10;
// High quality: a speed check over the first seconds of play (after a short warm-up)
const HQ_CHECK_FROM_S = 1;
const HQ_CHECK_TO_S = 6;
const HQ_MIN_FPS = 50;
const fmt = (n: number) => n.toLocaleString('en-IN');

function hasWebGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }
/** Very weak phones (2 cores or less, or 2 GB or less) get the plain 2D picture, so the game doesn't hang. */
function weakDevice() {
  const cores = navigator.hardwareConcurrency || 4, mem = (navigator as any).deviceMemory || 4;
  return cores <= 2 || mem <= 2;
}
/**
 * Picture quality. "Auto" never picks Cinematic (real shadows at full
 * sharpness): that is only for players who choose it, since most phones
 * report 8 cores and would get the heaviest picture.
 */
function quality(): 'low' | 'medium' | 'high' {
  const pref = loadQuality();
  if (pref !== 'auto') return pref;
  const cores = navigator.hardwareConcurrency || 4, mem = (navigator as any).deviceMemory || 4;
  if (cores <= 4 || mem <= 3) return 'low';
  return 'medium';
}

/** Worlds that have levels so far (players never see a total). */
function worldsWithLevels(): number { return Math.min(THEMES.length, Math.ceil(levelsAvailable() / WORLD_SIZE)); }


function DailyBoard({ board, onClose }: { board: LeaderboardEntry[] | null; onClose: () => void }) {
  const { t } = useAwaazT();
  return (
    <div role="dialog" aria-modal="true" aria-label="Today's board" className="fixed inset-0 z-[400] bg-black/75 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm max-h-[75dvh] overflow-y-auto bg-[#0F0F17] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg">📅 {t('todaysBoard')}</p>
        <p className="text-white/50 text-xs mb-3">Aaj ki Daud · {t('dailyLine')}</p>
        {board === null ? <p className="text-white/60 text-sm py-6 text-center">Loading…</p>
          : board.length === 0 ? <p className="text-white/60 text-sm py-6 text-center">{t('noScores')}</p>
          : board.map((e) => (
            <div key={e.rank} className={`flex items-center gap-3 py-2 px-2 rounded-xl ${e.isMe ? 'bg-amber-400/15' : ''}`}>
              <span className="w-7 text-right text-white/60 text-sm font-bold">{e.rank}</span>
              <span className="flex-1 text-white text-sm truncate">{e.isMe ? t('you') : (e.displayName || e.username || 'Player')}</span>
              <span className="text-amber-300 text-sm font-black">{fmt(e.score)}</span>
            </div>
          ))}
        <button onClick={onClose} className="w-full mt-4 py-3 rounded-2xl bg-white/10 text-white font-bold">{t('close')}</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- map

/** Today's 3 goals and the daily streak (kept on this phone). */
function GoalsCard() {
  const { t } = useAwaazT();
  const today = dailyKey();
  const g = loadGoals(today);
  const streak = streakNow(loadStreak(), today);
  const done = allDone(g);
  return (
    <div className="rounded-2xl bg-white/5 border border-white/10 p-3 mb-3">
      <div className="flex items-center justify-between">
        <p className="text-white font-black text-sm">🎯 {t('todaysGoals')}</p>
        <p className="text-orange-300 text-xs font-black" title={t('streakHint')}>{t('streakLine', { n: streak })}</p>
      </div>
      {done ? <p className="text-emerald-300 text-xs font-bold mt-2">{t('goalsDone')}</p> : (
        <div className="mt-2 flex flex-col gap-1.5">
          {g.goals.map((x) => (
            <div key={x.kind} className="flex items-center gap-2">
              <span className={`text-xs ${x.have >= x.target ? 'text-emerald-300' : 'text-white/80'} flex-1`}>{x.have >= x.target ? '✓ ' : ''}{t(`goal_${x.kind}`, { n: x.target })}</span>
              <span className="w-16 h-1.5 rounded-full bg-white/10 overflow-hidden"><span className="block h-full bg-amber-400" style={{ width: `${(x.have / x.target) * 100}%` }} /></span>
            </div>
          ))}
        </div>
      )}
      <p className="text-white/40 text-[10px] mt-2">{t('streakHint')}</p>
    </div>
  );
}

function WorldMap({ all, onPlay, onDaily, onEndless }: { all: WorldProgress; onPlay: (level: number) => void; onDaily: () => void; onEndless: () => void }) {
  const worlds = worldsWithLevels();
  const firstOpen = Array.from({ length: worlds }, (_, i) => i + 1).filter((w) => worldOpen(all, w));
  const [world, setWorld] = useState(firstOpen[firstOpen.length - 1] ?? 1);
  const next = Math.min(nextInWorld(all, world), levelsAvailable());
  const base = (world - 1) * WORLD_SIZE;
  const [page, setPage] = useState(Math.floor((next - base - 1) / PAGE));
  useEffect(() => { setPage(Math.floor((Math.min(nextInWorld(all, world), levelsAvailable()) - base - 1) / PAGE)); }, [all, world, base]);
  const pages = Math.floor((next - base - 1) / PAGE) + 1;
  const first = base + page * PAGE + 1;
  const last = Math.min(first + PAGE - 1, base + WORLD_SIZE, levelsAvailable());
  const allDone = next >= levelsAvailable() && levelOpen(all, levelsAvailable()) && starsAt(all, levelsAvailable()) > 0;
  const th = themeFor(world);
  const { t } = useAwaazT();
  // the levels as a winding road (default) or the old number grid
  const [view, setView] = useState<'road' | 'grid'>(() => { try { return localStorage.getItem('awaaz_map_view_v1') === 'grid' ? 'grid' : 'road'; } catch { return 'road'; } });
  const changeView = (v: 'road' | 'grid') => { setView(v); try { localStorage.setItem('awaaz_map_view_v1', v); } catch { /* ignore */ } };
  const badges = useMemo(() => loadBadges(), [all]);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--bottom-nav-h)+3rem)] w-full">
      <div className="max-w-xl mx-auto w-full">
        {/* worlds */}
        <div className="flex gap-2 overflow-x-auto pb-2 mb-3 -mx-1 px-1">
          {THEMES.slice(0, worlds).map((w) => {
            const open = worldOpen(all, w.world);
            return (
              <button key={w.world} disabled={!open} onClick={() => setWorld(w.world)} aria-label={`${w.name}${open ? '' : ', locked'}`}
                className={`shrink-0 min-w-[150px] rounded-2xl p-3 text-left border bg-gradient-to-br ${w.card} ${w.world === world ? 'border-white' : 'border-white/10'} ${open ? '' : 'opacity-40'}`}>
                <p className="text-2xl leading-none">{open ? w.emoji : '🔒'}</p>
                <p className="text-black/80 font-black text-sm mt-1">{w.name}</p>
                <p className="text-black/60 text-[11px] font-bold">{open ? `★ ${fmt(all[w.world - 1]?.totalStars ?? 0)}` : t('openAfter', { n: fmt((w.world - 2) * WORLD_SIZE + UNLOCK_AFTER) })}</p>
              </button>
            );
          })}
        </div>

        <GoalsCard />
        <button onClick={onDaily} className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 mb-3 flex items-center gap-3 text-left">
          <span className="text-2xl" aria-hidden="true">📅</span>
          <span className="flex-1"><span className="block text-white font-black text-sm">Aaj ki Daud · {t('todaysRun')}</span><span className="block text-white/55 text-xs">{t('dailyLine')}</span></span>
          <span className="px-3 py-1.5 rounded-xl bg-amber-400 text-black text-xs font-black">{t('play')}</span>
        </button>
        <button onClick={onEndless} className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 mb-3 flex items-center gap-3 text-left">
          <span className="text-2xl" aria-hidden="true">🛣️</span>
          <span className="flex-1"><span className="block text-white font-black text-sm">Lambi Daud · {t('endlessTitle')}</span><span className="block text-white/55 text-xs">{t('endlessLine')}</span></span>
          <span className="px-3 py-1.5 rounded-xl bg-sky-400 text-black text-xs font-black">{t('play')}</span>
        </button>
        <div className={`rounded-3xl bg-gradient-to-br ${th.card} p-4 mb-4 flex items-center gap-3`}>
          <div className="flex-1">
            <p className="text-black/60 text-xs font-bold uppercase tracking-widest">{allDone ? t('moreSoon') : th.name}</p>
            <p className="text-black text-2xl font-black">{t('level')} {fmt(next)}</p>
            <p className="text-black/70 text-xs font-bold flex items-center gap-1 mt-0.5"><Star className="w-3 h-3 fill-black/70" /> {fmt(totalStars(all))} {t('stars')} · {t(worldTagKey(world))}</p>
          </div>
          <button onClick={() => onPlay(next)} className="px-6 py-3 rounded-2xl bg-black text-white font-black">{t('play')}</button>
        </div>

        <div className="flex items-center gap-2 mb-3">
          <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} aria-label="Previous levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center disabled:opacity-30"><ChevronLeft className="w-4 h-4 text-white" /></button>
          <p className="flex-1 text-center text-white font-black text-sm">{t('levels')} {fmt(first)}–{fmt(last)}<span className="block text-white/55 text-[11px] font-bold">{t(newThingKey(world, planFor(first).part))}</span></p>
          <button onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page >= pages - 1} aria-label="Next levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center disabled:opacity-30"><ChevronRight className="w-4 h-4 text-white" /></button>
        </div>
        <div className="flex justify-end mb-2">
          <div className="flex gap-1 p-0.5 rounded-xl bg-white/5" role="radiogroup" aria-label={t('mapView')}>
            <button role="radio" aria-checked={view === 'road'} onClick={() => changeView('road')} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${view === 'road' ? 'bg-white/15 text-white' : 'text-white/60'}`}>🛤️ {t('viewRoad')}</button>
            <button role="radio" aria-checked={view === 'grid'} onClick={() => changeView('grid')} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${view === 'grid' ? 'bg-white/15 text-white' : 'text-white/60'}`}>▦ {t('viewGrid')}</button>
          </div>
        </div>
        {view === 'road' ? (
          <LevelRoad label={t(newThingKey(world, planFor(first).part))} onPlay={onPlay}
            stops={Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i).map((lvl) => ({
              level: lvl, open: levelOpen(all, lvl), stars: starsAt(all, lvl), next: lvl === next,
              boss: (lvl - base) % 100 === 0 ? chaseEmoji(worldDef(world).chasers[planFor(lvl).part]) : null,
              badge: badges.has(lvl),
            }))} />
        ) : (
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i).map((lvl) => {
            const open = levelOpen(all, lvl);
            const st = starsAt(all, lvl);
            const chase = (lvl - base) % 100 === 0;
            return (
              <button key={lvl} disabled={!open} onClick={() => onPlay(lvl)} aria-label={`Level ${lvl}${open ? (lvl === next ? ', play next' : '') : ', locked'}`}
                className={`aspect-square rounded-2xl border flex flex-col items-center justify-center gap-0.5 active:scale-95 transition
                  ${!open ? 'bg-white/[0.02] border-white/5 text-white/20' : lvl === next ? 'bg-amber-400/20 border-amber-300 text-white' : 'bg-white/5 border-white/10 text-white'}`}>
                {!open ? <Lock className="w-3.5 h-3.5" /> : <span className="text-sm font-black leading-none">{chase ? chaseEmoji(worldDef(world).chasers[planFor(lvl).part]) : ''}{lvl}</span>}
                {open && <span className="text-[10px] leading-none text-yellow-300">{st ? '★'.repeat(st) + '☆'.repeat(3 - st) : lvl === next ? 'play' : ''}</span>}
              </button>
            );
          })}
        </div>
        )}
        <p className="text-center text-white/60 text-xs mt-4">{t('mapNote')}</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the game

/** A number that counts up from 0 (coins on the result card). */
function CountUp({ to }: { to: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0; const t0 = performance.now();
    const tick = (now: number) => { const f = Math.min(1, (now - t0) / 800); setN(Math.round(to * (1 - Math.pow(1 - f, 3)))); if (f < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{fmt(n)}</>;
}

interface Hud { kaudi: number; hearts: number; progress: number; distance: number }
interface Result { distance: number; won: boolean; stars: number; score: number; kaudi: number; total: number; reason: string; nearMisses: number; bestCombo: number; badge: boolean; streak: number; goalsDone: boolean }

interface GameProps {
  /** overall level number, 0 for today's daily run, or -2 for Lambi Daud (the endless run) */
  levelNo: number; all: WorldProgress; onSaved: () => void; onMap: () => void; onNext: () => void;
  mode: PlayMode; onNeedSetup: () => void;
}

/** Makes the level first (the level maker checks it, which can take a moment on a slow phone). */
function Game(props: GameProps) {
  const { t } = useAwaazT();
  const [level, setLevel] = useState<Level | null>(null);
  const [run, setRun] = useState<EndlessRun | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setLevel(null);
    const t = setTimeout(() => {
      try {
        if (props.levelNo === -2) { const r = startEndless(dailyKey()); setRun(r); setLevel(r.level); }
        else setLevel(props.levelNo === 0 ? dailyLevel(dailyKey()) : getLevel(props.levelNo));
      } catch { setFailed(true); }
    }, 20);
    return () => clearTimeout(t);
  }, [props.levelNo]);
  if (failed) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-white font-black text-xl">This level isn't here yet</p>
        <button onClick={props.onMap} className="px-5 py-3 rounded-2xl bg-white/10 text-white font-bold">Back to levels</button>
      </div>
    );
  }
  if (!level) return <div className="flex-1 flex items-center justify-center text-white/70 text-sm font-bold">{t('makingLevel')}</div>;
  return <Play {...props} level={level} run={run} />;
}

function Play({ level, levelNo, all, onSaved, onMap, onNext, mode, onNeedSetup, run }: GameProps & { level: Level; run: EndlessRun | null }) {
  const navigate = useNavigate();
  // the run's inputs, step by step (a replay clip plays them again)
  const inputsRef = useRef<Input[]>([]);
  // "add my voice to the clip": the player's choice for this one level only
  const [addVoice, setAddVoice] = useState(false);
  const voiceRecRef = useRef<MediaRecorder | null>(null);
  const voiceChunks = useRef<Blob[]>([]);
  const [voiceBlob, setVoiceBlob] = useState<Blob | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const daily = levelNo === 0;
  const endless = levelNo === -2;
  const th = themeFor(level.world);
  const { t } = useAwaazT();
  // hand-made first levels keep their own names; made levels are named after their part's new thing
  const finalBoss = level.chase?.skin === FINAL_BOSS;
  const levelTitle = finalBoss ? t('boss_title') : !daily && levelNo > HAND_MADE_COUNT ? t(newThingKey(level.world, planFor(levelNo).part)) : level.name;
  const soundRef = useRef<GameSound | null>(null);
  const open = daily || endless || levelOpen(all, levelNo);
  const [board, setBoard] = useState<LeaderboardEntry[] | null>(null);
  const [boardOpen, setBoardOpen] = useState(false);
  const showBoard = () => { setBoardOpen(true); setBoard(null); getLeaderboard(levelNo === -2 ? 'awaaz_endless' : 'awaaz_daily', { window: 'daily', limit: 50 }).then(setBoard).catch(() => setBoard([])); };
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const stateRef = useRef<State>(newState(level));
  const input = useRef({ jump: false, duck: false });
  const [phase, setPhase] = useState<'ready' | 'playing' | 'result'>('ready');
  const phaseRef = useRef(phase); phaseRef.current = phase;
  // when the result card came up: jump keys wait a moment, so a press meant for the hen
  // doesn't skip the card (play test, Dec 27)
  const resultAtRef = useRef(0);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false); pausedRef.current = paused;
  const [hud, setHud] = useState<Hud>({ kaudi: 0, hearts: 3, progress: 0, distance: 0 });
  const hudShown = useRef<Hud>({ kaudi: 0, hearts: 3, progress: 0, distance: 0 });
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  // voice and touch scores go to separate leaderboards, so they stay fair
  const scoreVoice = useGameScoreSession('awaaz_voice');
  const scoreTouch = useGameScoreSession('awaaz_touch');
  const scoreDaily = useGameScoreSession('awaaz_daily');
  const scoreEndless = useGameScoreSession('awaaz_endless');
  const micRef = useRef<Microphone | null>(null);
  const decoderRef = useRef<VoiceDecoder | null>(null);
  const meterRef = useRef<HTMLDivElement>(null);
  const meterBoxRef = useRef<HTMLDivElement>(null);
  // where walk, run and jump sit on the loudness bar, and the chase auto-run setting
  const [marks, setMarks] = useState<{ walk: number; run: number; jump: number } | null>(null);
  const autoRunRef = useRef(true);
  const pitchRef = useRef<PitchDecoder | null>(null);
  const voiceJumpRef = useRef(false);
  const [voiceOn, setVoiceOn] = useState(false);
  const voiceOnRef = useRef(false); voiceOnRef.current = voiceOn;
  const [micNote, setMicNote] = useState<string | null>(null);
  const score = endless ? scoreEndless : daily ? scoreDaily : voiceOn ? scoreVoice : scoreTouch;
  const submitFinalScore = score.submitFinalScore;
  const stopMic = useCallback(() => { micRef.current?.stop(); }, []);
  const finishedRef = useRef(false);
  const nextOpen = !daily && !endless && levelNo < levelsAvailable();

  /** Turns the mic on (from a tap). Returns false (and explains) if it can't. */
  const micOn = useCallback(async (): Promise<boolean> => {
    const cal: Calibration | null = loadCalibration();
    if (!cal) { onNeedSetup(); return false; }
    try {
      const vs = loadSettings();
      // Sur mode (pitch) needs its own note setup; without one, loudness control is used
      const pc = vs.pitch ? loadPitchCalibration() : null;
      if (!micRef.current) micRef.current = new Microphone();
      await micRef.current.start({ pitch: !!pc });
      decoderRef.current = new VoiceDecoder(cal, vs);
      pitchRef.current = pc ? new PitchDecoder(cal, pc, vs) : null;
      autoRunRef.current = vs.autoRunChase;
      setMarks(pc ? null : decoderRef.current.marks());
      setMicNote(null);
      return true;
    } catch {
      micRef.current = null;
      setMicNote('The microphone isn’t allowed, so this level uses touch.');
      return false;
    }
  }, [onNeedSetup]);

  // one start at a time (a held key or quick taps used to start the level two or three times)
  const startingRef = useRef(false);
  // a long level's place, saved on this phone at each rest spot
  const placeKey = daily ? `d${dailyKey()}` : String(levelNo);
  // Lambi Daud keeps no saved place: a run is one go
  const [saved, setSaved] = useState(() => (level.rests?.length && !endless ? loadPlace(placeKey) : null));
  const [resumed, setResumed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((text: string) => {
    setToast(text);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);
  /** Starts the level; a long level with a saved place carries on from it unless `from` is 'fresh'. */
  const start = useCallback(async (from?: 'fresh') => {
    if (startingRef.current) return;
    startingRef.current = true;
    try {
    // sounds start from this tap, before the microphone question (browsers only allow sound
    // right after a tap); quieter, and no music, in voice mode
    soundRef.current?.dispose();
    soundRef.current = new GameSound(loadSound(), mode === 'voice', level.world);
    soundRef.current.start();
    let useVoice = false;
    if (mode === 'voice') {
      if (!loadCalibration()) { soundRef.current.dispose(); soundRef.current = null; onNeedSetup(); return; }
      useVoice = await micOn();
    }
    setVoiceOn(useVoice); voiceOnRef.current = useVoice;
    if (!useVoice && mode === 'voice') {
      // the mic isn't allowed: touch play, with normal sound
      soundRef.current?.dispose();
      soundRef.current = new GameSound(loadSound(), false, level.world);
      soundRef.current.start();
    }
    inputsRef.current = [];
    setVoiceBlob(null); voiceChunks.current = [];
    // only when the player ticked "add my voice": keep this level's mic sound in memory for the clip
    if (useVoice && addVoice && micRef.current?.mediaStream && typeof MediaRecorder !== 'undefined') {
      try {
        const rec = new MediaRecorder(micRef.current.mediaStream);
        rec.ondataavailable = (e) => { if (e.data.size) voiceChunks.current.push(e.data); };
        rec.onstop = () => { if (voiceChunks.current.length) setVoiceBlob(new Blob(voiceChunks.current, { type: rec.mimeType || 'audio/webm' })); };
        rec.start(500);
        voiceRecRef.current = rec;
      } catch { voiceRecRef.current = null; }
    }
    const place = from !== 'fresh' && level.rests?.length && !endless ? loadPlace(placeKey) : null;
    stateRef.current = place ? resumeAt(level, place.rest, gotList(place, level.kaudi.length)) : newState(level);
    setResumed(!!place);
    if (!place) { clearPlace(placeKey); setSaved(null); }
    input.current = { jump: false, duck: false };
    setResult(null);
    const s0 = stateRef.current;
    setHud({ kaudi: s0.kaudiCount, hearts: s0.hearts, progress: 0, distance: 0 }); hudShown.current = { kaudi: s0.kaudiCount, hearts: s0.hearts, progress: 0, distance: 0 };
    finishedRef.current = false;
    (endless ? scoreEndless.beginSession : daily ? scoreDaily.beginSession : useVoice ? scoreVoice.beginSession : scoreTouch.beginSession)();
    setPhase('playing');
    } finally { startingRef.current = false; }
  }, [level, mode, micOn, onNeedSetup, daily, endless, addVoice, placeKey, scoreDaily.beginSession, scoreVoice.beginSession, scoreTouch.beginSession, scoreEndless.beginSession]);

  const finish = useCallback((s: State) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const won = s.status === 'won';
    if (endless) { /* no saved place */ }
    else if (won || !level.rests?.length || s.restIndex < 0) { clearPlace(placeKey); setSaved(null); }
    else setSaved(loadPlace(placeKey));
    const stars = starsFor(s, level);
    const pts = scoreFor(s, level);
    // reasons to come back: time badge, daily streak, today's goals (all kept on this phone)
    const today = dailyKey();
    const badge = !daily && !endless && timeBadge(s, level);
    if (badge) addBadge(levelNo);
    let streak = streakNow(loadStreak(), today);
    if (won) { const st = nextStreak(loadStreak(), today); saveStreak(st); streak = st.days; }
    const before: DayGoals = loadGoals(today);
    const after = addRun(before, { won, voice: voiceOnRef.current, shells: s.kaudiCount, nearMisses: s.nearMisses, stars, daily, bestCombo: s.bestCombo });
    const goalsDone = allDone(after) && !after.celebrated;
    saveGoals(goalsDone ? { ...after, celebrated: true } : after);
    setResult({ distance: Math.max(0, Math.round(s.hero.x - level.start.x)), won, stars, score: pts, kaudi: s.kaudiCount, total: level.kaudi.length, reason: s.lostReason === 'caught' ? 'caught' : 'outOfHearts', nearMisses: s.nearMisses, bestCombo: s.bestCombo, badge, streak, goalsDone });
    resultAtRef.current = performance.now();
    input.current = { jump: false, duck: false };
    setPhase('result');
    try { if (voiceRecRef.current?.state === 'recording') voiceRecRef.current.stop(); } catch { /* already stopped */ }
    voiceRecRef.current = null;
    // your shout, learned while you played (the quick setup only guesses it)
    const learned = pitchRef.current ? null : decoderRef.current?.learned();
    if (learned) saveCalibration(learned);
    stopMic(); // the mic is only on while a level is being played
    // the daily run has no level number: it scores on today's board only
    void submitFinalScore(pts, daily || endless ? undefined : { level: levelNo, won });
    if (won && !daily && !endless) {
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
      void saveLevel(levelNo, stars as 1 | 2 | 3, pts).then(onSaved);
    }
    else if (won) confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
  }, [level, levelNo, daily, endless, onSaved, submitFinalScore, stopMic, placeKey]);

  // ---- picture: 3D where possible, 2D otherwise (and 2D if the 3D picture keeps failing)
  const [force2D, setForce2D] = useState(false);
  const drawErrors = useRef(0);
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || !open) return;
    let cancelled = false;
    setLoading(true);
    drawErrors.current = 0;
    const use2D = () => { if (!cancelled) { rendererRef.current = create2D(cv, level); setLoading(false); } };
    if (!force2D && hasWebGL() && !weakDevice()) {
      import('../lib/awaaz/render3d').then(({ create3D }) => {
        if (cancelled) return;
        const hatId = loadHat(); const hatInfo = HATS.find((h) => h.id === hatId);
        const hat = hatInfo && hatOpen(hatInfo, totalStars(all), loadStreak().best) ? hatId : undefined;
        try { rendererRef.current = create3D(cv, level, { quality: quality(), hero: heroUnlocked(loadHero(), totalStars(all)) ? loadHero() : 'kukdi', hat }); setLoading(false); } catch { use2D(); }
      }).catch(use2D);
    } else use2D();
    const onResize = () => rendererRef.current?.resize();
    window.addEventListener('resize', onResize);
    return () => { cancelled = true; window.removeEventListener('resize', onResize); rendererRef.current?.dispose(); rendererRef.current = null; };
  }, [level, open, force2D]);

  // ---- speed: a frames-per-second readout (if switched on) and a lighter picture when frames get slow
  const fpsRef = useRef<HTMLSpanElement>(null);
  const [showFps] = useState(loadShowFps);
  const [lightNote, setLightNote] = useState(false);
  // high quality looked slow: frames a second from the speed check (the extras are off for this level)
  const [hqSlow, setHqSlow] = useState<number | null>(null);

  // Lambi Daud's background checker: which seed each stretch uses
  const runRef = useRef(run); runRef.current = run;
  const endlessTries = useRef(new Map<number, number>());
  useEffect(() => {
    if (!run || typeof Worker === 'undefined') return undefined;
    let w: Worker | null = null;
    try {
      w = new Worker(new URL('../lib/awaaz/endlessWorker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<{ k: number; t: number }>) => { endlessTries.current.set(e.data.k, e.data.t); };
      w.postMessage({ dateKey: run.date });
    } catch { w = null; }
    return () => { w?.terminate(); };
  }, [run]);

  // the loop reads these through refs, so it doesn't restart when they change
  const placeKeyRef = useRef(placeKey); placeKeyRef.current = placeKey;
  const showToastRef = useRef(showToast); showToastRef.current = showToast;
  const tRef = useRef(t); tRef.current = t;

  // ---- the loop: fixed steps of 1/60 s, drawn every frame
  useEffect(() => {
    if (!open) return;
    let raf = 0, last = 0, acc = 0;
    let slowAvg = 1 / 60, slowFor = 0, frames = 0, fpsT = 0, hudT = 0, playFor = 0, lastStepAt = -LIGHTER_GAP_S;
    const autoQuality = loadQuality() === 'auto';
    // high quality speed check: once per device, until it passes or the player keeps it
    let hqCheck = !loadHqOk(), hqFrames = 0, hqTime = 0;
    const loop = (now: number) => {
      const s = stateRef.current;
      const rawDt = last ? (now - last) / 1000 : 0;
      const dt = Math.min(0.1, rawDt);
      last = now;
      frames += 1;
      if (!fpsT) fpsT = now;
      if (now - fpsT >= 500) { if (fpsRef.current) fpsRef.current.textContent = `${Math.round((frames * 1000) / (now - fpsT))} fps`; frames = 0; fpsT = now; }
      // frames slower than about 30 a second for 4 seconds: make the picture lighter by one step.
      // The first seconds of a level (the picture warming up) don't count, and steps are spaced
      // out, so one slow moment on a strong computer doesn't make the picture lighter
      // (play test, Dec 27: it switched on by itself on an 8 core laptop).
      if (phaseRef.current !== 'playing') playFor = 0;
      else if (!pausedRef.current && !document.hidden && rawDt > 0 && rawDt < 0.25) playFor += rawDt;
      if (hqCheck && rendererRef.current?.hq && phaseRef.current === 'playing' && !pausedRef.current && !document.hidden && rawDt > 0 && rawDt < 0.25) {
        if (playFor > HQ_CHECK_FROM_S && playFor <= HQ_CHECK_TO_S) { hqFrames += 1; hqTime += rawDt; }
        else if (playFor > HQ_CHECK_TO_S && hqTime > 0) {
          hqCheck = false;
          const res = speedCheck(hqFrames, hqTime, HQ_MIN_FPS);
          if (res?.pass) saveHqOk(true);
          else if (res) { rendererRef.current.dropExtras?.(); setHqSlow(Math.round(res.fps)); }
        }
      }
      if (autoQuality && phaseRef.current === 'playing' && !pausedRef.current && !document.hidden && rawDt > 0 && rawDt < 0.25 && playFor > LIGHTER_WARMUP_S) {
        slowAvg = slowAvg * 0.9 + rawDt * 0.1;
        slowFor = slowAvg > 1 / LIGHTER_MIN_FPS ? slowFor + rawDt : 0;
        if (slowFor > LIGHTER_SLOW_S && playFor - lastStepAt > LIGHTER_GAP_S) {
          slowFor = 0; slowAvg = 1 / 60; lastStepAt = playFor;
          if (rendererRef.current?.degrade?.()) { saveAutoLighter(true); setLightNote(true); }
        }
      }
      if (phaseRef.current === 'playing' && !pausedRef.current) {
        acc += dt;
        // voice: one loudness reading per frame (measured here, then thrown away)
        let move: 0 | 1 | 2 = 2, jump = input.current.jump, strength = 1, voiceDuck = false;
        const voice = voiceOnRef.current && !!micRef.current?.on && !!decoderRef.current;
        if (voice) {
          const db = micRef.current!.read();
          // Sur mode reads the note too (measured here, then thrown away)
          const f = pitchRef.current ? pitchRef.current.update(db, micRef.current!.readPitch(), dt || DT) : decoderRef.current!.update(db, dt || DT);
          if ('duck' in f) voiceDuck = f.duck;
          move = input.current.jump ? 2 : f.move;
          jump = f.jump || input.current.jump;
          strength = f.jump ? f.strength : 1;
          if (meterRef.current) meterRef.current.style.width = `${Math.round(f.level * 100)}%`;
          // the bar flashes when a voice jump starts, so you can see why the hen jumped
          if (f.jump && !voiceJumpRef.current && meterBoxRef.current) {
            const box = meterBoxRef.current; box.style.boxShadow = '0 0 0 2px #fbbf24';
            setTimeout(() => { box.style.boxShadow = ''; }, 180);
          }
          voiceJumpRef.current = f.jump;
          // in a chase the hen can run by itself (voice setting, on by default): sound is only needed to jump
          if (autoRunRef.current && level.chase && (!level.chase.zones || s.chaseZone >= 0)) move = 2;
        }
        // Lambi Daud: build the course a few stretches ahead (seeds checked in a background worker)
        if (runRef.current && runRef.current.built < ENDLESS_STRETCHES) {
          const r = runRef.current;
          const left = endlessEnd(r) - s.hero.x;
          const known = endlessTries.current.get(r.built);
          if (left < 320 && known !== undefined) growEndless(r, s, known);
          else if (left < 70) growEndless(r, s); // the worker is behind: check it here (a short pause)
        }
        while (acc >= DT && s.status === 'playing') {
          const inp: Input = { move, jump, strength, duck: input.current.duck || voiceDuck, ...(voice ? { voice: true } : {}) };
          step(s, level, inp);
          inputsRef.current.push(inp);
          acc -= DT;
        }
        if (s.events.includes('rest') && s.restIndex >= 0) { if (!level.endless) savePlace(placeKeyRef.current, s.restIndex, s.collected); showToastRef.current(tRef.current(level.endless ? 'restHeart' : 'restSaved')); }
        if (s.events.includes('restart')) showToastRef.current(tRef.current('backToRest'));
        if (s.events.includes('nearmiss')) showToastRef.current(tRef.current('nearMiss'));
        if (s.events.includes('combo')) showToastRef.current(tRef.current('comboToast', { n: s.bestCombo }));
        soundRef.current?.play(s.events);
        // the speaker's jump or shell sound shouldn't start another voice jump
        if (voiceOnRef.current && decoderRef.current && !pitchRef.current && s.events.some((e) => e === 'jump' || e === 'bounce' || e === 'kaudi' || e === 'checkpoint')) decoderRef.current.blockOnset(0.15);
        s.events.length = 0;
        if (s.status !== 'playing') finish(s);
        const progress = level.endless ? 0 : Math.max(0, Math.min(1, (s.hero.x - level.start.x) / (level.finish - level.start.x)));
        const distance = Math.max(0, Math.round(s.hero.x - level.start.x));
        // the top bar changes a few times a second at most (each change redraws the screen's controls)
        const shown = hudShown.current;
        if (shown.kaudi !== s.kaudiCount || shown.hearts !== s.hearts || (now - hudT > 250 && (Math.abs(shown.progress - progress) > 0.01 || (level.endless && distance !== shown.distance)))) {
          hudT = now;
          hudShown.current = { kaudi: s.kaudiCount, hearts: s.hearts, progress, distance };
          setHud(hudShown.current);
        }
      } else acc = 0;
      try { rendererRef.current?.draw(s); drawErrors.current = 0; } catch (err) {
        // a broken frame shouldn't stop the game: say so once, and switch to the 2D picture if it keeps failing
        if (drawErrors.current === 0) console.warn('[Awaaz Uchhal] the picture could not be drawn', err);
        drawErrors.current += 1;
        if (drawErrors.current === 20) setForce2D(true);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [level, open, finish]);

  // ---- keyboard
  const keyRef = useRef<(e: KeyboardEvent, down: boolean) => void>(() => {});
  const resultReady = () => performance.now() - resultAtRef.current > RESULT_KEY_WAIT_MS;
  keyRef.current = (e, down) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    const k = e.key;
    // a held key repeats: only the first press counts (holding Space across the finish
    // used to skip the result card, or restart the level)
    if (down && e.repeat) {
      if (k === ' ' || k === 'ArrowUp' || k === 'ArrowDown' || k === 'w' || k === 'W' || k === 's' || k === 'S') e.preventDefault();
      return;
    }
    if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') {
      e.preventDefault();
      if (down && phaseRef.current === 'ready') { start(); return; }
      if (down && phaseRef.current === 'result') { if (resultReady()) { if (result?.won && nextOpen) onNext(); else start(); } return; }
      input.current.jump = down;
      return;
    }
    if (k === 's' || k === 'S' || k === 'ArrowDown') { e.preventDefault(); input.current.duck = down; return; }
    if (!down) return;
    if (k === 'Enter' && phaseRef.current !== 'playing') { e.preventDefault(); if (phaseRef.current === 'ready') start(); else if (!resultReady()) return; else if (result?.won && nextOpen) onNext(); else start(); return; }
    if ((k === 'p' || k === 'P' || k === 'Escape') && phaseRef.current === 'playing') { e.preventDefault(); if (pausedRef.current) void resume(); else pause(); return; }
    if (k === 'r' || k === 'R') { e.preventDefault(); void start('fresh'); }
  };
  useEffect(() => {
    const dn = (e: KeyboardEvent) => keyRef.current(e, true);
    const up = (e: KeyboardEvent) => keyRef.current(e, false);
    window.addEventListener('keydown', dn); window.addEventListener('keyup', up);
    // let go of everything when the window loses focus
    const blur = () => { input.current = { jump: false, duck: false }; };
    window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', dn); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
  }, []);

  // the mic goes off when you leave, and the game pauses when the tab is hidden
  useEffect(() => {
    const onHide = () => { if (document.hidden && phaseRef.current === 'playing') { setPaused(true); stopMic(); } };
    document.addEventListener('visibilitychange', onHide);
    return () => { document.removeEventListener('visibilitychange', onHide); stopMic(); soundRef.current?.dispose(); soundRef.current = null; };
  }, [stopMic]);
  const pause = () => {
    if (phaseRef.current !== 'playing') return;
    setPaused(true); soundRef.current?.stopMusic();
    // a voice recording for the clip can't survive a pause (the mic goes off), so it is dropped
    try { if (voiceRecRef.current?.state === 'recording') { voiceRecRef.current.onstop = null; voiceRecRef.current.stop(); } } catch { /* ignore */ }
    voiceRecRef.current = null; voiceChunks.current = [];
    stopMic();
  };
  const resume = async () => { if (voiceOnRef.current) { const ok = await micOn(); if (!ok) setVoiceOn(false); } soundRef.current?.start(); setPaused(false); };

  // quick play from the Games list: start at once
  const [params] = useSearchParams();
  const firstTime = params.get('first') === '1';
  // a friend's challenge: "beat my score" (from a shared link)
  const beat = Math.max(0, Math.min(10_000_000, Math.floor(Number(params.get('beat')) || 0)));
  /** Shares a link to this level (or today's Lambi Daud) with your score to beat. */
  const challenge = async (pts: number) => {
    const q = endless ? `endless=1&beat=${pts}` : daily ? `daily=1&beat=${pts}` : `level=${levelNo}&beat=${pts}`;
    const url = `${window.location.origin}/games/awaaz?${q}`;
    const text = t('challengeText', { n: fmt(pts), game: endless ? 'Lambi Daud' : daily ? 'Aaj ki Daud' : `${t('level')} ${fmt(levelNo)}` });
    try {
      if (navigator.share) { await navigator.share({ text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`);
      showToast(t('linkCopied'));
    } catch { /* the player closed the share sheet */ }
  };
  const [tip, setTip] = useState(false);
  useEffect(() => { if (firstTime && phase === 'playing') { setTip(true); const id = setTimeout(() => setTip(false), 5000); return () => clearTimeout(id); } return undefined; }, [firstTime, phase]);
  useEffect(() => { if (params.get('quick') === '1' && open) start(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  if (!open) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <Lock className="w-10 h-10 text-white/40" />
        <p className="text-white font-black text-xl">{t('lockedLevel', { n: fmt(levelNo) })}</p>
        <p className="text-white/50 text-sm">{t('playBefore')}</p>
        <button onClick={onMap} className="px-5 py-3 rounded-2xl bg-white/10 text-white font-bold">{t('levels')}</button>
      </div>
    );
  }

  const press = (down: boolean) => (e: React.PointerEvent) => {
    e.preventDefault();
    if (down && phaseRef.current === 'ready') { void start(); return; }
    if (phaseRef.current !== 'playing') return;
    input.current.jump = down;
  };

  return (
    <>
      <GamePauseSheet open={paused} onResume={() => { void resume(); }} onRestart={() => { setPaused(false); void start('fresh'); }} onQuit={() => { setPaused(false); onMap(); }} quitLabel="Quit to levels" />
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
        <button onClick={onMap} aria-label="Back to levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <div className="text-center">
          <p className="text-white font-black text-lg">{endless ? '🛣️ Lambi Daud' : daily ? '📅 Aaj ki Daud' : <>{level.chase ? chaseEmoji(level.chase.skin) + ' ' : ''}{t('level')} {fmt(levelNo)}</>}</p>
          <p className="text-amber-300 text-xs font-bold">{endless ? `${t('endlessTitle')} · ${th.name}` : daily ? t('todaysRun') : `${levelTitle} · ${th.name}`}</p>
        </div>
        <button onClick={pause} aria-label="Pause" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Pause className="w-4 h-4 text-white" /></button>
      </div>
      <div className="flex items-center justify-center gap-3 px-4 pb-2 text-xs font-bold">
        <span className="flex items-center gap-0.5" aria-label={`${hud.hearts} hearts left`}>{[0, 1, 2].map((i) => <Heart key={i} className={`w-5 h-5 transition-transform ${i < hud.hearts ? 'fill-red-500 text-red-500' : 'text-white/20 scale-90'}`} />)}</span>
        <span className="px-2.5 py-1 rounded-full bg-amber-400/15 text-amber-100 font-black">🐚 {hud.kaudi}/{level.kaudi.length}</span>
        {voiceOn && phase === 'playing' && <span className="px-2 py-1 rounded-full bg-emerald-400/15 text-emerald-200 text-[11px]" aria-label="Microphone on">🎤</span>}
        {endless ? <span className="px-2.5 py-1 rounded-full bg-white/5 text-white font-black">🛣️ {fmt(hud.distance)} m</span>
          : <div className="flex-1 max-w-[160px] h-2 rounded-full bg-white/10 overflow-hidden" aria-hidden="true"><div className="h-full bg-amber-400" style={{ width: `${hud.progress * 100}%` }} /></div>}
      </div>
      {voiceOn && phase === 'playing' && !paused && (
        <div className="flex items-center gap-2 px-6 pb-2" aria-label="Microphone on">
          <span className="text-xs" aria-hidden="true">🎤</span>
          <div className="flex-1 relative pb-3" aria-hidden="true">
            <div ref={meterBoxRef} className="h-2.5 rounded-full bg-white/10 overflow-hidden relative transition-shadow">
              <div ref={meterRef} className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-red-500" style={{ width: '0%' }} />
            </div>
            {marks && ([['walk', marks.walk, 'markWalk'], ['run', marks.run, 'markRun'], ['jump', marks.jump, 'markJump']] as const).map(([id, at, key]) => (
              <span key={id} className="absolute top-0 flex flex-col items-center -translate-x-1/2" style={{ left: `${at * 100}%` }}>
                <span className="w-0.5 h-2.5 bg-white/70" />
                <span className="text-[9px] leading-none text-white/60 mt-0.5">{t(key)}</span>
              </span>
            ))}
          </div>
          <span className="text-white/50 text-[10px]">🔒</span>
        </div>
      )}
      {boardOpen && <DailyBoard board={board} onClose={() => setBoardOpen(false)} />}
      {result && (
        <ShareResult open={shareOpen} onClose={() => setShareOpen(false)} onOpenVibes={() => navigate('/vibes?create=1')}
          level={level} levelNo={levelNo} worldName={th.name} inputs={resumed ? [] : inputsRef.current} voice={voiceBlob}
          stars={result.stars} kaudi={`${result.kaudi}/${result.total}`} score={fmt(result.score)} heroId={heroUnlocked(loadHero(), totalStars(all)) ? loadHero() : 'kukdi'} />
      )}
      {micNote && <p role="status" className="text-amber-200 text-xs text-center px-4 pb-2">{micNote}</p>}

      <div className="relative mx-3 rounded-3xl overflow-hidden border border-white/10 select-none" style={{ touchAction: 'none' }}
        onPointerDown={press(true)} onPointerUp={press(false)} onPointerCancel={press(false)} onPointerLeave={press(false)} onContextMenu={(e) => e.preventDefault()}>
        <canvas key={force2D ? 'flat' : '3d'} ref={canvasRef} className="block w-full" style={{ height: 'min(62dvh, 70vw)' }} />
        {loading && <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-white text-sm font-bold">{t('makingLevel')}</div>}
        {showFps && <span ref={fpsRef} className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/60 text-[10px] font-mono text-emerald-300 pointer-events-none" aria-hidden="true">– fps</span>}
        {tip && <p role="status" className="absolute top-1/3 left-1/2 -translate-x-1/2 px-4 py-2 rounded-2xl bg-black/70 text-sm font-black text-white pointer-events-none text-center">{t('firstTip')}</p>}
        {toast && phase === 'playing' && <p role="status" className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-xl bg-black/70 text-xs font-bold text-amber-100 pointer-events-none whitespace-nowrap">{toast}</p>}
        {lightNote && <p role="status" className="absolute top-2 right-2 max-w-[60%] px-2 py-1 rounded-lg bg-black/60 text-[10px] text-amber-200 pointer-events-none">{t('madeLighter')}</p>}
        {hqSlow !== null && (
          <div role="status" className="absolute top-2 left-2 right-2 sm:left-auto sm:max-w-xs px-3 py-2 rounded-xl bg-black/75 text-[11px] text-amber-100" onPointerDown={(e) => e.stopPropagation()}>
            <p>{t('hqSlow', { n: hqSlow })}</p>
            <div className="flex gap-2 mt-2">
              <button onClick={() => { saveQuality('auto'); setHqSlow(null); showToast(t('hqAutoNext')); }} className="px-3 py-1.5 rounded-lg bg-amber-400 text-black font-bold">{t('hqUseAuto')}</button>
              <button onClick={() => { saveHqOk(true); setHqSlow(null); }} className="px-3 py-1.5 rounded-lg bg-white/10 text-white font-bold">{t('hqKeep')}</button>
            </div>
          </div>
        )}
        {phase === 'ready' && !loading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 text-center p-4">
            <p className="text-white text-2xl font-black">{endless ? 'Lambi Daud' : daily ? 'Aaj ki Daud' : levelTitle}</p>
            {endless && <p className="text-amber-200 text-xs mt-1 max-w-xs">{t('endlessLine')}</p>}
            {beat > 0 && <p className="text-sky-300 text-sm font-black mt-1">{t('beatThis', { n: fmt(beat) })}</p>}
            <p className="text-white/80 text-sm mt-1 max-w-xs">{level.chase ? t(chaseKey(level.chase.skin)) + ' ' : ''}{t(mode === 'voice' ? (loadSettings().pitch && loadPitchCalibration() ? 'readyPitch' : loadSettings().blow ? 'readyBlow' : 'readyVoice') : 'readyTouch')}</p>
            {level.rests?.length ? <p className="text-white/60 text-[11px] mt-1 max-w-xs">{t(endless ? 'restLineEndless' : 'restLine')}</p> : null}
            {saved ? (
              <div className="mt-4 flex flex-col gap-2 w-full max-w-xs" onPointerDown={(e) => e.stopPropagation()}>
                <button onClick={() => void start()} className="px-5 py-2.5 rounded-2xl bg-amber-400 text-black font-black">{t('carryOn', { n: saved.rest + 1 })}</button>
                <button onClick={() => void start('fresh')} className="px-5 py-2 rounded-2xl bg-white/10 text-white text-sm font-bold">{t('startOver')}</button>
              </div>
            ) : <p className="mt-4 px-5 py-2.5 rounded-2xl bg-amber-400 text-black font-black">{t(mode === 'voice' ? 'tapToStartMic' : 'tapToStart')}</p>}
            {mode === 'voice' && <p className="text-white/60 text-[11px] mt-2">{t('voiceStays')}</p>}
            {mode === 'voice' && (
              <label className="mt-3 flex items-start gap-2 max-w-xs text-left text-white/80 text-[11px]" onPointerDown={(e) => e.stopPropagation()}>
                <input type="checkbox" className="mt-0.5" checked={addVoice} onChange={(e) => setAddVoice(e.target.checked)} />
                <span>{t('addVoice')}</span>
              </label>
            )}
          </div>
        )}
        {phase === 'result' && result && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60 p-4" onPointerDown={(e) => e.stopPropagation()}>
            <div className="w-full max-w-xs rounded-3xl bg-[#0F0F17] border border-white/10 p-5 text-center">
              <p className="text-white text-xl font-black">{endless ? (result.won ? t('endlessAll') : t('endlessOver', { n: fmt(result.distance) })) : result.won ? t(daily ? 'runComplete' : 'cleared') : t(result.reason)}</p>
              {beat > 0 && <p className={`text-sm font-black mt-1 ${result.score > beat ? 'text-emerald-300' : 'text-sky-300'}`}>{result.score > beat ? t('beatYes', { n: fmt(beat) }) : t('beatNo', { n: fmt(beat) })}</p>}
              {result.won && (
                <p className="text-4xl mt-1 flex justify-center gap-1" aria-label={`${result.stars} stars`}>
                  {[0, 1, 2].map((i) => <span key={i} className={i < result.stars ? 'text-yellow-300' : 'text-white/15'} style={i < result.stars ? { animation: `awaazStar 0.4s ${0.15 + i * 0.25}s ease-out both` } : undefined}>★</span>)}
                </p>
              )}
              <style>{'@keyframes awaazStar { 0% { transform: scale(0) rotate(-40deg); opacity: 0 } 70% { transform: scale(1.35) rotate(8deg); opacity: 1 } 100% { transform: scale(1) rotate(0) } }'}</style>
              <p className="text-white/70 text-sm mt-2">🐚 {result.kaudi}/{result.total} {t('kaudi')} · {fmt(result.score)} {t('points')}</p>
              {(result.nearMisses > 0 || result.bestCombo >= 3) && <p className="text-white/60 text-xs mt-1">{result.nearMisses > 0 ? t('nearMissCount', { n: result.nearMisses }) : ''}{result.nearMisses > 0 && result.bestCombo >= 3 ? ' · ' : ''}{result.bestCombo >= 3 ? t('bestComboLine', { n: result.bestCombo }) : ''}</p>}
              {result.badge && <p className="text-sky-300 text-sm font-black mt-1">{t('timeBadge')}</p>}
              {result.won && result.streak > 0 && <p className="text-orange-300 text-xs font-bold mt-1">{t('streakLine', { n: result.streak })}</p>}
              {result.goalsDone && <p className="text-emerald-300 text-sm font-black mt-1">{t('goalsDone')}</p>}
              {result.won && finalBoss && <p className="text-amber-300 text-base font-black mt-3">🏆 {t('finalWin')}</p>}
              <p className="text-amber-300 text-xs font-bold mt-1 min-h-4">
                {score.saveState === 'saving' ? t('saving') : score.coinsAwarded ? <>+<CountUp to={score.coinsAwarded} /> {t('coins')}</> : score.saveState === 'failed' ? (score.saveMessage ?? 'Not saved') : ''}
              </p>
              <div className="flex gap-2 mt-4">
                <button onClick={() => void start()} className="flex-1 py-3 rounded-2xl bg-white/10 text-white font-bold flex items-center justify-center gap-1"><RefreshCw className="w-4 h-4" /> {t(result.won ? 'replay' : 'tryAgain')}</button>
                {result.won && nextOpen && <button onClick={onNext} className="flex-[1.6] py-3.5 rounded-2xl bg-amber-400 text-black text-lg font-black flex items-center justify-center gap-1">{t('next')} <ChevronRight className="w-5 h-5" /></button>}
              </div>
              {result.won && <button onClick={() => setShareOpen(true)} className="w-full mt-2 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">📤 {t('share')}</button>}
              {(daily || endless) && <button onClick={showBoard} className="w-full mt-2 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">{t('todaysBoard')}</button>}
              {(result.won || endless) && <button onClick={() => void challenge(result.score)} className="w-full mt-2 py-2.5 rounded-2xl bg-sky-400/15 text-sky-200 text-sm font-bold">🤝 {t('challengeFriend')}</button>}
              <button onClick={onMap} className="w-full mt-2 py-2.5 rounded-2xl text-white/70 text-sm font-bold">{t('levels')}</button>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between px-4 pt-3">
        <button aria-label="Duck" className="w-20 h-14 rounded-2xl bg-white/10 text-white font-black text-sm active:bg-white/25 select-none" style={{ touchAction: 'none' }}
          onPointerDown={(e) => { e.preventDefault(); input.current.duck = true; }} onPointerUp={() => { input.current.duck = false; }} onPointerLeave={() => { input.current.duck = false; }} onPointerCancel={() => { input.current.duck = false; }}>
          ⬇ {t('duck')}
        </button>
        <p className="text-white/50 text-[11px] text-center flex-1 px-2">{t(voiceOn ? 'hintVoice' : 'hintTouch')}</p>
        <button aria-label="Jump" className="w-24 h-14 rounded-2xl bg-amber-400 text-black font-black text-sm active:bg-amber-300 select-none" style={{ touchAction: 'none' }}
          onPointerDown={press(true)} onPointerUp={press(false)} onPointerLeave={press(false)} onPointerCancel={press(false)}>
          ⬆ {t('jump')}
        </button>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- screen

export default function AwaazUchhalScreen() {
  const [params] = useSearchParams();
  const nav = useGameNav();
  const navigate = useNavigate();
  const [all, setAll] = useState<WorldProgress>(cachedAll);
  const playing = params.get('endless') === '1' ? -2 : params.get('daily') === '1' ? 0 : Number(params.get('level')) || -1;
  const [mode, setModeState] = useState<PlayMode>(loadMode);
  const setMode = (m: PlayMode) => { setModeState(m); saveMode(m); };
  const [setup, setSetup] = useState<null | 'notice' | 'settings'>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { t } = useAwaazT();
  const chooseVoice = () => { setMode('voice'); if (!loadCalibration()) setSetup('notice'); };
  const reload = useCallback(() => { loadAll().then(setAll); }, []);
  useEffect(() => { reload(); }, [reload]);
  const play = (lvl: number) => nav.openLevel({ level: String(lvl) });
  // a first-time player goes straight into level 1, with a short tip
  useEffect(() => {
    try {
      if (playing < 0 && !localStorage.getItem('awaaz_seen_v1') && totalStars(cachedAll()) === 0) {
        localStorage.setItem('awaaz_seen_v1', '1');
        nav.openLevel({ level: '1', first: '1' });
      } else localStorage.setItem('awaaz_seen_v1', '1');
    } catch { /* ignore */ }
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, []);

  return (
    <div className="h-[100dvh] bg-[#0b0a08] flex flex-col overflow-hidden">
      {playing >= 0 || playing === -2 ? (
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col pb-[calc(var(--bottom-nav-h)+2rem)]">
          <Game key={playing} levelNo={playing} all={all} onSaved={reload} onMap={() => nav.toMap()} onNext={() => play(playing + 1)}
            mode={mode} onNeedSetup={() => setSetup('notice')} />
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
            <button onClick={nav.exit} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <p className="text-white font-black text-lg">Awaaz Uchhal 🐔</p>
            <button onClick={() => navigate('/games/leaderboard')} aria-label="Leaderboard" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Trophy className="w-4 h-4 text-white" /></button>
          </div>
          <div className="px-4 pb-3 shrink-0">
            <div className="max-w-xl mx-auto flex items-center gap-2">
              <div className="flex-1 grid grid-cols-2 gap-1 p-1 rounded-2xl bg-white/5" role="radiogroup" aria-label="How to play">
                <button role="radio" aria-checked={mode === 'voice'} onClick={chooseVoice} className={`py-2 rounded-xl text-sm font-black ${mode === 'voice' ? 'bg-amber-400 text-black' : 'text-white/70'}`}>🎤 {t('voice')}</button>
                <button role="radio" aria-checked={mode === 'touch'} onClick={() => setMode('touch')} className={`py-2 rounded-xl text-sm font-black ${mode === 'touch' ? 'bg-amber-400 text-black' : 'text-white/70'}`}>👆 {t('touch')}</button>
              </div>
              {mode === 'voice' && <button onClick={() => setSetup('settings')} className="px-3 py-2.5 rounded-2xl bg-white/5 text-white text-xs font-bold">{t('voiceSettings')}</button>}
              <button onClick={() => setSettingsOpen(true)} aria-label={t('gameSettings')} className="w-11 h-11 rounded-2xl bg-white/5 text-white text-lg">⚙️</button>
            </div>
          </div>
          <WorldMap all={all} onPlay={play} onDaily={() => nav.openLevel({ daily: '1' })} onEndless={() => nav.openLevel({ endless: '1' })} />
        </>
      )}
      <GameSettings open={settingsOpen} onClose={() => setSettingsOpen(false)} totalStars={totalStars(all)} />
      <VoiceSetup open={setup !== null} startAt={setup ?? 'notice'} onClose={() => { setSetup(null); if (!loadCalibration()) setMode('touch'); }} onReady={() => { /* saved on this phone */ }} />
    </div>
  );
}
