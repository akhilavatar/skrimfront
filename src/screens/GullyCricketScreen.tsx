/**
 * Gully Cricket Super Over — six balls, one target, gully rules. You bat in a
 * narrow lane between houses: tap to swing, or hold and let go for a lofted
 * shot. Early sends the ball left (leg side), late sends it right (off
 * side); perfect timing goes straight down the lane. Into the end wall is 4,
 * onto the end house roof is 6, a broken window or a ball into a house is
 * out, and two wickets end the over.
 *
 * Two views: the over map, and one over. All rules are in
 * lib/gully/sim.ts (the same code the over checker uses). The picture is 3D
 * with Three.js (lib/gully/render3d.ts, downloaded only when used), or a
 * plain 2D drawing where WebGL doesn't work.
 *
 * Keys: hold Space and let go to swing (a longer hold lofts it); a click or
 * a tap works the same way.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, HelpCircle, Lock, Settings, Star, Volume2, VolumeX } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useGameNav } from '../lib/gameNav';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import { addBall, afterHit, arrivalOf, BALLS, bounceShare, flightOf, hitTime, incoming, LOFT_HOLD, newOver, resolve, RUNUP, scoreFor, spareBalls, spinny, starsFor, wicketsOf, type Outcome, type OverDef, type OverState, type Shot } from '../lib/gully/sim';
import { getOver, GULLY_SIZE, oversAvailable } from '../lib/gully/levels';
import { anyBowler, dailyKey, dailyOver, leagueOver, netsOver, weekKey, weeklyOver } from '../lib/gully/maker';
import { GULLIES, gullyTheme } from '../lib/gully/theme';
import { cachedAll, gullyOpen, highestDone, levelOpen, loadAll, nextInGully, saveLevel, starsAt, UNLOCK_AFTER, type GullyProgress } from '../lib/gully/progress';
import { GullySound, loadSound, saveSound } from '../lib/gully/sound';
import { T as GT, useGullyT } from '../lib/gully/i18n';
import type { Renderer, View } from '../lib/gully/view';
import { afterBall, preLines, resetCommentary, tellLine, type Line } from '../lib/gully/commentary';

import { create2D } from '../lib/gully/render2d';
import { loadKit, unlockForOver, usableKit, type Kit, type Unlock } from '../lib/gully/gear';
import { GearSheet } from '../components/gully/GearSheet';
import { SettingsSheet } from '../components/gully/SettingsSheet';
import { buzz, loadLefty, loadLight, loadQuality, loadRing } from '../lib/gully/settings';
import { HowToSheet } from '../components/gully/HowToSheet';
import { ShareGully } from '../components/gully/ShareGully';
import WagonWheel from '../components/gully/WagonWheel';
import { RankStreak, TasksCard } from '../components/gully/HabitCards';
import { BoardsCard } from '../components/gully/BoardsCard';
import { LaneWalk } from '../components/gully/LaneWalk';
import { leagueOpen, noteTasks, playedToday, type TaskDef } from '../lib/gully/habit';
import { bestShotIndex } from '../lib/gully/cam';
import { addEntry, beatLink, groupLink, groupOver, loadGroup, loadMyName, readBeat, readGroup, saveGroup, saveMyName, type Group, type OverRef } from '../lib/gully/share';
import { seasonNow } from '../lib/gully/season';
import { useHideBottomTabs } from '../store/bottomTabsStore';
import { can3D, reducedMotion } from '../lib/threeD';

const fmt = (n: number) => n.toLocaleString('en-IN');
const HELP_KEY = 'gully_help_seen';
const SEEN_KEY = 'gully_seen_v1';
type Special = 'daily' | 'weekly' | 'group' | 'nets' | 'league';
const specialKey = (w: Special) => (w === 'daily' ? `gully_daily_${dailyKey()}` : w === 'weekly' ? `gully_weekly_${weekKey()}` : w === 'league' ? `gully_league_${weekKey()}` : 'gully_group_last');
const specialStars = (w: Special) => { try { return Number(localStorage.getItem(specialKey(w)) || 0); } catch { return 0; } };
/** New things in this over (lane objects, a special rule) the player hasn't been told about yet. */
function newThings(o: OverDef): string[] {
  let seen: string[] = [];
  try { seen = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); } catch { /* ignore */ }
  const here = [...new Set([...(o.id >= 1 && o.id <= 3 ? [`tip${o.id}`] : []), ...(o.gully > 1 ? [`gully${o.gully}`] : []), ...(o.objects ?? []).map((x) => x.kind), ...(o.rule ? [o.rule] : []), ...(o.moment ? [o.moment] : [])])];
  return here.filter((k) => !seen.includes(k));
}
function markSeen(keys: string[]) {
  try { const seen: string[] = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...seen, ...keys])])); } catch { /* ignore */ }
}
/** A short wait before each ball, and after the ball stops, before the next one. */
const PRE_BALL = 0.7;
const AFTER_BALL = 1.0;
const SWING_TIME = 0.18;
/** Sixes fly in slow motion, at this share of normal speed. */
const SLOW_MO = 0.45;

function quality(): 'low' | 'medium' | 'high' {
  const q = loadQuality();
  if (q !== 'auto') return q;
  const cores = navigator.hardwareConcurrency || 4, mem = (navigator as any).deviceMemory || 4;
  if (cores <= 4 || mem <= 3) return 'low';
  if (cores <= 6) return 'medium';
  return 'high';
}
const now = () => performance.now() / 1000;
/** The time of a pointer or key event on the same clock as performance.now (falls back to now). */
const eventTime = (e: { timeStamp?: number }) => {
  const ts = e.timeStamp ?? 0, n = performance.now();
  return ts > 0 && ts <= n + 5 && n - ts < 1000 ? ts / 1000 : n / 1000;
};
/** Gullies that have overs so far (players never see a total). */
const gulliesWithOvers = () => Math.min(GULLIES.length, Math.ceil(oversAvailable() / GULLY_SIZE));

/** What a ball shows in the row of six: •, 1, 2, 4, 6 or W. */
const dot = (o: Outcome) => (o.out ? 'W' : o.runs === 0 ? '•' : String(o.runs));

// ---------------------------------------------------------------- the map

function OverMap({ all, onPlay, onSpecial }: { all: GullyProgress; onPlay: (n: number) => void; onSpecial: (w: Special) => void }) {
  const { t } = useGullyT();
  const [kit, setKit] = useState<Kit>(loadKit);
  const [kitOpen, setKitOpen] = useState(false);
  const myKit = usableKit(kit, highestDone(all));
  const count = gulliesWithOvers();
  const [gully, setGully] = useState(1);
  const base = (gully - 1) * GULLY_SIZE;
  const next = Math.min(nextInGully(all, gully), oversAvailable());
  const last = Math.min(base + GULLY_SIZE, oversAvailable());
  const [page, setPage] = useState(() => Math.max(0, Math.floor((next - base - 1) / 100)));
  // round 6: the lane walk is the map; the grid of every over sits behind "All overs"
  const [grid, setGrid] = useState(false);
  const walkFrom = Math.max(base + 1, Math.min(next - 3, last - 9));
  const walk = Array.from({ length: Math.min(10, last - walkFrom + 1) }, (_, i) => walkFrom + i).map((n) => ({ n, open: levelOpen(all, n), stars: starsAt(all, n) }));
  const from = base + page * 100 + 1, to = Math.min(last, from + 99);
  const th = gullyTheme(gully);
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--bottom-nav-h)+3rem)] w-full">
      <div className="max-w-xl mx-auto w-full">
        <div className="flex gap-2 overflow-x-auto pb-2 mb-3 -mx-1 px-1">
          {GULLIES.slice(0, count).map((g) => {
            const isOpen = gullyOpen(all, g.gully);
            return (
              <button key={g.gully} disabled={!isOpen} onClick={() => { setGully(g.gully); setPage(0); }} aria-label={`${t(`gully_${g.gully}`)}${isOpen ? '' : ', locked'}`}
                className={`shrink-0 min-w-[150px] rounded-2xl p-3 text-left border ${g.gully === gully ? 'border-white' : 'border-white/10'} ${isOpen ? '' : 'opacity-40'}`}
                style={{ background: `linear-gradient(135deg, ${g.roof}, ${g.houses[0]})` }}>
                <p className="text-2xl leading-none">{isOpen ? g.emoji : '🔒'}</p>
                <p className="text-white font-black text-sm mt-1 drop-shadow">{t(`gully_${g.gully}`)}</p>
                <p className="text-white/80 text-[11px] font-bold drop-shadow">{isOpen ? `★ ${fmt(all[g.gully - 1]?.totalStars ?? 0)}` : t('gullyLocked', { n: fmt((g.gully - 2) * GULLY_SIZE + UNLOCK_AFTER) })}</p>
              </button>
            );
          })}
        </div>
        <button onClick={() => onPlay(next)} className="w-full rounded-2xl p-4 mb-4 flex items-center gap-3 text-left" style={{ background: `linear-gradient(135deg, ${th.roof}, #1f2937)` }}>
          <span className="text-3xl" aria-hidden="true">🏏</span>
          <span className="flex-1"><span className="block text-white font-black">{t('over', { n: fmt(next) })}</span><span className="block text-white/80 text-xs">{t(`gully_${gully}`)}</span></span>
          <span className="px-4 py-2 rounded-xl bg-white text-black text-sm font-black">{t('play')}</span>
        </button>
        <RankStreak highest={highestDone(all)} />
        <LaneWalk steps={walk} next={next} colour={th.roof} onPlay={onPlay} />
        <button onClick={() => setGrid((g) => !g)} aria-expanded={grid} className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 mb-3 text-white text-sm font-bold">🗺️ {t(grid ? 'hideAllOvers' : 'allOvers')}</button>
        {grid && (
          <div className="mb-4">
            <div className="grid grid-cols-5 gap-2">
              {Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i).map((n) => {
                const open = levelOpen(all, n);
                const stars = starsAt(all, n);
                const special = n % 1000 === 0 ? '🏆' : n % 100 === 0 ? '👑' : n % 10 === 0 ? '⚡' : null;
                return (
                  <button key={n} disabled={!open} onClick={() => onPlay(n)} aria-label={`${t('over', { n })}${open ? '' : ', locked'}`}
                    className={`aspect-square rounded-xl flex flex-col items-center justify-center border ${n === next ? 'border-amber-300 bg-amber-300/15' : 'border-white/10 bg-white/5'} ${open ? '' : 'opacity-40'}`}>
                    {open ? <span className="text-white font-black text-sm">{special ?? fmt(n)}</span> : <Lock className="w-4 h-4 text-white/50" />}
                    <span className="text-[10px] text-amber-300 leading-none mt-0.5">{stars ? '★'.repeat(stars) : ' '}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex justify-between mt-3">
              <button disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="px-3 py-2 rounded-xl bg-white/5 text-white/80 text-xs font-bold disabled:opacity-30">‹</button>
              <button disabled={to >= last} onClick={() => setPage((p) => p + 1)} className="px-3 py-2 rounded-xl bg-white/5 text-white/80 text-xs font-bold disabled:opacity-30">›</button>
            </div>
          </div>
        )}
        <TasksCard />
        <button onClick={() => setKitOpen(true)} className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 mb-3 flex items-center gap-3 text-left">
          <span className="text-2xl" aria-hidden="true">{myKit.bat.emoji}</span>
          <span className="flex-1"><span className="block text-white font-black text-sm">{t('kit')}</span><span className="block text-white/55 text-[11px]">{t(`bat_${myKit.bat.id}`)} · {myKit.buddy.name}{myKit.sticker ? ` · ${myKit.sticker.emoji}` : ''}</span></span>
          <span className="text-white/40 text-xs">›</span>
        </button>
        <button onClick={() => onSpecial('nets')} className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 mb-3 flex items-center gap-3 text-left">
          <span className="text-2xl" aria-hidden="true">🥅</span>
          <span className="flex-1"><span className="block text-white font-black text-sm">{t('nets')}</span><span className="block text-white/55 text-[11px]">{t('netsLine')}</span></span>
          <span className="text-white/40 text-xs">›</span>
        </button>
        {kitOpen && <GearSheet kit={kit} highest={highestDone(all)} onChange={setKit} onClose={() => setKitOpen(false)} />}
        <div className="grid grid-cols-2 gap-2 mb-4">
          {(['daily', 'weekly'] as Special[]).map((w) => {
            const done = specialStars(w);
            return (
              <button key={w} onClick={() => onSpecial(w)} className="rounded-2xl bg-white/5 border border-white/10 p-3 text-left">
                <span className="block text-xl" aria-hidden="true">{w === 'daily' ? '📅' : '🏆'}</span>
                <span className="block text-white font-black text-sm">{t(w)}</span>
                <span className="block text-white/55 text-[11px]">{done ? `${'★'.repeat(done)} · ${t('doneToday')}` : t(`${w}Line`)}</span>
              </button>
            );
          })}
        </div>
        <BoardsCard onLeague={() => onSpecial('league')} />
        {to >= oversAvailable() && <p className="text-center text-white/40 text-xs mt-4">{t('moreSoon')}</p>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- one over

type Phase = 'ready' | 'playing' | 'result';
interface Ball { index: number; start: number; outcome: Outcome | null; outcomeAt: number; swingAt: number | null; bounced: boolean; steps: number }

function OverView({ levelNo, special, beat = null, all, onSaved, onMap, onNext }: { levelNo: number; special?: Special; beat?: number | null; all: GullyProgress; onSaved: () => void; onMap: () => void; onNext: () => void }) {
  const { t } = useGullyT();
  const navigate = useNavigate();
  const isGroup = special === 'group';
  const isNets = special === 'nets';
  // the SkrimChat tab bar would sit on top of the lane, and every swing is a tap
  useHideBottomTabs(true);
  // daily and weekly overs come from the gullies you have opened
  const tier = GULLIES.filter((g) => gullyOpen(all, g.gully)).length;
  const [group, setGroup] = useState<Group | null>(() => (isGroup ? loadGroup() : null));
  const [myName, setMyName] = useState(loadMyName);
  const [added, setAdded] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareLink, setShareLink] = useState<{ link: string; text: string } | null>(null);
  const [over] = useState<OverDef | null>(() => {
    try {
      if (isGroup) { const g = loadGroup(); return g ? groupOver(g.ref) : null; }
      if (isNets) return netsOver(Math.floor(Math.random() * 1000));
      if (special === 'league') return leagueOver(weekKey());
      return special === 'daily' ? dailyOver(dailyKey(), tier) : special === 'weekly' ? weeklyOver(weekKey(), tier) : getOver(levelNo);
    } catch { return null; }
  });
  // the league plays only on Saturday and Sunday
  const open = !!over && (special === 'league' ? leagueOpen() : !!special || levelOpen(all, levelNo));
  const [intro, setIntro] = useState<string[]>(() => (over ? newThings(over) : []));
  // your bat (and how it feels), cap and team-mate, fixed for this over
  const [kit] = useState(() => usableKit(loadKit(), highestDone(all)));
  const [unlocked, setUnlocked] = useState<Unlock | null>(null);
  // round 6: a streak gift and the daily tasks this over finished
  const [gift, setGift] = useState<Unlock | null>(null);
  const [tasksDone, setTasksDone] = useState<TaskDef[]>([]);
  const phaseRef = useRef<Phase>('ready');
  const [phase, setPhaseState] = useState<Phase>('ready');
  const setPhase = (p: Phase) => { phaseRef.current = p; setPhaseState(p); };
  const stateRef = useRef<OverState>(newOver());
  const [state, setState] = useState<OverState>(newOver());
  const ball = useRef<Ball | null>(null);
  const pressAt = useRef<number | null>(null);
  // the extras (all optional): a drag to aim, two taps in the run-up to step out, holding still to defend
  const downX = useRef(0);
  const aimRef = useRef(0);
  const stepRef = useRef(false);
  const lastTap = useRef(0);
  const aimArrowRef = useRef<HTMLDivElement>(null);
  const [stepping, setStepping] = useState(false);
  const showAim = (a: number) => {
    aimRef.current = a;
    const el = aimArrowRef.current;
    if (el) { el.style.opacity = Math.abs(a) > 0.15 ? '1' : '0'; el.style.transform = `translateX(-50%) rotate(${a * 35}deg)`; }
  };
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ text: string; sub?: string; tone: 'good' | 'bad' | 'plain'; key: number; err: number | null } | null>(null);
  const [com, setCom] = useState<Line[]>([]);
  const [lofting, setLofting] = useState(false);
  const [slowMo, setSlowMo] = useState(false);
  // the replay of your best shot after the over: which ball, and when it starts
  const replayRef = useRef<{ i: number; at: number } | null>(null);
  const [replaying, setReplaying] = useState(false);
  const playReplay = (delay: number) => {
    const i = bestShotIndex(stateRef.current.results);
    if (i < 0) return;
    replayRef.current = { i, at: now() + delay }; setReplaying(true);
  };
  const stopReplay = () => { replayRef.current = null; setReplaying(false); };
  const flags = useRef({ lofting: false, slowMo: false });
  const [help, setHelp] = useState(() => { try { return !localStorage.getItem(HELP_KEY); } catch { return true; } });
  const [howOpen, setHowOpen] = useState(false);
  const [lefty] = useState(loadLefty);
  const [ringOn] = useState(loadRing);
  const ringRef = useRef<HTMLDivElement>(null);
  const meterRef = useRef<HTMLDivElement>(null);
  /** The nets: what you did this session (nothing is saved). */
  const nets = useRef({ balls: 0, perfect: 0, fours: 0, sixes: 0, outs: 0 });
  const [netsView, setNetsView] = useState(nets.current);
  const [soundOn, setSoundOn] = useState(loadSound);
  const soundRef = useRef<GullySound | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const [light] = useState(loadLight);
  const scorePlay = useGameScoreSession(special === 'daily' ? 'gully_daily' : special === 'weekly' ? 'gully_weekly' : special === 'league' ? 'gully_league' : 'gully_play');
  const [result, setResult] = useState<{ stars: number; score: number } | null>(null);
  const nextOpen = !special && levelNo < oversAvailable();
  const sound = () => { if (!soundRef.current) soundRef.current = new GullySound(soundOn); return soundRef.current; };

  const finish = useCallback(() => {
    if (!over || phaseRef.current !== 'playing') return;
    const s = stateRef.current;
    const stars = starsFor(s), score = scoreFor(s);
    setResult({ stars, score });
    setPhase('result');
    // the daily streak (any over counts, not the nets) and today's tasks
    if (!isNets) {
      const played = playedToday();
      setGift(played.gift);
      setTasksDone((d) => [...d, ...noteTasks({ over: { won: s.won, wickets: s.wickets, spare: spareBalls(s), daily: special === 'daily' } })]);
    }
    // a short replay of your best shot, from the side, before the card (not for people who turned motion down)
    if (!reducedMotion()) playReplay(0.9);
    sound().stopBed();
    sound().end(stars);
    if (isGroup) {
      // group challenges pay no coins and save nothing on the server: the board lives in the link
    } else if (special) {
      void scorePlay.submitFinalScore(s.won ? score : 0);
      try { if (stars > specialStars(special)) localStorage.setItem(specialKey(special), String(stars)); } catch { /* ignore */ }
    } else void scorePlay.submitFinalScore(score, { level: levelNo, won: s.won });
    if (s.won) {
      if (!light && !reducedMotion()) confetti({ particleCount: stars === 3 ? 140 : 80, spread: 75, origin: { y: 0.6 } });
      if (!special) {
        // something new opens every 10 overs, the first time you win it
        if (levelNo > highestDone(all)) setUnlocked(unlockForOver(levelNo));
        void saveLevel(levelNo, stars as 1 | 2 | 3, score).then(onSaved);
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over, levelNo, special, onSaved, scorePlay, all]);

  const startBall = (index: number) => {
    ball.current = { index, start: now() + PRE_BALL, outcome: null, outcomeAt: 0, swingAt: null, bounced: false, steps: 0 };
    pressAt.current = null;
    stepRef.current = false; setStepping(false); showAim(0);
    if (over) { if (index === 0) resetCommentary(); else sound().laneMoment(over.gully, over.id + index * 3); const tell = tellLine(over, over.deliveries[index]); setCom([...preLines(over, stateRef.current), ...(tell ? [tell] : [])]); }
  };

  const start = useCallback(() => {
    if (!over) return;
    stateRef.current = newOver(); setState(stateRef.current);
    setResult(null); setToast(null); stopReplay(); setGift(null); setTasksDone([]);
    if (!isGroup && !isNets) scorePlay.beginSession();
    nets.current = { balls: 0, perfect: 0, fours: 0, sixes: 0, outs: 0 }; setNetsView(nets.current);
    setPhase('playing');
    // the lane's own sounds: the murmur, and rain or waves (round 10)
    if (over) sound().startBed(over.gully);
    startBall(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over, scorePlay]);

  /** One swing (or no swing) at the ball in play. */
  const settle = useCallback((at: number | null, loft: boolean, when: number, extra: Omit<Shot, 'at' | 'loft'> = {}) => {
    const b = ball.current;
    if (!over || !b || b.outcome) return;
    const d = over.deliveries[b.index];
    const o = resolve(over, d, { at, loft, ...extra }, kit.bat.feel);
    b.outcome = o;
    b.swingAt = at === null ? null : when;
    // a miss carries on to the stumps; a hit leaves the bat now
    b.outcomeAt = o.how === 'miss' || o.how === 'bowled' || o.how === 'stumped' || o.how === 'defended' ? Math.max(when, b.start + arrivalOf(d)) : when;
    stateRef.current = addBall(over, stateRef.current, o);
    setState(stateRef.current);
    const s = sound();
    if (at !== null && o.how !== 'miss' && o.how !== 'bowled' && o.how !== 'stumped') { s.bat(o.how === 'edge' ? Math.min(o.q, 0.2) : o.q, over.ball); buzz(o.how === 'edge' ? 6 : 14); }
    if (o.how === 'defended') window.setTimeout(() => s.bat(0.15, over.ball), Math.max(0, (b.outcomeAt - when) * 1000));
    const hitW = over.window + kit.bat.feel.window;
    const perfect = o.err !== null && o.how !== 'miss' && o.how !== 'bowled' && o.how !== 'stumped' && Math.abs(o.err) < hitW * 0.15;
    const finished = noteTasks({ ball: { runs: o.runs, six: o.how === 'six', four: o.runs === 4 && !o.noBall, perfect, aimed: Math.abs(extra.aim ?? 0) > 0.15, stepped: !!extra.step, nets: isNets } });
    if (finished.length) setTasksDone((d) => [...d, ...finished]);
    window.setTimeout(() => { if (o.how === 'six') buzz([18, 50, 30, 50, 60]); else if (o.out) buzz(90); else if (o.runs >= 4) buzz([16, 40, 30]); }, Math.min(900, hitTime(o) * 600));
    if (isNets) {
      const n = nets.current, W = over.window + kit.bat.feel.window;
      nets.current = { balls: n.balls + 1, perfect: n.perfect + (o.err !== null && o.how !== 'miss' && o.how !== 'bowled' && Math.abs(o.err) < W * 0.15 ? 1 : 0), fours: n.fours + (o.runs === 4 ? 1 : 0), sixes: n.sixes + (o.runs === 6 ? 1 : 0), outs: n.outs + (o.out ? 1 : 0) };
      setNetsView(nets.current);
    }
    window.setTimeout(() => {
      if (o.how === 'four' || o.how === 'wallFull' || o.how === 'side') s.wall();
      if (o.how === 'six') s.cheer(true);
      if (o.how === 'bowled' || o.how === 'stumped') s.stumps();
      if (o.how === 'window') s.glass();
      if (o.out) s.out(); else if (o.runs >= 4) s.cheer(o.runs === 6);
      // the dog gives chase along the ground, barking
      if (!o.out && (o.how === 'four' || o.how === 'side' || o.how === 'ground' || o.how === 'blocked' || o.how === 'short')) window.setTimeout(() => s.bark(), 250);
    }, Math.min(900, hitTime(o) * 600));
    const name = o.catcher !== undefined ? over.fielders[o.catcher]?.name ?? '' : '';
    const obj = o.object !== undefined ? t(`obj_${over.objects?.[o.object]?.kind}`) : '';
    const win = over.window + kit.bat.feel.window;
    const timing = o.noBall ? t('noBall') : o.saved ? t('freeHitSaved') : o.err === null || o.how === 'miss' || o.how === 'bowled' || o.how === 'stumped' ? undefined : Math.abs(o.err) < win * 0.15 ? t('perfect') : o.err < 0 ? t('early') : t('late');
    // some gullies have their own words (over the terrace edge, into the fishing boat)
    const howKey = GT[`how_${o.how}_g${over.gully}`] ? `how_${o.how}_g${over.gully}` : `how_${o.how}`;
    setToast({ text: t(howKey, { r: o.runs, name, obj }), sub: timing, tone: o.out ? 'bad' : o.runs >= 4 ? 'good' : 'plain', key: Date.now(), err: o.how === 'miss' || o.how === 'bowled' || o.how === 'stumped' || o.how === 'defended' ? null : o.err });
    setCom(afterBall(over, stateRef.current, o.how, o.runs, name).map((l) => ({ ...l, vars: { ...l.vars, obj } })));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over, t, kit]);

  // picture: 3D where possible, 2D otherwise
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || !open || !over) return;
    let cancelled = false;
    setLoading(true);
    const look = { bat: kit.bat.colour, tape: kit.bat.tape, cap: kit.cap.colour || undefined, buddy: kit.buddy.shirt, buddyName: kit.buddy.name, me: kit.me };
    const season = !!seasonNow();
    const use2D = () => { if (!cancelled) { rendererRef.current = create2D(cv, over, look, undefined, lefty); setLoading(false); } };
    if (can3D()) {
      import('../lib/gully/render3d').then(({ create3D }) => {
        if (cancelled) return;
        try { rendererRef.current = create3D(cv, over, { quality: quality(), kit: look, light, season, lefty, hq: loadQuality() === 'high' }); setLoading(false); } catch { use2D(); }
      }).catch(use2D);
    } else use2D();
    const onResize = () => rendererRef.current?.resize();
    window.addEventListener('resize', onResize);
    return () => { cancelled = true; window.removeEventListener('resize', onResize); rendererRef.current?.dispose(); rendererRef.current = null; };
  }, [open, over]);
  useEffect(() => () => { soundRef.current?.dispose(); soundRef.current = null; }, []);
  // the lane's sounds only play during an over, and go quiet while the app is in the background
  useEffect(() => { if (phase !== 'playing') soundRef.current?.stopBed(); }, [phase]);
  useEffect(() => {
    const vis = () => { if (document.hidden) soundRef.current?.stopBed(); else if (phaseRef.current === 'playing' && over) soundRef.current?.startBed(over.gully); };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, [over]);

  // the frame loop: run-up, the ball, the shot, and on to the next ball
  useEffect(() => {
    if (!open || !over) return;
    let raf = 0;
    const t0 = now();
    const frame = () => {
      const tn = now();
      const v: View = { t: tn - t0, ball: null, bowler: 0, swing: 0, loading: false, glass: null, stumpsDown: false, catcher: null };
      const b = ball.current;
      if (phaseRef.current === 'playing' && b) {
        const d = over.deliveries[b.index];
        const tt = tn - b.start;
        v.bowler = Math.max(0, tt / RUNUP);
        // the murmur rises as the bowler runs in, and drops once the ball is bowled
        soundRef.current?.runUp(v.bowler);
        // footsteps in the run-up, the bounce, and a ball nobody swung at
        if (tt > 0 && tt < RUNUP && Math.floor(tt / 0.22) > b.steps) { b.steps = Math.floor(tt / 0.22); if (b.steps > 1) sound().step(); }
        const u = (tt - RUNUP) / flightOf(d);
        if (!b.bounced && u >= bounceShare(d)) { b.bounced = true; sound().bounce(over.ball); }
        // no swing: held still through the ball is a defence; out of your crease you have a little longer
        if (!b.outcome && tt > arrivalOf(d) + (over.window + kit.bat.feel.window) * (stepRef.current && spinny(d) ? 1.3 : 1) + 0.02) settle(null, false, tn, { defend: pressAt.current !== null, step: stepRef.current });
        v.step = stepRef.current ? Math.min(1, Math.max(0, (tt - RUNUP * 0.5) / (RUNUP * 0.5))) : 0;
        v.tell = { pace: Math.max(0, Math.min(1, (d.speed - 14) / 10)), turn: d.turn ?? 0 };
        v.loading = pressAt.current !== null && tn - pressAt.current >= LOFT_HOLD && !b.outcome;
        // the timing ring closes on the ball as it comes in; green when a swing now would be perfect
        const ring = ringRef.current;
        if (ring) {
          const show = ringOn && !b.outcome && tt > RUNUP;
          ring.style.opacity = show ? '1' : '0';
          if (show) {
            const left = arrivalOf(d) - tt, W = over.window + kit.bat.feel.window;
            ring.style.transform = `scale(${1 + Math.max(0, Math.min(2.2, left * 2.6))})`;
            ring.style.borderColor = Math.abs(left) < W * 0.15 ? '#a3e635' : Math.abs(left) < W ? '#fbbf24' : '#ffffffb0';
          }
        }
        // the loft meter fills while you hold
        const meter = meterRef.current;
        if (meter) {
          const held = pressAt.current !== null && !b.outcome ? Math.min(1, (tn - pressAt.current) / LOFT_HOLD) : 0;
          meter.style.opacity = held > 0 ? '1' : '0';
          meter.style.transform = `scaleY(${held})`;
          meter.style.background = held >= 1 ? '#7dd3fc' : '#ffffffb0';
        }
        if (v.loading !== flags.current.lofting) { flags.current.lofting = v.loading; setLofting(v.loading); }
        if (b.swingAt !== null) v.swing = Math.min(1, (tn - b.swingAt) / SWING_TIME);
        const o = b.outcome;
        if (o && tn >= b.outcomeAt) {
          // a six flies in slow motion
          const slow = o.how === 'six';
          const dt = (tn - b.outcomeAt) * (slow ? SLOW_MO : 1);
          const inSlow = slow && dt < hitTime(o);
          if (inSlow !== flags.current.slowMo) { flags.current.slowMo = inSlow; setSlowMo(inSlow); }
          v.ball = afterHit(o, d, Math.min(dt, hitTime(o)));
          v.hit = { how: o.how, runs: o.runs, out: o.out, t: dt, dur: hitTime(o), angle: o.angle };
          if (dt > hitTime(o) * 0.6) {
            if (o.runs >= 4) v.cheer = true;
            if (o.how === 'bowled' || o.how === 'stumped') v.stumpsDown = true;
            if (o.glass) v.glass = o.glass;
            if (o.catcher !== undefined) v.catcher = o.catcher;
          }
          if (dt > hitTime(o) + AFTER_BALL * (slow ? SLOW_MO : 1)) {
            if (isNets) {
              // the nets never end: a fresh six after every six, and on to the next ball
              if (stateRef.current.done) { stateRef.current = newOver(); setState(stateRef.current); }
              startBall((b.index + 1) % over.deliveries.length);
            } else if (stateRef.current.done) finish();
            else startBall(b.index + 1);
          }
        } else if (tt >= RUNUP) v.ball = incoming(d, Math.min(1, u), over.ball);
      } else if (phaseRef.current === 'result') {
        const s = stateRef.current, last = s.results[s.results.length - 1];
        if (last?.how === 'bowled' || last?.how === 'stumped') v.stumpsDown = true;
        if (last?.glass) v.glass = last.glass;
        v.bowler = 1.6;
        v.cheer = s.won;
        if (last) v.hit = { how: last.how, runs: last.runs, out: last.out, t: 9, dur: hitTime(last), angle: last.angle };
        // the replay: the same ball played again (the rules give the same flight every time), seen from the side
        const r = replayRef.current;
        const o = r ? s.results[r.i] : undefined;
        if (r && o && tn >= r.at) {
          const d = over.deliveries[r.i];
          const hitAt = arrivalOf(d) + (o.err ?? 0);
          const tt = hitAt - 0.9 + (tn - r.at);
          Object.assign(v, { cam: 'replay', glass: null, stumpsDown: false, cheer: false, catcher: null, bowler: tt / RUNUP, hit: undefined, swing: 0 });
          if (tt < hitAt) {
            if (tt >= RUNUP) v.ball = incoming(d, Math.min(1, (tt - RUNUP) / flightOf(d)), over.ball);
            v.loading = o.loft && tt > hitAt - 0.5;
          } else {
            const dt = tt - hitAt, dur = hitTime(o);
            v.ball = afterHit(o, d, Math.min(dt, dur));
            v.swing = Math.min(1, dt / SWING_TIME);
            v.hit = { how: o.how, runs: o.runs, out: o.out, t: dt, dur, angle: o.angle };
            if (dt > dur * 0.6) { v.cheer = o.runs >= 4; if (o.glass) v.glass = o.glass; }
            if (dt > dur + 0.7) stopReplay();
          }
        }
      }
      rendererRef.current?.render(v);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, over, finish, settle]);

  // press to get ready, let go to swing (a longer hold lofts it)
  const press = useCallback((when: number) => {
    if (help || howOpen || intro.length || !over) return;
    if (phaseRef.current === 'ready') { start(); return; }
    if (phaseRef.current !== 'playing') return;
    const b = ball.current;
    if (!b || b.outcome || pressAt.current !== null) return;
    pressAt.current = when;
  }, [help, howOpen, intro, over, start]);
  const letGo = useCallback((when: number) => {
    const b = ball.current, from = pressAt.current;
    pressAt.current = null;
    if (!over || !b || b.outcome || from === null || phaseRef.current !== 'playing') return;
    const tt = when - b.start;
    // too soon: the ball isn't bowled yet. Two quick taps in the run-up step you out of your crease
    if (tt < RUNUP) {
      if (when - lastTap.current < 0.4 && !stepRef.current) { stepRef.current = true; setStepping(true); buzz(8); }
      lastTap.current = when;
      showAim(0);
      return;
    }
    // the drag is in screen terms; for a left-hander the lane is drawn the other way round
    const aim = (lefty ? -1 : 1) * aimRef.current;
    showAim(0);
    settle(tt, when - from >= LOFT_HOLD, when, { aim, step: stepRef.current });
  }, [over, settle, lefty]);

  useEffect(() => {
    if (!open) return;
    let held = false;
    const down = (e: KeyboardEvent) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'BUTTON') return;
      e.preventDefault();
      if (held) return;
      held = true; press(eventTime(e));
    };
    const up = (e: KeyboardEvent) => { if (e.key !== ' ' && e.key !== 'Enter') return; held = false; letGo(eventTime(e)); };
    // on a keyboard, the arrow keys aim while you hold Space
    const aimKey = (e: KeyboardEvent) => { if (held && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); showAim(e.key === 'ArrowLeft' ? -1 : 1); } };
    window.addEventListener('keydown', aimKey);
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('keydown', aimKey); };
  }, [open, press, letGo]);

  const toggleSound = () => { const on = !soundOn; setSoundOn(on); saveSound(on); soundRef.current?.setOn(on); };

  if (!over) return <div className="flex-1 flex items-center justify-center text-white/60 text-sm p-6 text-center">{t('noOver')}</div>;
  if (!open) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <Lock className="w-8 h-8 text-white/50" />
        <p className="text-white/70 text-sm">{t(special === 'league' ? 'leagueClosed' : 'locked')}</p>
        <button onClick={onMap} className="px-5 py-2.5 rounded-xl bg-white/10 text-white font-bold text-sm">{t('map')}</button>
      </div>
    );
  }
  const need = Math.max(0, over.target - state.runs), left = BALLS - state.balls;
  const kindLabel = special ? t(special) : over.kind === 'normal' ? null : t(over.kind);
  /** Which over this is, for a group challenge made from it. */
  const ref: OverRef = group ? group.ref : special === 'daily' ? { kind: 'daily', key: dailyKey(), tier } : special === 'weekly' ? { kind: 'weekly', key: weekKey(), tier } : special === 'league' ? { kind: 'league', key: weekKey() } : { kind: 'level', n: levelNo };
  const sendToGroup = () => {
    if (!result) return;
    const name = myName || t('me');
    const g = addEntry(group ?? { ref, target: over.target, entries: [] }, { name, score: result.score, runs: state.runs });
    saveMyName(name); setGroup(g); saveGroup(g); setAdded(true);
    setShareLink({ link: groupLink(g), text: t('groupText', { r: state.runs }) });
    setShareOpen(true);
  };
  const sendBeat = () => {
    if (!result) return;
    setShareLink({ link: beatLink(special === 'daily' || special === 'weekly' || special === 'league' ? special : levelNo, result.score), text: t('beatText', { n: fmt(result.score) }) });
    setShareOpen(true);
  };
  const bestToBeat = group?.entries[0]?.score ?? beat;
  // your best shot of the over (round 10: any hit, not only a six), for the card's picture and the clip
  const bestShot = (() => { const i = bestShotIndex(state.results); return i >= 0 ? { over, index: i, outcome: state.results[i], look: { bat: kit.bat.colour, tape: kit.bat.tape, cap: kit.cap.colour || undefined, buddy: kit.buddy.shirt, buddyName: kit.buddy.name, me: kit.me } } : null; })();
  const maxW = wicketsOf(over);
  const bw = anyBowler(over.bowler);
  return (
    <div className="flex-1 min-h-0 flex flex-col relative select-none">
      <div className="absolute inset-x-0 top-0 flex items-center gap-2 px-3 pt-3 pb-2 z-10">
        <button onClick={onMap} aria-label={t('back')} className="w-10 h-10 rounded-full bg-black/45 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <div className="flex-1 min-w-0">
          <p className="text-white font-black text-sm leading-tight drop-shadow">{special ? kindLabel : t('over', { n: fmt(levelNo) })}{!special && kindLabel ? ` · ${kindLabel}` : ''}</p>
          <p className="text-white/85 text-[11px] leading-tight drop-shadow">{isNets ? t('netsLine') : <>{bw.emoji} {t('bowler', { name: over.bowler })} · {t(`style_${bw.style}`)} · {t(`ball_${over.ball}`)}</>}</p>
          {over.rule && <p className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-amber-300 text-black text-[10px] font-black">{t(`rule_${over.rule}`)}</p>}
          {over.moment && <p className="inline-block mt-0.5 ml-1 px-2 py-0.5 rounded-full bg-sky-300 text-black text-[10px] font-black">{t(`moment_${over.moment}`)}</p>}
        </div>
        {!isNets && (
          <div className="px-3 py-1.5 rounded-xl bg-black/55 text-right">
            <p className="text-amber-300 font-black text-sm leading-tight">{t('target', { n: over.target })}</p>
            <p className="text-white text-[11px] leading-tight">{state.runs}/{state.wickets} · {t('wickets', { w: state.wickets, max: maxW })}</p>
          </div>
        )}
        {phase !== 'playing' && <button onClick={() => setHowOpen(true)} aria-label={t('howToPlay')} className="w-10 h-10 rounded-full bg-black/45 flex items-center justify-center"><HelpCircle className="w-5 h-5 text-white" /></button>}
        <button onClick={toggleSound} aria-label={t('sound')} className="w-10 h-10 rounded-full bg-black/45 flex items-center justify-center">{soundOn ? <Volume2 className="w-5 h-5 text-white" /> : <VolumeX className="w-5 h-5 text-white" />}</button>
      </div>

      <div className="flex-1 min-h-0 relative touch-none"
        onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture?.(e.pointerId); downX.current = e.clientX; press(eventTime(e)); }}
        onPointerMove={(e) => { if (pressAt.current !== null && phaseRef.current === 'playing') showAim(Math.max(-1, Math.min(1, (e.clientX - downX.current) / 70))); }}
        onPointerUp={(e) => letGo(eventTime(e))}
        onPointerCancel={() => { pressAt.current = null; }}>
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" aria-label={t('title')} />
        {loading && <div className="absolute inset-0 flex items-center justify-center text-white/60 text-sm">…</div>}
        {com.length > 0 && phase !== 'ready' && (
          <div className="absolute inset-x-3 top-[4.25rem] pointer-events-none" aria-live="polite">
            {com.map((l, i) => <p key={i} className="mx-auto max-w-md px-3 py-1.5 mb-1 rounded-xl bg-black/55 text-white/95 text-xs text-center">🎙️ {t(l.key, l.vars)}</p>)}
          </div>
        )}
        {bestToBeat !== null && bestToBeat !== undefined && phase !== 'result' && <div className="absolute left-3 top-[4.25rem] px-3 py-1 rounded-full bg-black/60 text-amber-200 text-xs font-bold pointer-events-none">🎯 {t('toBeat', { n: fmt(bestToBeat) })}</div>}
        {lofting && <div className="absolute left-1/2 bottom-32 -translate-x-1/2 px-3 py-1 rounded-full bg-sky-300 text-black text-xs font-black pointer-events-none">⤴ {t('loft')}</div>}
        {replaying && phase === 'result' && <button onPointerDown={(e) => e.stopPropagation()} onClick={stopReplay} className="absolute right-3 top-[7.5rem] z-30 px-3 py-1.5 rounded-full bg-black/65 text-amber-200 text-xs font-black">🎥 {t('replayChip')} · {t('replaySkip')}</button>}
        {slowMo && <div className="absolute right-3 top-[7.5rem] px-2.5 py-1 rounded-full bg-black/60 text-amber-200 text-[11px] font-black pointer-events-none">🎥 {t('slowMo')}</div>}
        {toast && phase === 'playing' && (
          <div key={toast.key} className="absolute left-1/2 bottom-[calc(env(safe-area-inset-bottom)+6rem)] -translate-x-1/2 text-center pointer-events-none animate-[fadeIn_0.15s_ease-out]">
            <p className={`px-4 py-2 rounded-2xl font-black text-lg shadow-lg ${toast.tone === 'good' ? 'bg-amber-300 text-black' : toast.tone === 'bad' ? 'bg-red-500 text-white' : 'bg-black/65 text-white'}`}>{toast.text}</p>
            {toast.sub && <p className="mt-1 text-white text-xs font-bold drop-shadow">{toast.sub}</p>}
            {toast.err !== null && (
              <div className="mt-1.5 mx-auto w-40" aria-label={t('timingBar')}>
                <div className="relative h-2 rounded-full bg-white/25">
                  <span className="absolute left-1/2 top-[-3px] w-0.5 h-3.5 bg-lime-300 -translate-x-1/2" />
                  <span className="absolute top-[-3px] w-3.5 h-3.5 rounded-full bg-white border-2 border-black -translate-x-1/2"
                    style={{ left: `${50 + Math.max(-1, Math.min(1, toast.err / over.window)) * 50}%` }} />
                </div>
                <div className="flex justify-between text-[10px] text-white/80 font-bold mt-0.5 drop-shadow"><span>{t('earlyEnd')}</span><span>{t('lateEnd')}</span></div>
              </div>
            )}
          </div>
        )}
        {/* the timing ring: it closes onto the small circle as the ball reaches the bat */}
        <div className="absolute left-1/2 bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] -translate-x-1/2 w-9 h-9 pointer-events-none" aria-hidden="true">
          <div className="absolute inset-0 rounded-full border-2 border-white/40" />
          <div ref={ringRef} className="absolute inset-0 rounded-full border-[3px] opacity-0 will-change-transform" />
        </div>
        {/* the aim arrow: shows while you drag left or right */}
        <div ref={aimArrowRef} className="absolute left-1/2 bottom-[calc(env(safe-area-inset-bottom)+8rem)] w-1.5 h-10 rounded-full bg-gradient-to-t from-transparent to-amber-300 origin-bottom opacity-0 pointer-events-none" style={{ transform: 'translateX(-50%)' }} aria-hidden="true" />
        {stepping && phase === 'playing' && <div className="absolute left-3 bottom-[calc(env(safe-area-inset-bottom)+8rem)] px-2.5 py-1 rounded-full bg-black/60 text-lime-200 text-[11px] font-black pointer-events-none">🏃 {t('stepping')}</div>}
        {/* the loft meter: full (blue) means let go for a lofted shot */}
        <div className="absolute left-[calc(50%+2rem)] bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] w-2 h-9 rounded-full bg-white/15 overflow-hidden pointer-events-none" aria-hidden="true">
          <div ref={meterRef} className="absolute inset-0 origin-bottom opacity-0" style={{ transform: 'scaleY(0)' }} />
        </div>
        {phase === 'ready' && !help && !intro.length && (
          <div className="absolute inset-x-0 bottom-28 text-center pointer-events-none">
            <p className="inline-block px-4 py-2 rounded-2xl bg-black/60 text-white font-black">{t(isNets ? 'netsStart' : 'tapToStart')}</p>
            <p className="text-white/85 text-xs mt-2 drop-shadow">{t('tapHint')}</p>
          </div>
        )}
      </div>

      {/* six balls: what each one went for */}
      <div className="absolute inset-x-0 bottom-0 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-2 flex flex-col items-center gap-1.5 z-10 pointer-events-none">
        {phase === 'playing' && !isNets && <p className="text-white text-xs font-bold drop-shadow">{t('need', { r: need, b: left })}</p>}
        {isNets && <p className="px-3 py-1 rounded-full bg-black/55 text-white text-xs font-bold">🥅 {t('netsStats', { b: netsView.balls, p: netsView.perfect, f: netsView.fours, s: netsView.sixes })}</p>}
        <div className={`flex gap-1.5 ${isNets ? 'hidden' : ''}`}>
          {Array.from({ length: BALLS }, (_, i) => {
            const o = state.results[i];
            const txt = o ? dot(o) : '';
            const cls = !o ? 'bg-black/40 border-white/25' : o.out ? 'bg-red-500 border-red-300' : o.runs === 6 ? 'bg-amber-300 text-black border-amber-200' : o.runs === 4 ? 'bg-lime-400 text-black border-lime-200' : 'bg-white/85 text-black border-white';
            return <span key={i} className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-black ${cls}`}>{txt}</span>;
          })}
        </div>
      </div>

      {help && <HowToSheet onClose={() => { setHelp(false); try { localStorage.setItem(HELP_KEY, '1'); } catch { /* ignore */ } }} />}
      {howOpen && <HowToSheet onClose={() => setHowOpen(false)} />}

      {!help && intro.length > 0 && (
        <div className="absolute inset-0 z-30 bg-black/70 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-3xl bg-[#1c1917] border border-amber-300/30 p-5">
            <p className="text-amber-300 font-black text-lg mb-2">✨ {t('newTitle')}</p>
            <ul className="space-y-2 text-white/90 text-sm">{intro.map((k) => <li key={k}>• {t(`intro_${k}`)}</li>)}</ul>
            <button onClick={() => { markSeen(intro); setIntro([]); }} className="w-full mt-4 py-3 rounded-2xl bg-amber-300 text-black font-black">{t('gotIt')}</button>
          </div>
        </div>
      )}

      {result && shareLink && (
        <ShareGully open={shareOpen} onClose={() => setShareOpen(false)} onOpenVibes={() => navigate('/vibes?create=1')}
          id={String(over.id)} title={special ? t(special) : t('over', { n: fmt(levelNo) })} gully={t(`gully_${over.gully}`)} stars={result.stars} runs={state.runs} score={result.score}
          balls={Array.from({ length: BALLS }, (_, i) => (state.results[i] ? dot(state.results[i]) : ''))} link={shareLink.link} linkText={shareLink.text} six={bestShot} />
      )}

      {phase === 'result' && result && (
        <div className={`absolute inset-0 z-20 bg-black/60 flex items-end sm:items-center justify-center p-4 transition-opacity duration-300 ${replaying ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
          <div className="w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-3xl bg-[#1c1917] border border-white/10 p-5 text-center">
            <p className="text-white font-black text-xl">{state.won ? t('won') : state.wickets >= maxW ? t('allOut') : t('lost')}</p>
            <p className="text-white/70 text-sm mt-1">{t('runsOf', { r: state.runs, t: over.target })}</p>
            <div className="flex justify-center gap-1 my-3">
              {[1, 2, 3].map((s) => <Star key={s} className={`w-8 h-8 ${s <= result.stars ? 'text-amber-300 fill-amber-300' : 'text-white/20'}`} />)}
            </div>
            <ul className="text-left text-xs space-y-1 mb-3">
              {[['starWin', state.won], ['starSpare', state.won && spareBalls(state) > 0], ['starClean', state.won && state.wickets === 0]].map(([k, done]) => (
                <li key={k as string} className={done ? 'text-amber-200' : 'text-white/45'}>{done ? '★' : '☆'} {t(k as string)}</li>
              ))}
            </ul>
            {state.won && spareBalls(state) > 0 && <p className="text-white/70 text-xs">{t('spare', { n: spareBalls(state) })}</p>}
            {state.results.length > 0 && <WagonWheel results={state.results} laneEnd={over.lane.end} lefty={lefty} label={t('wagon')} />}
            {bestShotIndex(state.results) >= 0 && <button onClick={() => playReplay(0.2)} className="mt-2 text-sky-300 text-xs font-bold underline">🎥 {t('replayWatch')}</button>}
            <p className="text-white font-black mt-1">{t('score', { n: fmt(special && !isGroup && !state.won ? 0 : result.score) })}</p>
            {special && !isGroup && !state.won && <p className="text-white/55 text-[11px] mt-0.5">{t('onlyWinCounts')}</p>}
            {scorePlay.saveState === 'saving' && <p className="text-white/50 text-xs mt-1">{t('saving')}</p>}
            {scorePlay.saveState === 'failed' && scorePlay.canRetry && (
              <button onClick={() => scorePlay.retry(result.score)} className="text-red-300 text-xs font-bold mt-1 underline">{t('saveFailed')} {t('retry')}</button>
            )}
            {scorePlay.coinsAwarded ? <p className="text-lime-300 text-xs font-bold mt-1">{t('coins', { n: scorePlay.coinsAwarded })}</p> : null}
            {isGroup && group && (
              <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3 text-left">
                <p className="text-white font-black text-sm mb-1.5">👥 {t('groupBoard')}</p>
                {group.entries.map((e, i) => (
                  <div key={e.name} className="flex items-center gap-2 text-sm text-white py-0.5">
                    <span className="w-5 text-white/50 text-xs">{i + 1}.</span><span className="flex-1 font-bold truncate">{e.name}</span>
                    <span className="text-white/60 text-xs">{e.runs}/{group.target}</span><span className="w-14 text-right tabular-nums">{fmt(e.score)}</span>
                  </div>
                ))}
                <p className="text-white/50 text-[11px] mt-2">{t('groupNoCoins')}</p>
              </div>
            )}
            {unlocked && (
              <div className="mt-3 rounded-2xl bg-amber-300/10 border border-amber-300/40 p-3 flex items-center gap-3 text-left">
                <span className="text-3xl" aria-hidden="true">{unlocked.kind === 'trophy' ? '🏆' : unlocked.kind === 'bat' ? unlocked.item.emoji : unlocked.kind === 'sticker' ? unlocked.item.emoji : unlocked.kind === 'cap' ? '🧢' : '🙋'}</span>
                <div>
                  <p className="text-amber-200 text-[11px] font-black">{t('newItem')}</p>
                  <p className="text-white font-bold text-sm">{unlocked.kind === 'trophy' ? t('unlockTrophy') : unlocked.kind === 'bat' ? t(`bat_${unlocked.item.id}`) : unlocked.kind === 'cap' ? t(`cap_${unlocked.item.id}`) : unlocked.kind === 'buddy' ? unlocked.item.name : t('sticker')}</p>
                </div>
              </div>
            )}
            {gift && (gift.kind === 'bat' || gift.kind === 'cap' || gift.kind === 'sticker') && (
              <div className="mt-3 rounded-2xl bg-orange-400/10 border border-orange-300/40 p-3 flex items-center gap-3 text-left">
                <span className="text-3xl" aria-hidden="true">{gift.kind === 'cap' ? '🧢' : gift.item.emoji}</span>
                <div>
                  <p className="text-orange-200 text-[11px] font-black">🔥 {t('streakGift')}</p>
                  <p className="text-white font-bold text-sm">{gift.kind === 'bat' ? t(`bat_${gift.item.id}`) : gift.kind === 'cap' ? t(`cap_${gift.item.id}`) : t('sticker')}</p>
                </div>
              </div>
            )}
            {tasksDone.length > 0 && (
              <ul className="mt-3 text-left space-y-1">
                {tasksDone.map((x) => <li key={x.id} className="text-lime-300 text-xs font-bold">✅ {t('taskDone', { task: t(`task_${x.id}`, { n: x.need }) })}</li>)}
              </ul>
            )}
            {!added && (
              <input value={myName} onChange={(e) => setMyName(e.target.value)} maxLength={12} placeholder={t('yourName')} aria-label={t('yourName')}
                className="w-full mt-3 px-3 py-2 rounded-xl bg-white/10 text-white text-sm outline-none" />
            )}
            <button onClick={sendToGroup} className="w-full mt-2 py-2.5 rounded-2xl bg-sky-300 text-black text-sm font-black">👥 {isGroup ? (added ? t('groupSendAgain') : t('groupAddMe')) : t('groupSend')}</button>
            {!isGroup && <button onClick={sendBeat} className="w-full mt-2 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">📤 {t('share')}{bestShot ? ' · 🎬' : ''}</button>}
            <div className="flex gap-2 mt-3">
              <button onClick={start} className="flex-1 py-3 rounded-2xl bg-white/10 text-white font-bold text-sm">{t('replay')}</button>
              {state.won && nextOpen
                ? <button onClick={onNext} className="flex-1 py-3 rounded-2xl bg-amber-300 text-black font-black text-sm">{t('next')}</button>
                : <button onClick={onMap} className="flex-1 py-3 rounded-2xl bg-white/10 text-white font-bold text-sm">{t('map')}</button>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the screen

export default function GullyCricketScreen() {
  const [params] = useSearchParams();
  const nav = useGameNav();
  const [all, setAll] = useState<GullyProgress>(cachedAll);
  const levelParam = params.get('level');
  const special: Special | undefined = levelParam === 'daily' || levelParam === 'weekly' || levelParam === 'group' || levelParam === 'nets' || levelParam === 'league' ? levelParam : undefined;
  const playing = special ? 1 : Number(levelParam) || 0;
  const beat = readBeat(params.get('beat'));
  // a group challenge link from a chat: face the same 6 balls and add your score to its board
  const [invite, setInvite] = useState<{ g: Group | null } | null>(() => (params.get('group') ? { g: readGroup(params.get('group')) } : null));
  const season = seasonNow();
  const reload = useCallback(() => { loadAll().then(setAll); }, []);
  useEffect(() => { reload(); }, [reload]);
  const play = (n: number) => nav.openLevel({ level: String(n) });
  const { t } = useGullyT();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  return (
    <div className="h-[100dvh] bg-[#14110f] flex flex-col overflow-hidden">
      {settingsOpen && <SettingsSheet onClose={() => setSettingsOpen(false)} onHow={() => { setSettingsOpen(false); setHowOpen(true); }} />}
      {howOpen && <HowToSheet onClose={() => setHowOpen(false)} onNets={() => { setHowOpen(false); nav.openLevel({ level: 'nets' }); }} />}
      {playing > 0 ? (
        <OverView key={levelParam ?? playing} levelNo={playing} special={special} beat={beat} all={all} onSaved={reload} onMap={() => nav.toMap()} onNext={() => play(playing + 1)} />
      ) : (
        <>
          <div className="flex items-center gap-3 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3 max-w-xl mx-auto w-full">
            <button onClick={nav.exit} aria-label={t('back')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <div className="flex-1 min-w-0">
              <h1 className="text-white font-black text-lg leading-tight">🏏 {t('title')}</h1>
              <p className="text-white/55 text-xs">{t('tagline')}</p>
            </div>
            <button onClick={() => setHowOpen(true)} aria-label={t('howToPlay')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><HelpCircle className="w-5 h-5 text-white" /></button>
            <button onClick={() => setSettingsOpen(true)} aria-label={t('settings')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Settings className="w-5 h-5 text-white" /></button>
          </div>
          {season && (
            <div className="mx-4 mb-3 max-w-xl sm:mx-auto rounded-2xl bg-gradient-to-r from-orange-500/30 to-pink-500/30 border border-orange-300/30 p-3 text-center">
              <p className="text-white font-black text-sm">🎉 {t(`season_${season.id}`)}</p>
              <p className="text-white/70 text-[11px]">{t('seasonLine', { d: season.to })}</p>
            </div>
          )}
          {invite && (
            <div className="mx-4 mb-3 max-w-xl sm:mx-auto rounded-2xl bg-sky-300/10 border border-sky-300/30 p-4 text-center">
              {invite.g ? (
                <>
                  <p className="text-white font-black">👥 {t('groupFrom')}</p>
                  <p className="text-white/70 text-xs mt-1">{t('groupFromLine', { n: invite.g.entries.length, s: fmt(invite.g.entries[0]?.score ?? 0) })}</p>
                  <button onClick={() => { saveGroup(invite.g); setInvite(null); nav.openLevel({ level: 'group' }); }} className="mt-3 px-6 py-2.5 rounded-xl bg-sky-300 text-black font-black text-sm">{t('groupStart')}</button>
                </>
              ) : <p className="text-white/70 text-sm">{t('groupBad')}</p>}
            </div>
          )}
          <OverMap all={all} onPlay={play} onSpecial={(w) => nav.openLevel({ level: w })} />
        </>
      )}
    </div>
  );
}
