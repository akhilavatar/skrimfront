/**
 * Swayamvar Teer — the archery skill shot. A wooden fish turns on a wheel
 * high above; you may only look at its reflection in a bowl of water, then
 * draw, aim and let go. Hit the eye for 3 stars.
 *
 * Two views: the level map, and the range (one level). All rules are in
 * lib/teer/sim.ts (the same code the level checker uses). The picture is 3D
 * with Three.js (lib/teer/render3d.ts, downloaded only when used), or a plain
 * 2D drawing where WebGL doesn't work.
 *
 * Controls: press and hold on the water to draw the bow, move to aim, let go
 * to shoot. Hold the breath (the 🫁 button, or B) to steady a shaking arm.
 * Keys: arrows aim, hold Space to draw, let go to shoot, B holds the breath,
 * U looks up. A good arrow flies in slow motion; the best one can be watched
 * again after the level.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Lock, Star, Trophy } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useGameNav } from '../lib/gameNav';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import { resolveShot, scoreFor, shakeAmount, shakeAt, starsFor, stepBreath, type LevelDef, type ShotResult } from '../lib/teer/sim';
import { loadSound, saveSound, TeerSound } from '../lib/teer/sound';
import { ARENA_SIZE, getLevel, levelsAvailable } from '../lib/teer/levels';
import { dailyKey, dailyLevel, weekKey, weeklyLevel } from '../lib/teer/maker';
import { ARENAS, arenaTheme } from '../lib/teer/theme';
import { arenaOpen, cachedAll, highestDone, levelOpen, loadAll, nextInArena, saveLevel, starsAt, UNLOCK_AFTER, type ArenaProgress } from '../lib/teer/progress';
import { gearName, loadKit, saveKit, unlockForLevel, usableKit, type Kit, type Unlock } from '../lib/teer/gear';
import { SettingsSheet, StorySheet, loadQuality, storyOn } from '../components/teer/TeerSheets';
import { ShareTeer } from '../components/teer/ShareTeer';
import { beatLink, duelLevel, duelLink, duelWinner, DUEL_ROUNDS, loadDuel, newDuelSeed, readBeat, readDuel, saveDuel } from '../lib/teer/share';
import { GearSheet } from '../components/teer/GearSheet';
import { useTeerT } from '../lib/teer/i18n';
import type { Mark, Renderer } from '../lib/teer/render3d';
import { create2D } from '../lib/teer/render2d';

const fmt = (n: number) => n.toLocaleString('en-IN');
/** A shot needs at least this much draw; less and the arrow is not let go. */
const MIN_DRAW = 0.5;
/** On a touch screen the aim sits this far above the finger, so the finger doesn't hide it. */
const TOUCH_LIFT = 70;
const HELP_KEY = 'teer_help_seen';
type Special = 'daily' | 'weekly' | 'duel';
const specialKey = (w: Special) => (w === 'daily' ? `teer_daily_${dailyKey()}` : w === 'weekly' ? `teer_weekly_${weekKey()}` : 'teer_duel_last');
const specialStars = (w: Special) => { try { return Number(localStorage.getItem(specialKey(w)) || 0); } catch { return 0; } };

function hasWebGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }
function quality(): 'low' | 'medium' | 'high' {
  const q = loadQuality();
  if (q !== 'auto') return q;
  const cores = navigator.hardwareConcurrency || 4, mem = (navigator as any).deviceMemory || 4;
  if (cores <= 4 || mem <= 3) return 'low';
  if (cores <= 6) return 'medium';
  return 'high';
}

/** Arenas that have levels so far (players never see a total). */
const arenasWithLevels = () => Math.min(ARENAS.length, Math.ceil(levelsAvailable() / ARENA_SIZE));

// ---------------------------------------------------------------- map

function LevelMap({ all, onPlay, onSpecial, onDuel }: { all: ArenaProgress; onPlay: (n: number) => void; onSpecial: (w: Special) => void; onDuel: () => void }) {
  const { t } = useTeerT();
  const [gearOpen, setGearOpen] = useState(false);
  const [kit, setKit] = useState<Kit>(loadKit);
  const gear = usableKit(kit, highestDone(all));
  const count = arenasWithLevels();
  const [arena, setArena] = useState(1);
  const base = (arena - 1) * ARENA_SIZE;
  const next = Math.min(nextInArena(all, arena), levelsAvailable());
  const last = Math.min(base + ARENA_SIZE, levelsAvailable());
  // show the levels in pages of 100, starting at the page with the next level
  const [page, setPage] = useState(() => Math.floor((next - base - 1) / 100));
  const from = base + page * 100 + 1, to = Math.min(last, from + 99);
  const th = arenaTheme(arena);
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--bottom-nav-h)+3rem)] w-full">
      <div className="max-w-xl mx-auto w-full">
        <div className="flex gap-2 overflow-x-auto pb-2 mb-3 -mx-1 px-1">
          {ARENAS.slice(0, count).map((a) => {
            const isOpen = arenaOpen(all, a.arena);
            return (
              <button key={a.arena} disabled={!isOpen} onClick={() => { setArena(a.arena); setPage(0); }} aria-label={`${a.name}${isOpen ? '' : ', locked'}`}
                className={`shrink-0 min-w-[150px] rounded-2xl p-3 text-left border ${a.arena === arena ? 'border-white' : 'border-white/10'} ${isOpen ? '' : 'opacity-40'}`}
                style={{ background: `linear-gradient(135deg, ${a.sky[0]}, ${a.ground})` }}>
                <p className="text-2xl leading-none">{isOpen ? a.emoji : '🔒'}</p>
                <p className="text-black/80 font-black text-sm mt-1">{t(`arena_${a.arena}`)}</p>
                <p className="text-black/60 text-[11px] font-bold">{isOpen ? `★ ${fmt(all[a.arena - 1]?.totalStars ?? 0)}` : t('arenaLocked', { n: fmt((a.arena - 2) * ARENA_SIZE + UNLOCK_AFTER) })}</p>
              </button>
            );
          })}
        </div>
        <button onClick={() => onPlay(next)} className="w-full rounded-2xl p-4 mb-4 flex items-center gap-3 text-left" style={{ background: `linear-gradient(135deg, ${th.water}, ${th.ground})` }}>
          <span className="text-3xl" aria-hidden="true">🏹</span>
          <span className="flex-1"><span className="block text-white font-black">{t('level', { n: fmt(next) })}</span><span className="block text-white/80 text-xs">{t(`arena_${arena}`)}</span></span>
          <span className="px-4 py-2 rounded-xl bg-white text-black text-sm font-black">{t('play')}</span>
        </button>
        <button onClick={() => setGearOpen(true)} className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 mb-3 flex items-center gap-3 text-left">
          <span className="w-11 h-11 rounded-full flex items-center justify-center text-xl" style={{ background: gear.clothes.top, boxShadow: `inset 0 6px 0 ${gear.clothes.turban}` }} aria-hidden="true">🏹</span>
          <span className="flex-1 min-w-0"><span className="block text-white font-black text-sm truncate">{gearName(t, { kind: 'bow', item: gear.bow })}</span><span className="block text-white/55 text-[11px] truncate">{gearName(t, { kind: 'arrow', item: gear.arrow })} · {gearName(t, { kind: 'ring', item: gear.ring })}</span></span>
          <span className="text-white/60 text-xs font-bold">{t('gear')} ›</span>
        </button>
        {gearOpen && <GearSheet highest={highestDone(all)} kit={kit} onChange={(k) => { setKit(k); saveKit(k); }} onClose={() => setGearOpen(false)} />}
        <div className="grid grid-cols-2 gap-2 mb-4">
          {(['daily', 'weekly'] as Special[]).map((w) => {
            const done = specialStars(w);
            return (
              <button key={w} onClick={() => onSpecial(w)} className="rounded-2xl bg-white/5 border border-white/10 p-3 text-left">
                <span className="block text-xl" aria-hidden="true">{w === 'daily' ? '🌅' : '🏆'}</span>
                <span className="block text-white font-black text-sm">{t(w)}</span>
                <span className="block text-white/55 text-[11px]">{done ? `${'★'.repeat(done)} · ${t('doneToday')}` : t(`${w}Line`)}</span>
              </button>
            );
          })}
        </div>
        <button onClick={onDuel} className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 mb-4 flex items-center gap-3 text-left">
          <span className="text-2xl" aria-hidden="true">⚔️</span>
          <span className="flex-1"><span className="block text-white font-black text-sm">{t('duel')}</span><span className="block text-white/55 text-[11px]">{t('duelLine')}</span></span>
        </button>
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i).map((n) => {
            const open = levelOpen(all, n);
            const stars = starsAt(all, n);
            const special = n % 100 === 0 ? '👑' : n % 10 === 0 ? '⚡' : null;
            return (
              <button key={n} disabled={!open} onClick={() => onPlay(n)} aria-label={`${t('level', { n })}${open ? '' : ', locked'}`}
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
        {to >= levelsAvailable() && <p className="text-center text-white/40 text-xs mt-4">{t('moreSoon')}</p>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- range

interface Result { won: boolean; stars: number; score: number; hits: ShotResult[] }
interface Flight { res: ShotResult; from: number; land: number; aim: { x: number; y: number } }

function Range({ levelNo, special, round = 1, beat = null, all, onSaved, onMap, onNext }: { levelNo: number; special?: Special; round?: number; beat?: number | null; all: ArenaProgress; onSaved: () => void; onMap: () => void; onNext: () => void }) {
  const { t } = useTeerT();
  const navigate = useNavigate();
  const [duel, setDuel] = useState(() => (special === 'duel' ? loadDuel() : null));
  const [level] = useState<LevelDef | null>(() => {
    try {
      if (special === 'duel') { const d = loadDuel(); return d ? duelLevel(d.seed, round) : null; }
      return special === 'daily' ? dailyLevel() : special === 'weekly' ? weeklyLevel() : getLevel(levelNo);
    } catch { return null; }
  });
  const [shareOpen, setShareOpen] = useState(false);
  const open = !!level && (!!special || levelOpen(all, levelNo));
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const [loading, setLoading] = useState(true);
  const [help, setHelp] = useState(() => { try { return !localStorage.getItem(HELP_KEY); } catch { return true; } });
  const [phase, setPhase] = useState<'ready' | 'playing' | 'result'>('ready');
  const phaseRef = useRef(phase); phaseRef.current = phase;
  const [result, setResult] = useState<Result | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [lookUp, setLookUp] = useState(false);
  const [hud, setHud] = useState({ arrows: level?.arrows ?? 3, timeLeft: level?.time ?? 60, draw: 0, breath: 2, shaky: false });
  const [replaying, setReplaying] = useState(false);
  const [sound, setSound] = useState(loadSound);
  const soundRef = useRef<TeerSound | null>(null);
  const scorePlay = useGameScoreSession(special === 'daily' ? 'teer_daily' : special === 'weekly' ? 'teer_weekly' : 'teer_play');
  const isDuel = special === 'duel';
  const nextOpen = !special && levelNo < levelsAvailable();
  // the gear you carry (bow, arrows, ring); anything not yet won falls back to the first
  const [kit, setKit] = useState<Kit>(loadKit);
  const gear = usableKit(kit, highestDone(all));
  const gearRef = useRef(gear); gearRef.current = gear;
  // cold hands in the snowy arena draw the bow slower
  const coldDraw = level ? arenaTheme(level.arena).rules.draw : 1;
  const newGear: Unlock | null = !special && result?.won ? unlockForLevel(levelNo) : null;

  // the game clock: runs slower while a good arrow is in the air (slow motion)
  const clock = useRef({ game: 0, real: performance.now(), startedAt: 0 });
  const aimRef = useRef<{ x: number; y: number } | null>(null);
  const drawFrom = useRef<number | null>(null);
  const fullFrom = useRef<number | null>(null);
  const breathHeld = useRef(false);
  const breathLeft = useRef(2);
  const shots = useRef<Flight[]>([]);
  const marks = useRef<Mark[]>([]);
  const arrowsLeft = useRef(level?.arrows ?? 3);
  const replay = useRef<{ from: number; to: number; t: number } | null>(null);

  const now = () => clock.current.game;
  const tRef = useRef(t); tRef.current = t;
  const t_ = (k: string) => tRef.current(k);
  const say = (msg: string) => { setNote(msg); window.setTimeout(() => setNote((n) => (n === msg ? null : n)), 1800); };

  /** How much the aim sways right now. */
  const swayNow = (tt: number) => {
    const held = fullFrom.current === null ? 0 : tt - fullFrom.current;
    return shakeAmount(held, breathHeld.current && breathLeft.current > 0, gearRef.current.bow);
  };

  const finish = useCallback(() => {
    if (!level || phaseRef.current === 'result') return;
    const hits = shots.current.map((s) => s.res);
    const stars = starsFor(hits);
    const timeLeft = Math.max(0, level.time - (now() - clock.current.startedAt));
    const score = scoreFor(level, hits, timeLeft);
    const won = stars > 0;
    setResult({ won, stars, score, hits });
    setPhase('result');
    soundRef.current?.drawing(false);
    if (special === 'duel') {
      // duels pay no coins and save nothing on the server: the score goes in the duel link
      const d = loadDuel();
      if (d) { const mine = [...(d.mine ?? [])]; mine[round - 1] = score; const nd = { ...d, mine }; saveDuel(nd); setDuel(nd); }
    } else if (special) {
      void scorePlay.submitFinalScore(won ? score : 0);
      try { if (stars > specialStars(special)) localStorage.setItem(specialKey(special), String(stars)); } catch { /* ignore */ }
    } else void scorePlay.submitFinalScore(score, { level: levelNo, won });
    if (won) {
      confetti({ particleCount: stars === 3 ? 160 : 90, spread: 80, origin: { y: 0.6 } });
      if (!special) void saveLevel(levelNo, stars as 1 | 2 | 3, score).then(onSaved);
    }
  }, [level, levelNo, special, round, onSaved, scorePlay]);

  const start = useCallback(() => {
    if (!level) return;
    shots.current = []; marks.current = []; arrowsLeft.current = level.arrows;
    clock.current.startedAt = now();
    setResult(null);
    if (special !== 'duel') scorePlay.beginSession();
    setPhase('playing');
  }, [level, scorePlay, special]);

  const beginDraw = useCallback(() => {
    if (!level || help || lookUp || replay.current) return;
    if (!soundRef.current) soundRef.current = new TeerSound(sound);
    soundRef.current.start();
    soundRef.current.ambience(arenaTheme(level.arena).fx);
    if (phaseRef.current === 'result') return;
    if (phaseRef.current === 'ready') start();
    if (arrowsLeft.current <= 0) return;
    drawFrom.current = now(); fullFrom.current = null;
  }, [level, help, lookUp, start, sound]);

  const release = useCallback(() => {
    if (!level || drawFrom.current === null) return;
    const at = now();
    const draw = Math.min(1, (at - drawFrom.current) / (gearRef.current.bow.draw * coldDraw));
    drawFrom.current = null;
    const amount = swayNow(at);
    fullFrom.current = null;
    if (draw < MIN_DRAW || !aimRef.current || arrowsLeft.current <= 0) { soundRef.current?.drawing(false); return; }
    const shake = shakeAt(level.seed, at, amount);
    const res = resolveShot(level, { aim: { ...aimRef.current }, at, shake });
    shots.current.push({ res, from: at, land: at + level.flight, aim: { ...aimRef.current } });
    arrowsLeft.current -= 1;
    soundRef.current?.twang();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level]);

  // picture: 3D where possible, 2D otherwise
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || !open || !level) return;
    let cancelled = false;
    setLoading(true);
    const use2D = () => { if (!cancelled) { rendererRef.current = create2D(cv, level); setLoading(false); } };
    if (hasWebGL()) {
      import('../lib/teer/render3d').then(({ create3D }) => {
        if (cancelled) return;
        try { rendererRef.current = create3D(cv, level, { quality: quality() }); setLoading(false); } catch { use2D(); }
      }).catch(use2D);
    } else use2D();
    const onResize = () => rendererRef.current?.resize();
    window.addEventListener('resize', onResize);
    return () => { cancelled = true; window.removeEventListener('resize', onResize); rendererRef.current?.dispose(); rendererRef.current = null; };
  }, [open, level]);
  useEffect(() => () => { soundRef.current?.dispose(); soundRef.current = null; }, []);

  // the frame loop: move the clock and the fish, land arrows, count the time
  useEffect(() => {
    if (!open || !level) return;
    let raf = 0, lastHud = 0;
    const frame = () => {
      const realNow = performance.now();
      const dtReal = Math.min(0.1, (realNow - clock.current.real) / 1000);
      clock.current.real = realNow;
      // a replay of the best arrow, in slow motion, on its own clock
      if (replay.current) {
        const r = replay.current;
        r.t += dtReal * 0.4;
        rendererRef.current?.render({
          t: r.t, aim: null, draw: 0,
          flying: shots.current.filter((s) => r.t >= s.from && r.t < s.land).map((s) => ({ x: s.res.impact.x, y: s.res.impact.y, from: s.from, land: s.land })),
          marks: marks.current.filter((m) => m.at <= r.t),
        });
        if (r.t >= r.to) { replay.current = null; setReplaying(false); }
        raf = requestAnimationFrame(frame);
        return;
      }
      const slow = shots.current.some((s) => clock.current.game < s.land && (s.res.hit === 'eye' || s.res.hit === 'head'));
      clock.current.game += dtReal * (slow ? 0.35 : 1);
      const tt = clock.current.game;
      breathLeft.current = stepBreath(breathLeft.current, breathHeld.current, dtReal, gearRef.current.ring.breath);
      // land arrows whose flight is over
      for (const s of shots.current) {
        if (tt >= s.land && !marks.current.some((m) => m.at === s.land)) {
          marks.current.push({ x: s.res.impact.x, y: s.res.impact.y, hit: s.res.hit, at: s.land });
          say(t_(`hit_${s.res.hit}`));
          soundRef.current?.hit(s.res.hit);
        }
      }
      if (phaseRef.current === 'playing') {
        const left = level.time - (tt - clock.current.startedAt);
        const allLanded = arrowsLeft.current === 0 && shots.current.every((s) => tt >= s.land + 0.6);
        if (left <= 0 || allLanded) finish();
      }
      const draw = drawFrom.current === null ? 0 : Math.min(1, (tt - drawFrom.current) / (gearRef.current.bow.draw * coldDraw));
      if (draw >= 1 && fullFrom.current === null) fullFrom.current = tt;
      if (drawFrom.current !== null) soundRef.current?.drawing(true, draw);
      const amount = drawFrom.current === null ? 0 : swayNow(tt);
      const sway = shakeAt(level.seed, tt, amount);
      const shownAim = aimRef.current ? { x: aimRef.current.x + sway.x, y: aimRef.current.y + sway.y } : null;
      rendererRef.current?.render({
        t: tt, aim: shownAim, draw,
        flying: shots.current.filter((s) => tt < s.land).map((s) => ({ x: s.res.impact.x, y: s.res.impact.y, from: s.from, land: s.land })),
        marks: marks.current, arrowColour: gearRef.current.arrow.shaft,
      });
      if (realNow / 1000 - lastHud > 0.1) {
        lastHud = realNow / 1000;
        const timeLeft = phaseRef.current === 'playing' ? Math.max(0, Math.ceil(level.time - (tt - clock.current.startedAt))) : level.time;
        const shaky = amount > 0.03;
        const breath = Math.round(breathLeft.current * 10) / 10;
        setHud((h) => (h.arrows === arrowsLeft.current && h.timeLeft === timeLeft && Math.abs(h.draw - draw) < 0.05 && h.breath === breath && h.shaky === shaky ? h : { arrows: arrowsLeft.current, timeLeft, draw, breath, shaky }));
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, level, finish]);

  // pointer: press to draw, move to aim, let go to shoot
  const aimAt = (e: React.PointerEvent) => {
    const lift = e.pointerType === 'touch' ? TOUCH_LIFT : 0;
    const p = rendererRef.current?.toBowl(e.clientX, e.clientY - lift);
    if (p) aimRef.current = p;
  };
  const onDown = (e: React.PointerEvent) => { (e.target as HTMLElement).setPointerCapture?.(e.pointerId); aimAt(e); beginDraw(); };
  const onMove = (e: React.PointerEvent) => { if (drawFrom.current !== null || e.pointerType === 'mouse') aimAt(e); };
  const onUp = () => release();
  const breathOn = () => { breathHeld.current = true; };
  const breathOff = () => { breathHeld.current = false; };

  // keys: arrows aim, Space draws, B holds the breath, U looks up
  useEffect(() => {
    if (!open) return;
    const held = new Set<string>();
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const step = 0.035;
      const a = aimRef.current ?? { x: 0, y: 0.5 };
      if (e.key === 'ArrowLeft') { e.preventDefault(); aimRef.current = { x: Math.max(-1, a.x - step), y: a.y }; }
      else if (e.key === 'ArrowRight') { e.preventDefault(); aimRef.current = { x: Math.min(1, a.x + step), y: a.y }; }
      else if (e.key === 'ArrowUp') { e.preventDefault(); aimRef.current = { x: a.x, y: Math.min(1, a.y + step) }; }
      else if (e.key === 'ArrowDown') { e.preventDefault(); aimRef.current = { x: a.x, y: Math.max(-1, a.y - step) }; }
      else if (e.key === ' ' && !held.has(' ')) {
        e.preventDefault(); held.add(' ');
        if (phaseRef.current === 'result') return;
        if (!aimRef.current) aimRef.current = a;
        beginDraw();
      } else if (e.key === 'b' || e.key === 'B') breathOn();
      else if (e.key === 'u' || e.key === 'U') { setLookUp(true); window.setTimeout(() => setLookUp(false), 1200); }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === ' ') { held.delete(' '); release(); }
      if (e.key === 'b' || e.key === 'B') breathOff();
    };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [open, beginDraw, release]);

  const watchBest = () => {
    const rank: Record<string, number> = { eye: 3, head: 2, fish: 1, miss: 0 };
    const best = [...shots.current].sort((a, b) => rank[b.res.hit] - rank[a.res.hit])[0];
    if (!best) return;
    replay.current = { from: best.from - 0.8, to: best.land + 0.9, t: best.from - 0.8 };
    setReplaying(true);
  };
  const toggleSound = () => {
    const on = !(sound.music || sound.effects);
    const s = { music: on, effects: on };
    setSound(s); saveSound(s); soundRef.current?.setSettings(s);
  };

  if (!level) return <div className="flex-1 flex items-center justify-center text-white/60 text-sm p-6 text-center">{t('noLevel')}</div>;
  if (!open) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <Lock className="w-8 h-8 text-white/50" />
        <p className="text-white/70 text-sm">{t('locked')}</p>
        <button onClick={onMap} className="px-5 py-2.5 rounded-xl bg-white/10 text-white font-bold text-sm">{t('map')}</button>
      </div>
    );
  }
  const windSpeed = Math.hypot(level.wind.x, level.wind.y);
  const windDeg = (Math.atan2(-level.wind.y, level.wind.x) * 180) / Math.PI;
  const anyHit = !!result && result.hits.some((h) => h.hit !== 'miss');
  return (
    <div className="flex-1 min-h-0 flex flex-col relative select-none">
      <div className="flex items-center gap-2 px-3 pt-3 pb-2 shrink-0 z-10">
        <button onClick={onMap} aria-label={t('back')} className="w-10 h-10 rounded-full bg-black/40 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <div className="flex-1 min-w-0">
          <p className="text-white font-black text-sm truncate">{isDuel ? t('duelRound', { r: round }) : special ? t(special) : t('level', { n: fmt(levelNo) })}{level.kind === 'challenge' ? ` · ⚡ ${t('challenge')}` : level.kind === 'boss' ? ` · 👑 ${t('boss')}` : ''}</p>
          <p className="text-white/60 text-[11px] truncate">{t(`arena_${level.arena}`)}</p>
        </div>
        <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-black/40" aria-label={`${t('arrows')}: ${hud.arrows}`}>
          {Array.from({ length: level.arrows }, (_, i) => <span key={i} className={i < hud.arrows ? 'text-amber-200' : 'text-white/20'}>➶</span>)}
        </div>
        <div className="px-2 py-1 rounded-lg bg-black/40 text-white text-xs font-bold tabular-nums w-12 text-center">{t('timeLeft', { s: hud.timeLeft })}</div>
        <div className="px-2 py-1 rounded-lg bg-black/40 text-white text-xs font-bold flex items-center gap-1" aria-label={t('wind')}>
          {windSpeed < 0.01 ? t('calm') : <><span style={{ display: 'inline-block', transform: `rotate(${windDeg}deg)` }}>➜</span>🚩</>}
        </div>
        <button onClick={toggleSound} aria-label={t('sound')} className="w-9 h-9 rounded-full bg-black/40 text-white text-sm">{sound.music || sound.effects ? '🔊' : '🔇'}</button>
      </div>
      <div className="flex-1 min-h-0 relative">
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full touch-none" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
        {loading && <div className="absolute inset-0 flex items-center justify-center text-white/60 text-sm">{t('loading')}</div>}
        {note && <div role="status" className="absolute top-3 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-black/60 text-white font-black text-sm">{note}</div>}
        {beat !== null && phase !== 'result' && <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-black/60 text-amber-200 text-xs font-bold">🎯 {t('toBeat', { n: fmt(beat) })}</div>}
        {hud.shaky && <div className="absolute top-14 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-red-900/70 text-white text-xs font-bold">{t('shaky')}</div>}
        {replaying && <div className="absolute top-3 right-3 px-3 py-1 rounded-full bg-black/60 text-amber-200 text-xs font-bold">⏪ {t('replay_on')}</div>}
        {phase === 'ready' && !help && !special && levelNo % ARENA_SIZE === 1 && <div className="absolute top-16 left-1/2 -translate-x-1/2 w-[88%] max-w-sm px-4 py-3 rounded-2xl bg-black/60 text-white/90 text-xs text-center"><span className="block font-black text-amber-200 mb-0.5">{t(`arena_${level.arena}`)}</span>{t(`arenaIntro_${level.arena}`)}</div>}
        {phase === 'ready' && !help && <div className="absolute bottom-24 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-black/50 text-white/90 text-xs text-center max-w-[85%]">{t('tapToStart')}</div>}
        {lookUp && (
          <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'radial-gradient(circle, #ffffff 0%, #fff3c4 45%, rgba(255,240,200,0.9) 100%)', backdropFilter: 'blur(12px)' }}>
            <p className="text-black/70 font-bold text-sm px-6 text-center">{t('lookUpLine')}</p>
          </div>
        )}
        {/* the bow: bends as it is drawn */}
        <svg viewBox="0 0 200 60" className="absolute bottom-2 left-1/2 -translate-x-1/2 w-56 pointer-events-none" aria-hidden="true">
          <path d={`M10 50 Q100 ${8 + hud.draw * 6} 190 50`} stroke={gear.bow.colour} strokeWidth="7" fill="none" strokeLinecap="round" />
          {gear.wrap && <rect x="90" y={22 + hud.draw * 3} width="20" height="9" rx="3" fill={gear.wrap.colour} />}
          <path d={`M10 50 L100 ${50 + hud.draw * 9} L190 50`} stroke="#f5f0e1" strokeWidth="1.5" fill="none" />
          {hud.draw > 0 && <line x1="100" y1={50 + hud.draw * 9} x2="100" y2={10} stroke={hud.draw >= 1 ? '#ffd54a' : gear.arrow.shaft} strokeWidth="3" />}
        </svg>
        {/* hold the breath: a second thumb on phones, B on a keyboard */}
        <button onPointerDown={(e) => { e.stopPropagation(); breathOn(); }} onPointerUp={breathOff} onPointerLeave={breathOff} onPointerCancel={breathOff}
          aria-label={t('breath')} className="absolute bottom-16 right-3 w-16 h-16 rounded-full bg-black/45 border border-white/20 text-white text-[10px] font-bold flex flex-col items-center justify-center touch-none">
          <span className="text-lg leading-none">🫁</span>
          <span className="w-10 h-1 rounded-full bg-white/20 mt-1 overflow-hidden"><span className="block h-full bg-sky-300" style={{ width: `${(hud.breath / gear.ring.breath) * 100}%` }} /></span>
        </button>
        <button onClick={() => { setLookUp(true); window.setTimeout(() => setLookUp(false), 1200); }} className="absolute bottom-3 right-3 px-3 py-2 rounded-xl bg-black/40 text-white text-xs font-bold">☀️ {t('lookUp')}</button>
      </div>

      {help && (
        <div role="dialog" aria-modal="true" className="absolute inset-0 z-20 bg-black/70 flex items-end sm:items-center justify-center">
          <div className="w-full max-w-sm bg-[#1a140c] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5">
            <p className="text-white font-black text-lg mb-2">{t('title')} 🏹</p>
            {['help1', 'help2', 'help3', 'help6', 'help4', 'help5'].map((k) => <p key={k} className="text-white/75 text-sm mb-1.5">• {t(k)}</p>)}
            <button onClick={() => { setHelp(false); try { localStorage.setItem(HELP_KEY, '1'); } catch { /* ignore */ } }} className="w-full mt-3 py-3 rounded-2xl bg-amber-300 text-black font-black">{t('gotIt')}</button>
          </div>
        </div>
      )}

      {result && (
        <ShareTeer open={shareOpen} onClose={() => setShareOpen(false)} onOpenVibes={() => navigate('/vibes?create=1')}
          level={level} shots={shots.current} title={isDuel ? t('duel') : special ? t(special) : t('level', { n: fmt(levelNo) })} arena={t(`arena_${level.arena}`)}
          stars={result.stars} score={result.score} line={t(`hit_${starsFor(result.hits) === 3 ? 'eye' : starsFor(result.hits) === 2 ? 'head' : starsFor(result.hits) === 1 ? 'fish' : 'miss'}`)}
          link={isDuel && duel ? duelLink(duel.seed, duel.mine ?? []) : beatLink(special === 'daily' || special === 'weekly' ? special : levelNo, result.score)}
          linkText={isDuel && duel ? t('duelText', { s: (duel.mine ?? []).map((x) => fmt(x)).join(' · ') }) : t('beatText', { n: fmt(result.score) })}
          arrowColour={gear.arrow.shaft} />
      )}
      {phase === 'result' && result && !replaying && (
        <div role="dialog" aria-modal="true" className="absolute inset-0 z-20 bg-black/60 flex items-end sm:items-center justify-center">
          <div className="w-full max-w-sm bg-[#1a140c] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 text-center">
            <p className="text-white font-black text-xl">{result.won ? t('won') : t('lost')}</p>
            {result.won && levelNo === levelsAvailable() && levelNo % ARENA_SIZE === 0 && levelsAvailable() >= 10 * ARENA_SIZE && <p className="text-amber-200 text-sm mt-2">{t('story_end')}</p>}
            <div className="flex justify-center gap-1 my-2">
              {[1, 2, 3].map((s) => <Star key={s} className={`w-8 h-8 ${s <= result.stars ? 'text-amber-300 fill-amber-300' : 'text-white/20'}`} />)}
            </div>
            <p className="text-white/80 text-sm">{result.hits.map((h) => t(`hit_${h.hit}`)).join(' · ') || t('hit_miss')}</p>
            {!result.won && <p className="text-white/60 text-xs mt-1">{t('lostLine')}</p>}
            <p className="text-white font-bold mt-2">{t('score', { n: fmt(result.score) })}</p>
            {scorePlay.coinsAwarded ? <p className="text-lime-300 text-xs font-bold mt-1">{t('coins', { n: scorePlay.coinsAwarded })}</p> : null}
            {beat !== null && <p className={`text-sm font-black mt-1 ${result.score > beat ? 'text-lime-300' : 'text-white/70'}`}>{result.score > beat ? t('beaten') : t('notBeaten')}</p>}
            {isDuel && round >= DUEL_ROUNDS && duel && (
              <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3">
                <p className="text-white/70 text-xs font-bold mb-1">{t('duelDone')}</p>
                <div className="grid grid-cols-4 gap-1 text-xs text-white">
                  <span />{[1, 2, 3].map((r) => <span key={r} className="text-white/50">{r}</span>)}
                  <span className="text-left font-bold">{t('duelYou')}</span>{[0, 1, 2].map((i) => <span key={i}>{fmt(duel.mine?.[i] ?? 0)}</span>)}
                  {duel.theirs && <><span className="text-left font-bold">{t('duelThem')}</span>{[0, 1, 2].map((i) => <span key={i}>{fmt(duel.theirs![i] ?? 0)}</span>)}</>}
                </div>
                {duel.theirs && <p className="text-amber-200 font-black text-sm mt-2">{{ a: t('duelWin'), b: t('duelLose'), tie: t('duelTie') }[duelWinner(duel.mine ?? [], duel.theirs)]}</p>}
              </div>
            )}
            {newGear && (
              <div className="mt-3 rounded-2xl bg-amber-300/10 border border-amber-300/30 p-3 text-left flex items-center gap-3">
                <span className="text-2xl" aria-hidden="true">🎁</span>
                <span className="flex-1"><span className="block text-amber-200 text-[11px] font-bold">{t('newGear')}</span><span className="block text-white text-sm font-black">{gearName(t, newGear)}</span></span>
                <button onClick={() => { const k = { ...kit, [newGear.kind]: newGear.item.id } as Kit; setKit(k); saveKit(k); }} className="px-3 py-1.5 rounded-xl bg-amber-300 text-black text-xs font-black">{(kit as any)[newGear.kind] === newGear.item.id ? t('carrying') : t('carry')}</button>
              </div>
            )}
            {(!isDuel || round >= DUEL_ROUNDS) && <button onClick={() => setShareOpen(true)} className="w-full mt-3 py-2.5 rounded-2xl bg-amber-300/90 text-black text-sm font-black">{isDuel ? (duel?.theirs ? t('duelSendBack') : t('duelSend')) : `📤 ${t('share')}`}</button>}
            {anyHit && <button onClick={watchBest} className="w-full mt-3 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">⏪ {t('watchShot')}</button>}
            <div className="grid grid-cols-2 gap-2 mt-2">
              <button onClick={() => { setPhase('ready'); shots.current = []; marks.current = []; arrowsLeft.current = level.arrows; setResult(null); }} className="py-3 rounded-2xl bg-white/10 text-white font-bold">{t('replay')}</button>
              {isDuel && round < DUEL_ROUNDS
                ? <button onClick={onNext} className="py-3 rounded-2xl bg-amber-300 text-black font-black">{t('nextRound')}</button>
                : result.won && nextOpen
                ? <button onClick={onNext} className="py-3 rounded-2xl bg-amber-300 text-black font-black">{t('next')}</button>
                : <button onClick={onMap} className="py-3 rounded-2xl bg-white/10 text-white font-bold">{t('map')}</button>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TeerScreen() {
  const [params] = useSearchParams();
  const nav = useGameNav();
  const navigate = useNavigate();
  const [all, setAll] = useState<ArenaProgress>(cachedAll);
  const levelParam = params.get('level');
  const special: Special | undefined = levelParam === 'daily' || levelParam === 'weekly' || levelParam === 'duel' ? levelParam : undefined;
  const round = Math.max(1, Math.min(DUEL_ROUNDS, Number(params.get('round')) || 1));
  const beat = readBeat(params.get('beat'));
  const playing = special ? 1 : Number(levelParam) || 0;
  // a duel link from a friend: keep their scores and play the same 3 shots
  const [duelInvite, setDuelInvite] = useState<{ ok: boolean } | null>(() => (params.get('duel') ? { ok: !!readDuel(params.get('duel')) } : null));
  const startDuel = (theirs?: number[], seed = newDuelSeed()) => { saveDuel({ seed, mine: [], theirs }); setDuelInvite(null); nav.openLevel({ level: 'duel', round: '1' }); };
  const reload = useCallback(() => { loadAll().then(setAll); }, []);
  useEffect(() => { reload(); }, [reload]);
  const play = (n: number) => nav.openLevel({ level: String(n) });
  const { t } = useTeerT();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  // the story plays before level 1 the first time (it can be turned off in settings)
  const openLevel = (n: number) => { if (n === 1 && storyOn() && !localStorage.getItem('teer_story_seen')) { setStoryOpen(true); return; } play(n); };

  return (
    <div className="h-[100dvh] bg-[#140f08] flex flex-col overflow-hidden">
      {settingsOpen && <SettingsSheet onClose={() => setSettingsOpen(false)} onStory={() => { setSettingsOpen(false); setStoryOpen(true); }} />}
      {storyOpen && <StorySheet onDone={() => { setStoryOpen(false); try { localStorage.setItem('teer_story_seen', '1'); } catch { /* ignore */ } if (!playing) play(Math.max(1, nextInArena(all, 1))); }} />}
      {playing > 0 ? (
        <Range key={`${levelParam ?? playing}-${round}`} levelNo={playing} special={special} round={round} beat={beat} all={all} onSaved={reload} onMap={() => nav.toMap()}
          onNext={() => (special === 'duel' ? nav.openLevel({ level: 'duel', round: String(round + 1) }) : play(playing + 1))} />
      ) : (
        <>
          <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
            <button onClick={nav.exit} aria-label={t('back')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <div className="text-center">
              <p className="text-white font-black text-lg">{t('title')} 🏹</p>
              <p className="text-white/50 text-[11px]">{t('tagline')}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setSettingsOpen(true)} aria-label={t('settings')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-white">⚙️</button>
              <button onClick={() => navigate('/games/leaderboard')} aria-label={t('board')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Trophy className="w-4 h-4 text-white" /></button>
            </div>
          </div>
          {duelInvite && (
            <div className="mx-4 mb-3 rounded-2xl bg-amber-300/10 border border-amber-300/30 p-4 text-center">
              {duelInvite.ok ? (
                <>
                  <p className="text-white font-black">⚔️ {t('duelFrom')}</p>
                  <p className="text-white/70 text-xs mt-1">{readDuel(params.get('duel'))!.scores.map((x) => fmt(x)).join(' · ')}</p>
                  <button onClick={() => { const d = readDuel(params.get('duel'))!; startDuel(d.scores, d.seed); }} className="mt-3 px-5 py-2.5 rounded-xl bg-amber-300 text-black text-sm font-black">{t('duelStart')}</button>
                </>
              ) : <p className="text-white/80 text-sm">{t('duelBad')}</p>}
            </div>
          )}
          <LevelMap all={all} onPlay={openLevel} onSpecial={(w) => nav.openLevel({ level: w })} onDuel={() => startDuel()} />
        </>
      )}
    </div>
  );
}
