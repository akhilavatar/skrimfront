/**
 * Vanara Veer — the monkey platformer. Veer runs through ten Indian kingdoms,
 * jumps (and jumps again in the air), swings by his tail from ropes and
 * branches, and calms corrupted creatures with his bamboo lathi. Creatures
 * are healed, never killed. Every level ends by ringing the bell of a torana
 * gate.
 *
 * Two views: the kingdom and level map, and the game. All rules are in
 * lib/vanara/engine.ts (the same code the level checker uses). The picture is
 * 2.5D with Three.js (lib/vanara/render3d.ts, downloaded only when used), or
 * a plain 2D drawing where WebGL doesn't work.
 *
 * Controls, keyboard: ← → or A D to run, Space / W / ↑ to jump (press again
 * in the air to jump again; hold near a rope or branch to grab it with the
 * tail, let go to fly off), J to swing the lathi (three quick swings = a
 * combo), K to spin, Shift to dash, Esc / P pause, R restart.
 * Touch: ◀ ▶ on the left; Dash, Spin, Lathi and Jump on the right.
 * Out of hearts after a flag? "Carry on from the flag" (the level then gives 1 star).
 * Weapons (lib/vanara/weapons.ts): pick any opened weapon on the level's
 * start card; switch while playing with the weapon button (tap = next,
 * long press = the weapon wheel) or keys 1–0, Q / E.
 * Bosses (every 10th level): hit them while they're dizzy (stars over the
 * head). Bracelet power (after beating a kingdom's boss): the Power button or L.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Heart, Lock, Pause, RefreshCw, Star, Trophy } from 'lucide-react';
import confetti from 'canvas-confetti';
import { GamePauseSheet } from '../components/games/GamePauseSheet';
import { useGameNav } from '../lib/gameNav';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import { continueFrom, DT, HEARTS, hookInReach, starGoals, newState, scoreFor, speedScoreFor, SPIN_CD, starsFor, step, type Input, type Level, type Loadout, type State } from '../lib/vanara/engine';
import { getLevel, KINGDOM_SIZE, levelsAvailable } from '../lib/vanara/levels';
import { dailyKey, dailyLevel, planFor, weekKey, weeklyLevel } from '../lib/vanara/generator';
import { ShareVanara } from '../components/vanara/ShareVanara';
import { getLeaderboard, getVanaraLevelFriends, type LeaderboardEntry, type VanaraFriendEntry } from '../lib/gamesApi';
import { addCalmed, addFruit, loadKeep, outfitOf, recordWin, saveKeep, streakNow } from '../lib/vanara/retention';
import { AlbumSheet, FriendsBoard, OutfitSheet } from '../components/vanara/VanaraExtras';
import { KINGDOMS, kingdomTheme } from '../lib/vanara/theme';
import { cachedAll, isFirstClear, kingdomOf, kingdomOpen, kingdomsHealed, levelOpen, levelsCleared, loadAll, nextInKingdom, saveLevel, starsAt, totalStars, UNLOCK_AFTER, type KingdomProgress } from '../lib/vanara/progress';
import { BRACELETS, braceletsOf, POWER_CD, type BraceletId } from '../lib/vanara/boss';
import { loadPicked, savePicked, tiersFor, unlockedFor, upgradeAt, WEAPONS, weaponOpeningAt, weaponTitle, type WeaponId } from '../lib/vanara/weapons';
import type { Renderer } from '../lib/vanara/render3d';
import { create2D } from '../lib/vanara/render2d';
import { useVanaraT } from '../lib/vanara/i18n';
import { GameSound, guessQuality, lighterOf, loadAutoResult, loadQuality, loadSound, saveAutoResult, SPEED_CHECK, type Quality } from '../lib/vanara/sound';
import { speedCheck } from '../lib/awaaz/hqSteps';
import { FruitIcon } from '../components/vanara/FruitIcon';
import { buzz, hitPauseFor } from '../lib/vanara/feel';
import { fruitOf } from '../lib/vanara/fruits';
import { markSeen, sceneAfter, sceneBefore, seen, SPEAKERS, storyOn, type Scene } from '../lib/vanara/story';
import { VanaraSettings } from '../components/vanara/VanaraSettings';

const PAGE = 100;
const fmt = (n: number) => n.toLocaleString('en-IN');
const daily0 = (n: number) => n <= 0;
/** A speed-run score back to a time (score = (600 - seconds) × 100). */
const timeOf = (score: number) => fmtTime(600 - score / 100);
const fmtTime = (sec: number) => { const m = Math.floor(sec / 60); const s = sec - m * 60; return `${m}:${s.toFixed(2).padStart(5, '0')}`; };

function hasWebGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }
/** The graphics chip's name, where the browser tells it (used only to pick the starting picture). */
function gpuName(): string {
  try {
    const gl = document.createElement('canvas').getContext('webgl') as WebGLRenderingContext | null;
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? String(gl!.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch { return ''; }
}
function quality(): Quality {
  const pref = loadQuality();
  if (pref !== 'auto') return pref;
  const cores = navigator.hardwareConcurrency || 4, mem = (navigator as any).deviceMemory || 4;
  const touch = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
  const guess = guessQuality(cores, mem, touch, gpuName());
  const checked = loadAutoResult();
  return checked ? lighterOf(guess, checked) : guess;
}
/** What's new in each part (100 levels) of a kingdom. */
function partNote(part: number): string {
  return part >= 3 ? 'part3v2' : part === 2 ? 'part2b' : part === 1 ? 'part1' : 'part0v2';
}

/** A story scene: who's speaking and what they say, one line at a time. */
function StoryScene({ scene, onDone }: { scene: Scene; onDone: () => void }) {
  const { t } = useVanaraT();
  const [i, setI] = useState(0);
  const line = scene.lines[i];
  const who = SPEAKERS[line.who];
  const name = line.who === 'boss' ? (line.vars?.b || who.name) : who.name;
  const next = () => { if (i + 1 < scene.lines.length) setI(i + 1); else onDone(); };
  return (
    <div role="dialog" aria-modal="true" aria-label={t('watchStory')} className="fixed inset-0 z-[420] bg-black/70 flex items-end justify-center p-3" onClick={next}>
      <div className="w-full max-w-md rounded-3xl bg-[#14110b] border border-amber-200/20 p-4 mb-[calc(var(--bottom-nav-h)+0.5rem)]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 mb-2">
          <span className="text-4xl" aria-hidden="true">{who.emoji}</span>
          <p className="text-amber-200 font-black">{name}</p>
          <button onClick={onDone} className="ml-auto px-3 py-1.5 rounded-xl bg-white/10 text-white/80 text-xs font-bold">{t('skip')}</button>
        </div>
        <p className="text-white text-base leading-snug min-h-[3rem]">{t(line.key, line.vars)}</p>
        <button autoFocus onClick={next} className="w-full mt-3 py-2.5 rounded-2xl bg-amber-400 text-black font-black">{i + 1 < scene.lines.length ? t('next') : t('continue')}</button>
      </div>
    </div>
  );
}

function DailyBoard({ board, onClose, speed }: { board: LeaderboardEntry[] | null; onClose: () => void; speed?: boolean }) {
  const { t } = useVanaraT();
  return (
    <div role="dialog" aria-modal="true" aria-label={t('todaysBoard')} className="fixed inset-0 z-[400] bg-black/75 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm max-h-[75dvh] overflow-y-auto bg-[#0F0F17] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg">{speed ? `⏱️ ${t('weeklyBoard')}` : `📅 ${t('todaysBoard')}`}</p>
        <p className="text-white/50 text-xs mb-3">{t(speed ? 'weeklyLine' : 'dailyLine')}</p>
        {board === null ? <p className="text-white/60 text-sm py-6 text-center">{t('loading')}</p>
          : board.length === 0 ? <p className="text-white/60 text-sm py-6 text-center">{t('noScores')}</p>
          : board.map((e) => (
            <div key={e.rank} className={`flex items-center gap-3 py-2 px-2 rounded-xl ${e.isMe ? 'bg-emerald-400/15' : ''}`}>
              <span className="w-7 text-right text-white/60 text-sm font-bold">{e.rank}</span>
              <span className="flex-1 text-white text-sm truncate">{e.isMe ? t('you') : (e.displayName || e.username || 'Player')}</span>
              <span className="text-emerald-300 text-sm font-black">{speed ? timeOf(e.score) : fmt(e.score)}</span>
            </div>
          ))}
        <button onClick={onClose} className="w-full mt-4 py-3 rounded-2xl bg-white/10 text-white font-bold">{t('close')}</button>
      </div>
    </div>
  );
}

/** Kingdoms that have levels so far (players never see a total). */
function kingdomsWithLevels(): number { return Math.min(KINGDOMS.length, Math.ceil(levelsAvailable() / KINGDOM_SIZE)); }

// ---------------------------------------------------------------- map

function KingdomMap({ all, onPlay, onDaily, onSpeed }: { all: KingdomProgress; onPlay: (level: number) => void; onDaily: () => void; onSpeed: () => void }) {
  const count = kingdomsWithLevels();
  const open = Array.from({ length: count }, (_, i) => i + 1).filter((k) => kingdomOpen(all, k));
  const [kingdom, setKingdom] = useState(open[open.length - 1] ?? 1);
  const base = (kingdom - 1) * KINGDOM_SIZE;
  const next = Math.min(nextInKingdom(all, kingdom), levelsAvailable());
  const [page, setPage] = useState(Math.floor((next - base - 1) / PAGE));
  useEffect(() => { setPage(Math.floor((Math.min(nextInKingdom(all, kingdom), levelsAvailable()) - base - 1) / PAGE)); }, [all, kingdom, base]);
  const pages = Math.floor((next - base - 1) / PAGE) + 1;
  const first = base + page * PAGE + 1;
  const last = Math.min(first + PAGE - 1, base + KINGDOM_SIZE, levelsAvailable());
  const th = kingdomTheme(kingdom);
  const allDone = next >= levelsAvailable() && starsAt(all, levelsAvailable()) > 0;
  const { t } = useVanaraT();
  const [sheet, setSheet] = useState<'album' | 'outfits' | null>(null);
  const [keep, setKeep] = useState(loadKeep);
  const streak = streakNow(keep, dailyKey());

  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--bottom-nav-h)+3rem)] w-full">
      <div className="max-w-xl mx-auto w-full">
        <div className="flex gap-2 overflow-x-auto pb-2 mb-3 -mx-1 px-1">
          {KINGDOMS.slice(0, count).map((k) => {
            const isOpen = kingdomOpen(all, k.kingdom);
            return (
              <button key={k.kingdom} disabled={!isOpen} onClick={() => setKingdom(k.kingdom)} aria-label={`${k.name}${isOpen ? '' : ', locked'}`}
                className={`shrink-0 min-w-[150px] rounded-2xl p-3 text-left border bg-gradient-to-br ${k.card} ${k.kingdom === kingdom ? 'border-white' : 'border-white/10'} ${isOpen ? '' : 'opacity-40'}`}>
                <p className="text-2xl leading-none">{isOpen ? k.emoji : '🔒'}</p>
                <p className="text-black/80 font-black text-sm mt-1">{k.name}</p>
                <p className="text-black/60 text-[11px] font-bold">{isOpen ? `★ ${fmt(all[k.kingdom - 1]?.totalStars ?? 0)}` : t('openAfter', { n: fmt((k.kingdom - 2) * KINGDOM_SIZE + UNLOCK_AFTER) })}</p>
              </button>
            );
          })}
        </div>
        {sheet === 'album' && <AlbumSheet onClose={() => setSheet(null)} />}
        {sheet === 'outfits' && <OutfitSheet onClose={() => setSheet(null)} onChange={() => setKeep(loadKeep())} />}
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="px-3 py-1.5 rounded-full bg-orange-500/15 text-orange-200 text-xs font-black">🔥 {t('streak', { n: streak })}</span>
          <span className="px-3 py-1.5 rounded-full bg-amber-400/15 text-amber-100 text-xs font-black"><FruitIcon kingdom={kingdom} size={12} /> {fmt(keep.fruit)}</span>
          <button onClick={() => setSheet('album')} className="px-3 py-1.5 rounded-full bg-white/10 text-white text-xs font-black">📖 {t('album')}</button>
          <button onClick={() => setSheet('outfits')} className="px-3 py-1.5 rounded-full bg-white/10 text-white text-xs font-black">👕 {t('outfits')}</button>
        </div>
        <button onClick={onDaily} className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 mb-3 flex items-center gap-3 text-left">
          <span className="text-2xl" aria-hidden="true">📅</span>
          <span className="flex-1"><span className="block text-white font-black text-sm">{t('dailyTitle')}</span><span className="block text-white/55 text-xs">{t('dailyLine')}</span></span>
          <span className="px-3 py-1.5 rounded-xl bg-emerald-400 text-black text-xs font-black">{t('play')}</span>
        </button>
        <button onClick={onSpeed} className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 mb-3 flex items-center gap-3 text-left">
          <span className="text-2xl" aria-hidden="true">⏱️</span>
          <span className="flex-1"><span className="block text-white font-black text-sm">{t('weeklyTitle')}</span><span className="block text-white/55 text-xs">{t('weeklyLine')}</span></span>
          <span className="px-3 py-1.5 rounded-xl bg-sky-400 text-black text-xs font-black">{t('play')}</span>
        </button>
        <div className={`rounded-3xl bg-gradient-to-br ${th.card} p-4 mb-4 flex items-center gap-3`}>
          <div className="flex-1">
            <p className="text-black/60 text-xs font-bold uppercase tracking-widest">{allDone ? t(levelsAvailable() >= KINGDOMS.length * KINGDOM_SIZE ? 'allHealed' : 'moreSoon') : th.name}</p>
            <p className="text-black text-2xl font-black">{t('level')} {fmt(next)}</p>
            <p className="text-black/70 text-xs font-bold flex items-center gap-1 mt-0.5"><Star className="w-3 h-3 fill-black/70" /> {fmt(totalStars(all))} {t('stars')} · {th.tagline}</p>
          </div>
          <button onClick={() => onPlay(next)} className="px-6 py-3 rounded-2xl bg-black text-white font-black">{t('play')}</button>
        </div>
        <div className="flex items-center gap-2 mb-3">
          <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} aria-label="Previous levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center disabled:opacity-30"><ChevronLeft className="w-4 h-4 text-white" /></button>
          <p className="flex-1 text-center text-white font-black text-sm">{t('levels')} {fmt(first)}–{fmt(last)}<span className="block text-white/55 text-[11px] font-bold">{kingdom === 1 ? t(partNote(planFor(first).part)) : planFor(first).part === 1 ? t('part1') : planFor(first).part === 2 ? t('part2b') : th.tagline}</span></p>
          <button onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page >= pages - 1} aria-label="Next levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center disabled:opacity-30"><ChevronRight className="w-4 h-4 text-white" /></button>
        </div>
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i).map((lvl) => {
            const isOpen = levelOpen(all, lvl);
            const st = starsAt(all, lvl);
            return (
              <button key={lvl} disabled={!isOpen} onClick={() => onPlay(lvl)} aria-label={`Level ${lvl}${isOpen ? (lvl === next ? ', play next' : '') : ', locked'}`}
                className={`aspect-square rounded-2xl border flex flex-col items-center justify-center gap-0.5 active:scale-95 transition
                  ${!isOpen ? 'bg-white/[0.02] border-white/5 text-white/20' : lvl === next ? 'bg-emerald-400/20 border-emerald-300 text-white' : 'bg-white/5 border-white/10 text-white'}`}>
                {!isOpen ? <Lock className="w-3.5 h-3.5" /> : <span className="text-sm font-black leading-none">{(lvl - base) % 100 === 0 ? '👑' : (lvl - base) % 10 === 0 ? '⚔️' : (lvl - base) % 5 === 0 ? '🌿' : ''}{lvl}</span>}
                {isOpen && <span className="text-[10px] leading-none text-yellow-300">{st ? '★'.repeat(st) + '☆'.repeat(3 - st) : lvl === next ? '▶' : ''}</span>}
              </button>
            );
          })}
        </div>
        <p className="text-center text-white/60 text-xs mt-4">{t('mapNote')} {t('legend')}</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the game

interface Hud { kaudi: number; hearts: number; progress: number; spin: number; friends: string; boss: number; power: number }
/** Animal friends: freed from cages, each helps for the rest of the level. */
const FRIENDS: Record<string, { emoji: string; name: string }> = {
  haathi: { emoji: '🐘', name: 'Haathi' },
  mor: { emoji: '🦚', name: 'Mor' },
  bagh: { emoji: '🐅', name: 'Bagh' },
  saras: { emoji: '🕊️', name: 'Saras' },
};
interface Result {
  /** speed run: seconds taken, and whether it counts (no carrying on) */
  time?: number; timeCounts?: boolean;
  won: boolean; stars: number; score: number; kaudi: number; total: number; calmed: number; canContinue: boolean;
  /** first clear only: a weapon that opens on the next level, or the upgrade this level earned */
  newWeapon?: WeaponId; upgrade?: WeaponId; bracelet?: BraceletId;
  /** which star goals were met */
  goals?: { bell: boolean; hearts: boolean; fruit: boolean; fruitNeed: number };
  /** a cleared level: fruit put into the store, and the streak (with today's basket on a new day) */
  kept?: { fruit: number; streak: number; basket: number };
}
interface GameProps {
  /** overall level number, 0 for today's level, -1 for this week's speed run */
  levelNo: number; all: KingdomProgress; onSaved: () => void; onMap: () => void; onNext: () => void;
}

/** What the touch buttons and keys are holding right now. */
interface Held { left: boolean; right: boolean; jump: boolean; attack: boolean; dash: boolean; special: boolean; power?: boolean }

function Game(props: GameProps) {
  const { t: tx } = useVanaraT();
  const [level, setLevel] = useState<Level | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setLevel(null); setFailed(false);
    const t = setTimeout(() => { try { setLevel(props.levelNo === 0 ? dailyLevel(dailyKey()) : props.levelNo === -1 ? weeklyLevel(weekKey()) : getLevel(props.levelNo)); } catch { setFailed(true); } }, 20);
    return () => clearTimeout(t);
  }, [props.levelNo]);
  if (failed) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-white font-black text-xl">{tx('notHere')}</p>
        <button onClick={props.onMap} className="px-5 py-3 rounded-2xl bg-white/10 text-white font-bold">{tx('backToLevels')}</button>
      </div>
    );
  }
  if (!level) return <div className="flex-1 flex items-center justify-center text-white/70 text-sm font-bold">{tx('gettingReady')}</div>;
  return <Play {...props} level={level} />;
}

function Play({ level, levelNo, all, onSaved, onMap, onNext }: GameProps & { level: Level }) {
  const { t } = useVanaraT();
  const navigate = useNavigate();
  const th = kingdomTheme(level.kingdom);
  const fruit = fruitOf(level.kingdom);
  const soundRef = useRef<GameSound | null>(null);
  // story: a scene before this level (once), and one after its first clear
  const [scene, setScene] = useState<Scene | null>(() => {
    if (daily0(levelNo) || !storyOn()) return null;
    const sc = sceneBefore(levelNo, level.boss?.name);
    return sc && !seen(sc.id) ? sc : null;
  });
  const endScene = (sc: Scene) => { markSeen(sc.id); setScene(null); };
  const speed = levelNo === -1;
  const daily = levelNo <= 0; // today's level or the speed run: no level number, no progress saved
  const open = daily || levelOpen(all, levelNo);
  // the run's inputs, step by step (a replay clip plays them again)
  const inputsRef = useRef<Input[]>([]);
  const startLoadout = useRef<Loadout | undefined>(undefined);
  const [shareOpen, setShareOpen] = useState(false);
  // friends on this level: you and the people you follow; hidden quietly when it can't load
  const [friends, setFriends] = useState<VanaraFriendEntry[] | null | 'off'>(null);
  const [friendsAsk, setFriendsAsk] = useState(0);
  const [friendsOpen, setFriendsOpen] = useState(false);
  useEffect(() => {
    if (daily) return;
    let gone = false;
    getVanaraLevelFriends(levelNo).then((rows) => { if (!gone) setFriends(rows); }).catch(() => { if (!gone) setFriends('off'); });
    return () => { gone = true; };
  }, [levelNo, daily, friendsAsk]);
  const toBeat = (() => {
    if (!Array.isArray(friends)) return null;
    const mine = friends.find((f) => f.isMe)?.score ?? 0;
    const above = friends.filter((f) => !f.isMe && f.score > mine);
    return above.length ? above[above.length - 1] : null;
  })();
  const [board, setBoard] = useState<LeaderboardEntry[] | null>(null);
  const [boardOpen, setBoardOpen] = useState(false);
  const showBoard = () => { setBoardOpen(true); setBoard(null); getLeaderboard(speed ? 'vanara_speed' : 'vanara_daily', { window: speed ? 'week' : 'daily', limit: 50 }).then(setBoard).catch(() => setBoard([])); };
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  // weapons and upgrades count the levels cleared in all kingdoms together (not level numbers)
  const clearedBefore = useRef(levelsCleared(all)).current;
  const weapons = unlockedFor(clearedBefore + 1);
  const tiers = tiersFor(clearedBefore);
  const [picked, setPicked] = useState<WeaponId>(() => { const p = loadPicked(); return weapons.includes(p) ? p : 'lathi'; });
  const pendingWeapon = useRef<WeaponId | null>(null);
  const [inHand, setInHand] = useState<WeaponId>(picked);
  const [wheel, setWheel] = useState(false);
  const bracelets = braceletsOf(kingdomsHealed(all));
  const firstClear = useRef(!daily && isFirstClear(all, levelNo)).current;
  const loadout = () => ({ weapons, tiers, weapon: picked, bracelets });
  const stateRef = useRef<State>(newState(level, loadout()));
  const held = useRef<Held>({ left: false, right: false, jump: false, attack: false, dash: false, special: false });
  const [phase, setPhase] = useState<'ready' | 'playing' | 'result'>('ready');
  const phaseRef = useRef(phase); phaseRef.current = phase;
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false); pausedRef.current = paused;
  const [hud, setHud] = useState<Hud>({ kaudi: 0, hearts: HEARTS, progress: 0, spin: 1, friends: '', boss: -1, power: 1 });
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  // the speed check (Automatic picture only): frames counted over the first seconds of play
  const speedRef = useRef({ frames: 0, secs: 0, done: loadQuality() !== 'auto' });
  // teaching levels: "keep holding Jump" when a rope is in reach
  const teach = level.kingdom === 1 && levelNo >= 3 && levelNo <= 5;
  const [holdHint, setHoldHint] = useState(false);
  // ?vvdebug=1: a small corner with frames a second, draw calls and the picture level (for testing on phones)
  const debug = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('vvdebug') === '1';
  const [dbg, setDbg] = useState('');
  const dbgRef = useRef({ frames: 0, secs: 0 });
  const holdHintRef = useRef(false);
  const scorePlay = useGameScoreSession('vanara_play');
  const scoreDaily = useGameScoreSession('vanara_daily');
  const scoreSpeed = useGameScoreSession('vanara_speed');
  const score = speed ? scoreSpeed : daily ? scoreDaily : scorePlay;
  const submitFinalScore = score.submitFinalScore;
  const finishedRef = useRef(false);
  const nextOpen = !daily && levelNo < levelsAvailable();

  const start = useCallback(() => {
    startLoadout.current = loadout();
    stateRef.current = newState(level, startLoadout.current);
    inputsRef.current = [];
    setInHand(picked); pendingWeapon.current = null; setWheel(false); hudFriends.current = ''; setFriendNote(null);
    held.current = { left: false, right: false, jump: false, attack: false, dash: false, special: false };
    setResult(null);
    setHud({ kaudi: 0, hearts: HEARTS, progress: 0, spin: 1, friends: '', boss: -1, power: 1 });
    finishedRef.current = false;
    score.beginSession();
    // sounds start from this tap (browsers need one)
    soundRef.current?.dispose();
    soundRef.current = new GameSound(loadSound(), level.kingdom, !!level.boss);
    soundRef.current.start();
    setPhase('playing');
  }, [level, score, picked]); // eslint-disable-line react-hooks/exhaustive-deps

  const finish = useCallback((s: State) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const won = s.status === 'won';
    const stars = starsFor(s, level);
    const pts = speed ? speedScoreFor(s) : scoreFor(s, level);
    const canContinue = !won && s.checkpoint.x > level.start.x;
    const first = won && firstClear;
    // a first clear adds one to the levels cleared: a weapon opens for the next one, or this one earned an upgrade
    const nw = first ? weaponOpeningAt(clearedBefore + 2) : null;
    const up = first ? upgradeAt(clearedBefore + 1) : null;
    const br = first && levelNo % KINGDOM_SIZE === 0 ? BRACELETS[kingdomOf(levelNo) - 1]?.id : undefined;
    setResult({ goals: starGoals(s, level), won, stars, score: pts, kaudi: s.kaudiCount, total: level.kaudi.length, calmed: s.calmedCount, canContinue, newWeapon: nw ?? undefined, upgrade: up ?? undefined, bracelet: br, time: speed ? s.t : undefined, timeCounts: speed ? s.continues === 0 : undefined });
    setPhase('result');
    // a run that can still carry on from a flag isn't scored yet
    if (canContinue) { finishedRef.current = false; return; }
    // today's level has no level number: it scores on today's board only
    void submitFinalScore(pts, daily ? undefined : { level: levelNo, won });
    if (won) {
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
      // fruit, the streak and the album live on this phone (play money only)
      const keep = loadKeep();
      const day = recordWin(keep, dailyKey());
      addFruit(keep, s.kaudiCount);
      addCalmed(keep, level.creatures.filter((_, i) => s.creatures[i]?.calmed).map((c) => c.kind));
      saveKeep(keep);
      setResult((r) => (r ? { ...r, kept: { fruit: s.kaudiCount, streak: day.count, basket: day.basket } } : r));
      if (!daily) window.setTimeout(() => setFriendsAsk((n) => n + 1), 1500);
      if (!daily) void saveLevel(levelNo, stars as 1 | 2 | 3, pts).then(onSaved);
      const after = first && storyOn() ? sceneAfter(levelNo, level.boss?.name) : null;
      if (after && !seen(after.id)) window.setTimeout(() => setScene(after), 1200);
    }
  }, [level, levelNo, daily, onSaved, submitFinalScore]);

  // picture: 3D where possible, 2D otherwise
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || !open) return;
    let cancelled = false;
    setLoading(true);
    const use2D = () => { if (!cancelled) { rendererRef.current = create2D(cv, level); setLoading(false); } };
    if (hasWebGL()) {
      import('../lib/vanara/render3d').then(({ create3D }) => {
        if (cancelled) return;
        try { rendererRef.current = create3D(cv, level, { quality: quality(), outfit: outfitOf(loadKeep().outfits.on) }); setLoading(false); } catch { use2D(); }
      }).catch(use2D);
    } else use2D();
    const onResize = () => rendererRef.current?.resize();
    window.addEventListener('resize', onResize);
    return () => { cancelled = true; window.removeEventListener('resize', onResize); rendererRef.current?.dispose(); rendererRef.current = null; };
  }, [level, open]);

  // the loop: fixed steps of 1/60 s, drawn every frame
  useEffect(() => {
    if (!open) return;
    let raf = 0, last = 0, acc = 0, holdUntil = 0;
    const loop = (now: number) => {
      const s = stateRef.current;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (phaseRef.current === 'playing' && !pausedRef.current) {
        // a hit pause: the game holds still for a moment on a big hit (time doesn't run)
        if (now < holdUntil) { try { rendererRef.current?.draw(s); } catch { /* ignore */ } raf = requestAnimationFrame(loop); return; }
        acc += dt;
        const sc = speedRef.current;
        if (!sc.done && last && rendererRef.current) {
          sc.frames += 1; sc.secs += dt;
          if (sc.secs >= SPEED_CHECK.seconds) {
            const res = speedCheck(sc.frames, sc.secs, SPEED_CHECK.minFps);
            if (res && !res.pass) {
              // far too slow: two steps at once, so the picture settles in a few seconds, not twenty
              let q = rendererRef.current.lighter();
              if (q && res.fps < SPEED_CHECK.veryLow) q = rendererRef.current.lighter() ?? q;
              // any slow check on High starts the next visit at Medium
              if (q) { saveAutoResult(q === 'high' ? 'medium' : q); sc.frames = 0; sc.secs = 0; } else sc.done = true;
            } else sc.done = true;
          }
        }
        const k = held.current;
        const inp: Input = { dir: k.right && !k.left ? 1 : k.left && !k.right ? -1 : 0, jump: k.jump, attack: k.attack, dash: k.dash, special: k.special, power: !!k.power };
        if (pendingWeapon.current) { inp.weapon = pendingWeapon.current; pendingWeapon.current = null; }
        let hold = 0;
        while (acc >= DT && s.status === 'playing') {
          step(s, level, inp); inputsRef.current.push({ ...inp }); inp.weapon = undefined; acc -= DT;
          soundRef.current?.play(s.events);
          if (s.events.length) {
            rendererRef.current?.fx(s.events, s); buzz(s.events); hold = Math.max(hold, hitPauseFor(s.events));
            if (s.events.includes('freeFall')) { setFriendNote(tr0('freeFall')); window.setTimeout(() => setFriendNote(null), 3500); }
          }
          s.events.length = 0;
          if (hold) { acc = 0; break; }
        }
        if (hold) holdUntil = now + hold;
        if (debug && rendererRef.current) {
          const d = dbgRef.current; d.frames += 1; d.secs += dt;
          if (d.secs >= 0.5) { const st = rendererRef.current.stats(); setDbg(`${Math.round(d.frames / d.secs)} fps · ${st.calls} draws · ${Math.round(st.triangles / 1000)}k tris · ${st.quality}`); d.frames = 0; d.secs = 0; }
        }
        if (s.weapon !== inHandRef.current) { inHandRef.current = s.weapon; setInHand(s.weapon); }
        if (teach) {
          // in the air near a rope without holding Jump, or on the first swing: remind them to hold it
          const hx = s.hero.x + 0.3, hy = s.hero.y + 0.5;
          const near = !s.hero.onGround && !s.hero.swing && (hookInReach(s, level) >= 0 || level.hooks.some((k) => k.y >= hy + 0.5 && Math.hypot(k.x - hx, k.y - hy) < 3.5));
          const want = (near && !held.current.jump) || (!!s.hero.swing && s.swings <= 1);
          if (want !== holdHintRef.current) { holdHintRef.current = want; setHoldHint(want); }
        }
        s.events.length = 0;
        if (s.status !== 'playing') finish(s);
        const progress = Math.max(0, Math.min(1, (s.hero.x - level.start.x) / (level.finish.x - level.start.x)));
        const spin = 1 - Math.max(0, s.hero.spinCd) / SPIN_CD;
        const friends = s.friends.join(',');
        if (friends !== hudFriends.current) {
          const added = s.friends.find((f) => !hudFriends.current.split(',').includes(f));
          hudFriends.current = friends;
          if (added) { setFriendNote(tr0('joined', { f: `${FRIENDS[added].emoji} ${FRIENDS[added].name}`, h: tr0(`help_${added}`) })); window.setTimeout(() => setFriendNote(null), 3500); }
        }
        // the boss bar shows once Veer reaches the arena
        const boss = s.boss && level.boss && s.hero.x >= level.boss.x0 - 2 ? s.boss.hp : -1;
        // the music builds up as a boss comes near, and more in the fight
        if (level.boss && s.boss) soundRef.current?.setIntensity(s.boss.phase === 'calm' ? 0 : boss >= 0 ? 2 : s.hero.x >= level.boss.x0 - 25 ? 1 : 0);
        const power = 1 - Math.max(0, s.powerCd) / POWER_CD;
        setHud((h) => (h.kaudi !== s.kaudiCount || h.hearts !== s.hearts || Math.abs(h.progress - progress) > 0.01 || Math.abs(h.spin - spin) > 0.04 || h.friends !== friends || h.boss !== boss || Math.abs(h.power - power) > 0.04 ? { kaudi: s.kaudiCount, hearts: s.hearts, progress, spin, friends, boss, power } : h));
      } else acc = 0;
      try { rendererRef.current?.draw(s); } catch { /* a broken frame shouldn't stop the game */ }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [level, open, finish, teach, debug]);

  /** Out of hearts: carry on from the last flag (same score session; the level then gives 1 star). */
  const carryOn = () => {
    stateRef.current = continueFrom(stateRef.current);
    held.current = { left: false, right: false, jump: false, attack: false, dash: false, special: false };
    setResult(null);
    setPhase('playing');
  };
  const inHandRef = useRef<WeaponId>(picked);
  const tRef = useRef(t); tRef.current = t;
  const tr0 = (k: string, v?: Record<string, string | number>) => tRef.current(k, v);
  const hudFriends = useRef('');
  const [friendNote, setFriendNote] = useState<string | null>(null);
  /** Switch to a weapon (while playing), or pick it for the next start. */
  const choose = (id: WeaponId) => {
    if (!weapons.includes(id)) return;
    setPicked(id); savePicked(id);
    if (phaseRef.current === 'playing') pendingWeapon.current = id; else setInHand(id);
    setWheel(false);
  };
  const nextWeapon = (by = 1) => {
    const cur = phaseRef.current === 'playing' ? stateRef.current.weapon : picked;
    const i = weapons.indexOf(cur);
    choose(weapons[(i + by + weapons.length) % weapons.length]);
  };
  const pause = () => { if (phaseRef.current === 'playing') { setPaused(true); soundRef.current?.stopMusic(); } };
  useEffect(() => () => { soundRef.current?.dispose(); soundRef.current = null; }, []);

  // keyboard
  const keyRef = useRef<(e: KeyboardEvent, down: boolean) => void>(() => {});
  keyRef.current = (e, down) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    const k = e.key;
    const map: Record<string, keyof Held> = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ' ': 'jump', ArrowUp: 'jump', w: 'jump', W: 'jump', j: 'attack', J: 'attack', k: 'special', K: 'special', Shift: 'dash', l: 'power', L: 'power' };
    const act = map[k];
    if (act) {
      e.preventDefault();
      if (down && (act === 'jump' || act === 'attack') && phaseRef.current === 'ready') { start(); return; }
      if (down && act === 'jump' && phaseRef.current === 'result') { if (result?.won && nextOpen) onNext(); else start(); return; }
      held.current[act] = down;
      return;
    }
    if (!down) return;
    if (k === 'Enter' && phaseRef.current !== 'playing') { e.preventDefault(); if (phaseRef.current === 'ready') start(); else if (result?.won && nextOpen) onNext(); else start(); return; }
    if ((k === 'p' || k === 'P' || k === 'Escape') && phaseRef.current === 'playing') { e.preventDefault(); setPaused((p) => !p); return; }
    if (k === 'r' || k === 'R') { e.preventDefault(); start(); return; }
    if (/^[0-9]$/.test(k)) { const i = k === '0' ? 9 : Number(k) - 1; const id = (['lathi', 'gulel', 'lattu', 'valari', 'rassi', 'dhol', 'bansuri', 'dhaal', 'pichkari', 'chakri'] as WeaponId[])[i]; if (id) choose(id); return; }
    if (k === 'q' || k === 'Q') { nextWeapon(-1); return; }
    if (k === 'e' || k === 'E') { nextWeapon(1); }
  };
  useEffect(() => {
    const dn = (e: KeyboardEvent) => keyRef.current(e, true);
    const up = (e: KeyboardEvent) => keyRef.current(e, false);
    const blur = () => { held.current = { left: false, right: false, jump: false, attack: false, dash: false, special: false }; };
    window.addEventListener('keydown', dn); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', dn); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
  }, []);
  useEffect(() => {
    const onHide = () => { if (document.hidden && phaseRef.current === 'playing') setPaused(true); };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  // quick play from the Games list: start at once
  const [params] = useSearchParams();
  useEffect(() => { if (params.get('quick') === '1' && open) start(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  if (!open) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <Lock className="w-10 h-10 text-white/40" />
        <p className="text-white font-black text-xl">{t('locked', { n: fmt(levelNo) })}</p>
        <p className="text-white/50 text-sm">{t('playBefore')}</p>
        <button onClick={onMap} className="px-5 py-3 rounded-2xl bg-white/10 text-white font-bold">{t('levels')}</button>
      </div>
    );
  }

  /** A touch button that holds `act` while pressed. */
  const hold = (act: keyof Held) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); if (phaseRef.current === 'ready') { start(); } held.current[act] = true; },
    onPointerUp: () => { held.current[act] = false; },
    onPointerCancel: () => { held.current[act] = false; },
    onLostPointerCapture: () => { held.current[act] = false; },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    style: { touchAction: 'none' as const },
  });
  const btn = 'rounded-2xl font-black select-none active:scale-95 transition';

  return (
    <>
      {wheel && (
        <div role="dialog" aria-modal="true" aria-label={t('weapons')} className="fixed inset-0 z-[400] bg-black/60 flex items-center justify-center" onClick={() => setWheel(false)}>
          <div className="grid grid-cols-5 gap-2 p-4 rounded-3xl bg-[#0F0F17] border border-white/10" onClick={(e) => e.stopPropagation()}>
            {weapons.map((id) => (
              <button key={id} onClick={() => choose(id)} aria-label={weaponTitle(id, tiers[id], level.kingdom)}
                className={`w-16 h-16 rounded-2xl flex flex-col items-center justify-center text-[10px] font-black ${inHand === id ? 'bg-emerald-400 text-black' : 'bg-white/10 text-white'}`}>
                <span className="text-xl">{WEAPONS[id].emoji}</span>{WEAPONS[id].name}{tiers[id] ? ` ★${tiers[id]}` : ''}
              </button>
            ))}
          </div>
        </div>
      )}
      {boardOpen && <DailyBoard board={board} speed={speed} onClose={() => setBoardOpen(false)} />}
      {friendsOpen && friends !== 'off' && <FriendsBoard rows={Array.isArray(friends) ? friends : null} kingdom={level.kingdom} onClose={() => setFriendsOpen(false)} />}
      {result && (
        <ShareVanara open={shareOpen} onClose={() => setShareOpen(false)} onOpenVibes={() => navigate('/vibes?create=1')}
          level={level} levelNo={levelNo} kingdomName={th.name} inputs={inputsRef.current} loadout={startLoadout.current ?? loadout()}
          stars={speed ? 0 : result.stars} line={speed && result.time !== undefined ? `⏱️ ${fmtTime(result.time)}` : `${t(`fruit_${fruit.id}`)} ${result.kaudi}/${result.total}`} score={fmt(result.score)}
          shareText={speed && result.time !== undefined ? t('shareSpeed', { s: fmtTime(result.time) }) : daily ? t('shareDaily') : t('shareLevel', { n: fmt(levelNo) })} />
      )}
      {scene && <StoryScene scene={scene} onDone={() => endScene(scene)} />}
      <GamePauseSheet open={paused} onResume={() => { setPaused(false); soundRef.current?.start(); }} onRestart={() => { setPaused(false); start(); }} onQuit={() => { setPaused(false); onMap(); }} quitLabel={t('backToLevels')} />
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
        <button onClick={onMap} aria-label="Back to levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <div className="text-center">
          <p className="text-white font-black text-lg">{speed ? '⏱️ Hafte ki Daud' : daily ? '📅 Aaj ka Van' : `${t('level')} ${fmt(levelNo)}`}</p>
          <p className="text-emerald-300 text-xs font-bold">{speed ? t('speedRun') : daily ? t('todaysLevel') : `${level.name} · ${th.name}`}</p>
        </div>
        <button onClick={pause} aria-label="Pause" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Pause className="w-4 h-4 text-white" /></button>
      </div>
      <div className="flex items-center justify-center gap-3 px-4 pb-2 text-xs font-bold">
        <span className="flex items-center gap-0.5" aria-label={`${hud.hearts} ♥`}>{Array.from({ length: HEARTS }, (_, i) => <Heart key={i} className={`w-4 h-4 ${i < hud.hearts ? 'fill-red-500 text-red-500' : 'text-white/20'}`} />)}</span>
        <span className="px-2.5 py-1 rounded-full bg-white/5 text-amber-100" aria-label={`${t(`fruit_${fruit.id}`)} ${hud.kaudi}/${level.kaudi.length}`}><FruitIcon kingdom={level.kingdom} /> {hud.kaudi}/{level.kaudi.length}</span>
        {hud.friends && <span className="px-2 py-1 rounded-full bg-white/5" aria-label={`Friends: ${hud.friends.split(',').map((f) => FRIENDS[f]?.name).join(', ')}`}>{hud.friends.split(',').map((f) => FRIENDS[f]?.emoji).join('')}</span>}
        {weapons.length > 1 && <span className="px-2.5 py-1 rounded-full bg-white/5 text-white/80">{WEAPONS[inHand].emoji} {WEAPONS[inHand].name}{tiers[inHand] ? ` ★${tiers[inHand]}` : ''}</span>}
        <div className="flex-1 max-w-[140px] h-2 rounded-full bg-white/10 overflow-hidden" aria-hidden="true"><div className="h-full bg-emerald-400" style={{ width: `${hud.progress * 100}%` }} /></div>
      </div>

      <div className="relative mx-3 rounded-3xl overflow-hidden border border-white/10 select-none" style={{ touchAction: 'none' }} onContextMenu={(e) => e.preventDefault()}>
        <canvas ref={canvasRef} className="block w-full" style={{ height: 'min(58dvh, 66vw)' }} />
        {loading && <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-white text-sm font-bold">{t('gettingReady')}</div>}
        {hud.boss >= 0 && level.boss && phase === 'playing' && (
          <div className="absolute top-2 inset-x-0 mx-auto w-[70%] max-w-xs" aria-label={`${level.boss.name}: ${hud.boss} of ${level.boss.hp}`}>
            <p className="text-center text-white text-[11px] font-black drop-shadow">{hud.boss > 0 ? t('bossHint', { b: level.boss.name }) : t('bossCalm', { b: level.boss.name })}</p>
            <div className="h-2 rounded-full bg-black/50 overflow-hidden"><div className="h-full bg-red-500 transition-all" style={{ width: `${(hud.boss / level.boss.hp) * 100}%` }} /></div>
          </div>
        )}
        {debug && dbg && <p className="absolute top-1 left-1 px-2 py-0.5 rounded bg-black/70 text-lime-300 text-[10px] font-mono pointer-events-none">{dbg}</p>}
        {holdHint && phase === 'playing' && !friendNote && <p role="status" className="absolute bottom-3 inset-x-0 mx-auto w-fit max-w-[90%] px-3 py-1.5 rounded-full bg-amber-300 text-black text-xs font-black text-center">{t('holdJump')}</p>}
        {friendNote && phase === 'playing' && <p role="status" className="absolute top-3 inset-x-0 mx-auto w-fit max-w-[90%] px-3 py-1.5 rounded-full bg-black/70 text-white text-xs font-bold text-center">{friendNote}</p>}
        {phase === 'ready' && !loading && (
          <button onClick={start} className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 text-center p-4">
            <span className="text-white text-2xl font-black">{level.name}</span>
            <span className="text-white/80 text-sm mt-1 max-w-xs">{t('readyHelp')}</span>
            {weapons.length > 1 && (
              <span className="mt-3 flex flex-wrap justify-center gap-1.5 max-w-sm" role="radiogroup" aria-label={t('pickWeapon')}>
                {weapons.map((id) => (
                  <span key={id} role="radio" aria-checked={picked === id} tabIndex={0} aria-label={weaponTitle(id, tiers[id], level.kingdom)}
                    onClick={(e) => { e.stopPropagation(); choose(id); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); choose(id); } }}
                    className={`px-2 py-1 rounded-xl text-xs font-black cursor-pointer ${picked === id ? 'bg-emerald-400 text-black' : 'bg-white/10 text-white'}`}>
                    {WEAPONS[id].emoji} {WEAPONS[id].name}{tiers[id] ? ` ★${tiers[id]}` : ''}
                  </span>
                ))}
              </span>
            )}
            {weapons.length > 1 && <span className="text-white/60 text-[11px] mt-1 max-w-xs">{t(`w_${picked}`)}</span>}
            {!speed && (
              <span className="mt-3 rounded-2xl bg-black/40 px-3 py-2 text-left text-[11px] font-bold text-white/85" aria-label={t('goals')}>
                <span className="block text-amber-300">★ {t('goals')}</span>
                <span className="block">1. {t('goalBell')}</span>
                <span className="block">2. {t('goalHearts')}</span>
                <span className="block">3. {t('goalFruit', { n: Math.ceil(level.kaudi.length * 0.7), t: level.kaudi.length, f: t(`fruit_${fruit.id}`) })} <FruitIcon kingdom={level.kingdom} size={12} /></span>
              </span>
            )}
            {toBeat && <span className="mt-2 text-sky-200 text-xs font-black">👥 {t('toBeat', { s: fmt(toBeat.score), w: toBeat.displayName || toBeat.username || 'Player' })}</span>}
            <span className="mt-4 px-5 py-2.5 rounded-2xl bg-emerald-400 text-black font-black">{t('tapToStart')}</span>
          </button>
        )}
        {phase === 'result' && result && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-xs rounded-3xl bg-[#0F0F17] border border-white/10 p-5 text-center">
              <p className="text-white text-xl font-black">{result.won ? t('bellRung') : t('outOfHearts')}</p>
              {result.canContinue && <button onClick={carryOn} className="w-full mt-3 py-3 rounded-2xl bg-emerald-400 text-black font-black">{t('carryOn')}</button>}
              {result.canContinue && <p className="text-white/50 text-[11px] mt-1">{t('twoStarsMax')}</p>}
              {result.newWeapon && <p className="mt-2 rounded-2xl bg-emerald-400/15 border border-emerald-300/40 p-2 text-emerald-200 text-sm font-black">{WEAPONS[result.newWeapon].emoji} {t('newWeapon', { w: WEAPONS[result.newWeapon].name })}<span className="block text-[11px] font-bold text-white/70">{t(`w_${result.newWeapon}`)} {t('pickNext')}</span></p>}
              {result.bracelet && <p className="mt-2 rounded-2xl bg-sky-400/15 border border-sky-300/40 p-2 text-sky-200 text-sm font-black">{BRACELETS.find((b) => b.id === result.bracelet)!.emoji} {BRACELETS.find((b) => b.id === result.bracelet)!.name}!<span className="block text-[11px] font-bold text-white/70">{t(`br_${result.bracelet}`)} {t('usePower')}</span></p>}
              {result.upgrade && <p className="mt-2 rounded-2xl bg-amber-400/15 border border-amber-300/40 p-2 text-amber-200 text-sm font-black">{t('upgrade', { w: weaponTitle(result.upgrade, (tiers[result.upgrade] ?? 0) + 1, level.kingdom) })}<span className="block text-[11px] font-bold text-white/70">{t('upgradeLine')}</span></p>}
              {result.won && <p className="text-3xl mt-1" aria-label={`${result.stars} stars`}>{'★'.repeat(result.stars)}<span className="text-white/20">{'★'.repeat(3 - result.stars)}</span></p>}
              {result.won && !speed && result.goals && (
                <div className="mt-1 text-left inline-block text-[11px] font-bold">
                  {([['bell', 'goalBell'], ['hearts', 'goalHearts'], ['fruit', 'goalFruit']] as const).map(([k, key]) => (
                    <p key={k} className={result.goals![k] ? 'text-emerald-300' : 'text-white/45'}>{result.goals![k] ? '✓' : '✗'} {t(key, { n: result.goals!.fruitNeed, t: result.total, f: t(`fruit_${fruit.id}`) })}</p>
                  ))}
                </div>
              )}
              {result.time !== undefined && result.won && <p className="text-sky-300 text-lg font-black mt-1">{t('yourTime', { s: fmtTime(result.time) })}</p>}
              {result.time !== undefined && result.won && !result.timeCounts && <p className="text-white/50 text-[11px]">{t('noTime')}</p>}
              <p className="text-white/70 text-sm mt-2"><FruitIcon kingdom={level.kingdom} /> {result.kaudi}/{result.total} · 💚 {result.calmed} {t('calmed')} · {fmt(result.score)} {t('points')}</p>
              {result.kept && (
                <p className="mt-2 rounded-2xl bg-amber-400/10 border border-amber-300/30 p-2 text-amber-100 text-xs font-black">
                  <FruitIcon kingdom={level.kingdom} size={12} /> {t('fruitKept', { n: result.kept.fruit })}
                  <span className="block">🔥 {result.kept.basket ? t('basket', { n: result.kept.streak, b: result.kept.basket }) : t('streak', { n: result.kept.streak })}</span>
                </p>
              )}
              <p className="text-amber-300 text-xs font-bold mt-1 min-h-4">
                {score.saveState === 'saving' ? t('saving') : score.coinsAwarded ? `+${fmt(score.coinsAwarded)} ${t('coins')}` : score.saveState === 'failed' ? (score.saveMessage ?? t('notSaved')) : ''}
              </p>
              <div className="flex gap-2 mt-4">
                <button onClick={start} className="flex-1 py-3 rounded-2xl bg-white/10 text-white font-bold flex items-center justify-center gap-1"><RefreshCw className="w-4 h-4" /> {result.won ? t('replay') : t('startOver')}</button>
                {result.won && nextOpen && <button onClick={onNext} className="flex-1 py-3 rounded-2xl bg-emerald-400 text-black font-black">{t('next')}</button>}
              </div>
              {result.won && <button onClick={() => setShareOpen(true)} className="w-full mt-2 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">📤 {t('share')}</button>}
              {!daily && friends !== 'off' && <button onClick={() => { setFriendsOpen(true); setFriendsAsk((n) => n + 1); }} className="w-full mt-2 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">👥 {t('friendsBoard')}</button>}
              {daily && <button onClick={showBoard} className="w-full mt-2 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">{t(speed ? 'weeklyBoard' : 'todaysBoard')}</button>}
              <button onClick={onMap} className="w-full mt-2 py-2.5 rounded-2xl text-white/70 text-sm font-bold">{t('levels')}</button>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-end justify-between px-4 pt-3 gap-3">
        <div className="flex gap-2">
          <button aria-label={t('left')} className={`${btn} w-16 h-16 bg-white/10 text-white text-xl active:bg-white/25`} {...hold('left')}>◀</button>
          <button aria-label={t('right')} className={`${btn} w-16 h-16 bg-white/10 text-white text-xl active:bg-white/25`} {...hold('right')}>▶</button>
        </div>
        <div className="flex gap-2 items-end">
          <div className="flex flex-col gap-2">
            {bracelets.length > 0 && (
              <button aria-label={hud.power >= 1 ? 'Bracelet power, ready' : 'Bracelet power, charging'} className={`${btn} relative overflow-hidden w-14 h-10 bg-white/10 text-white text-[11px]`} {...hold('power')}>
                <span className="absolute inset-x-0 bottom-0 bg-sky-400/70" style={{ height: `${Math.round(hud.power * 100)}%` }} aria-hidden="true" />
                <span className="relative">{BRACELETS.find((b) => b.id === bracelets[bracelets.length - 1])!.emoji} {t('power')}</span>
              </button>
            )}
            <button aria-label="Dash" className={`${btn} w-14 h-12 bg-sky-400 text-black text-[11px] active:bg-sky-300`} {...hold('dash')}>💨 {t('dash')}</button>
            <button aria-label={hud.spin >= 1 ? 'Spin, ready' : 'Spin, charging'} className={`${btn} relative overflow-hidden w-14 h-12 bg-white/10 text-white text-[11px]`} {...hold('special')}>
              <span className="absolute inset-x-0 bottom-0 bg-amber-400/70" style={{ height: `${Math.round(hud.spin * 100)}%` }} aria-hidden="true" />
              <span className="relative">🌀 {t('spin')}</span>
            </button>
          </div>
          <div className="flex flex-col gap-2 items-center">
            {weapons.length > 1 && (
              <button aria-label={`Weapon: ${WEAPONS[inHand].name}. Tap for the next one, hold for all.`} className={`${btn} w-14 h-10 bg-white/10 text-white text-[11px]`} style={{ touchAction: 'none' }}
                onPointerDown={(e) => { e.preventDefault(); const t0 = Date.now(); const el = e.currentTarget; const timer = window.setTimeout(() => setWheel(true), 400);
                  const up = () => { window.clearTimeout(timer); el.removeEventListener('pointerup', up); if (Date.now() - t0 < 400) nextWeapon(1); };
                  el.addEventListener('pointerup', up); }}
                onContextMenu={(e) => e.preventDefault()}>🔁 {WEAPONS[inHand].emoji}</button>
            )}
            <button aria-label={`Attack with ${WEAPONS[inHand].name}`} className={`${btn} w-16 h-16 bg-orange-500 text-black text-sm active:bg-orange-400`} {...hold('attack')}>{WEAPONS[inHand].emoji}<span className="block text-[10px]">{WEAPONS[inHand].name}</span></button>
          </div>
          <button aria-label={t('jump')} className={`${btn} w-20 h-20 bg-emerald-400 text-black text-sm active:bg-emerald-300`} {...hold('jump')}>⬆<span className="block text-[11px]">{t('jump')}</span></button>
        </div>
      </div>
      <p className="text-white/45 text-[11px] text-center px-4 pt-2">{t('keys')}</p>
    </>
  );
}

export default function VanaraVeerScreen() {
  const [params] = useSearchParams();
  const nav = useGameNav();
  const navigate = useNavigate();
  const [all, setAll] = useState<KingdomProgress>(cachedAll);
  const playing = params.get('daily') === '1' ? 0 : params.get('speed') === '1' ? -1 : Number(params.get('level')) || -2;
  const reload = useCallback(() => { loadAll().then(setAll); }, []);
  useEffect(() => { reload(); }, [reload]);
  const play = (lvl: number) => nav.openLevel({ level: String(lvl) });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [story, setStory] = useState<Scene | null>(null);
  const { t } = useVanaraT();

  return (
    <div className="h-[100dvh] bg-[#07110b] flex flex-col overflow-hidden">
      <VanaraSettings open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      {story && <StoryScene scene={story} onDone={() => setStory(null)} />}
      {playing >= -1 ? (
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col pb-[calc(var(--bottom-nav-h)+2rem)]">
          <Game key={playing} levelNo={playing} all={all} onSaved={reload} onMap={() => nav.toMap()} onNext={() => play(playing + 1)} />
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
            <button onClick={nav.exit} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <p className="text-white font-black text-lg">Vanara Veer 🐒</p>
            <div className="flex gap-2">
              <button onClick={() => setStory(sceneBefore(1))} aria-label={t('watchStory')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-lg">📜</button>
              <button onClick={() => setSettingsOpen(true)} aria-label={t('settings')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-lg">⚙️</button>
              <button onClick={() => navigate('/games/leaderboard')} aria-label="Leaderboard" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Trophy className="w-4 h-4 text-white" /></button>
            </div>
          </div>
          <KingdomMap all={all} onPlay={play} onDaily={() => nav.openLevel({ daily: '1' })} onSpeed={() => nav.openLevel({ speed: '1' })} />
        </>
      )}
    </div>
  );
}

