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
 * to shoot. Keys: arrows aim, hold Space to draw, let go to shoot, U looks up.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Lock, Star, Trophy } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useGameNav } from '../lib/gameNav';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import { resolveShot, scoreFor, starsFor, type LevelDef, type ShotResult } from '../lib/teer/sim';
import { ARENA_SIZE, getLevel, levelsAvailable } from '../lib/teer/levels';
import { ARENAS, arenaTheme } from '../lib/teer/theme';
import { arenaOpen, cachedAll, levelOpen, loadAll, nextInArena, saveLevel, starsAt, UNLOCK_AFTER, type ArenaProgress } from '../lib/teer/progress';
import { useTeerT } from '../lib/teer/i18n';
import type { Mark, Renderer } from '../lib/teer/render3d';
import { create2D } from '../lib/teer/render2d';

const fmt = (n: number) => n.toLocaleString('en-IN');
/** Seconds to draw the bow fully. */
const DRAW_TIME = 0.7;
/** A shot needs at least this much draw; less and the arrow is not let go. */
const MIN_DRAW = 0.5;
/** On a touch screen the aim sits this far above the finger, so the finger doesn't hide it. */
const TOUCH_LIFT = 70;
const HELP_KEY = 'teer_help_seen';

function hasWebGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }
function quality(): 'low' | 'medium' | 'high' {
  const cores = navigator.hardwareConcurrency || 4, mem = (navigator as any).deviceMemory || 4;
  if (cores <= 4 || mem <= 3) return 'low';
  if (cores <= 6) return 'medium';
  return 'high';
}

/** Arenas that have levels so far (players never see a total). */
const arenasWithLevels = () => Math.min(ARENAS.length, Math.ceil(levelsAvailable() / ARENA_SIZE));

// ---------------------------------------------------------------- map

function LevelMap({ all, onPlay }: { all: ArenaProgress; onPlay: (n: number) => void }) {
  const { t } = useTeerT();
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
                <p className="text-black/80 font-black text-sm mt-1">{a.name}</p>
                <p className="text-black/60 text-[11px] font-bold">{isOpen ? `★ ${fmt(all[a.arena - 1]?.totalStars ?? 0)}` : t('arenaLocked', { n: fmt((a.arena - 2) * ARENA_SIZE + UNLOCK_AFTER) })}</p>
              </button>
            );
          })}
        </div>
        <button onClick={() => onPlay(next)} className="w-full rounded-2xl p-4 mb-4 flex items-center gap-3 text-left" style={{ background: `linear-gradient(135deg, ${th.water}, ${th.ground})` }}>
          <span className="text-3xl" aria-hidden="true">🏹</span>
          <span className="flex-1"><span className="block text-white font-black">{t('level', { n: fmt(next) })}</span><span className="block text-white/80 text-xs">{th.name}</span></span>
          <span className="px-4 py-2 rounded-xl bg-white text-black text-sm font-black">{t('play')}</span>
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

function Range({ levelNo, all, onSaved, onMap, onNext }: { levelNo: number; all: ArenaProgress; onSaved: () => void; onMap: () => void; onNext: () => void }) {
  const { t } = useTeerT();
  const [level] = useState<LevelDef | null>(() => { try { return getLevel(levelNo); } catch { return null; } });
  const open = !!level && levelOpen(all, levelNo);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const [loading, setLoading] = useState(true);
  const [help, setHelp] = useState(() => { try { return !localStorage.getItem(HELP_KEY); } catch { return true; } });
  const [phase, setPhase] = useState<'ready' | 'playing' | 'result'>('ready');
  const phaseRef = useRef(phase); phaseRef.current = phase;
  const [result, setResult] = useState<Result | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [lookUp, setLookUp] = useState(false);
  const [hud, setHud] = useState({ arrows: level?.arrows ?? 3, timeLeft: level?.time ?? 60, draw: 0 });
  const scorePlay = useGameScoreSession('teer_play');
  const nextOpen = levelNo < levelsAvailable();

  // the game clock and everything the picture needs, kept in refs for the frame loop
  const clock = useRef({ t0: performance.now(), startedAt: 0 });
  const aimRef = useRef<{ x: number; y: number } | null>(null);
  const drawFrom = useRef<number | null>(null);
  const shots = useRef<{ res: ShotResult; land: number; from: number }[]>([]);
  const marks = useRef<Mark[]>([]);
  const arrowsLeft = useRef(level?.arrows ?? 3);

  const now = () => (performance.now() - clock.current.t0) / 1000;
  const tRef = useRef(t); tRef.current = t;
  const t_ = (k: string) => tRef.current(k);
  const say = (msg: string) => { setNote(msg); window.setTimeout(() => setNote((n) => (n === msg ? null : n)), 1800); };

  const finish = useCallback(() => {
    if (!level || phaseRef.current === 'result') return;
    const hits = shots.current.map((s) => s.res);
    const stars = starsFor(hits);
    const timeLeft = Math.max(0, level.time - (now() - clock.current.startedAt));
    const score = scoreFor(level, hits, timeLeft);
    const won = stars > 0;
    setResult({ won, stars, score, hits });
    setPhase('result');
    void scorePlay.submitFinalScore(score, { level: levelNo, won });
    if (won) {
      confetti({ particleCount: stars === 3 ? 160 : 90, spread: 80, origin: { y: 0.6 } });
      void saveLevel(levelNo, stars as 1 | 2 | 3, score).then(onSaved);
    }
  }, [level, levelNo, onSaved, scorePlay]);

  const start = useCallback(() => {
    if (!level) return;
    shots.current = []; marks.current = []; arrowsLeft.current = level.arrows;
    clock.current.startedAt = now();
    setResult(null);
    scorePlay.beginSession();
    setPhase('playing');
  }, [level, scorePlay]);

  const beginDraw = useCallback(() => {
    if (!level || help || lookUp) return;
    if (phaseRef.current === 'result') return;
    if (phaseRef.current === 'ready') start();
    if (arrowsLeft.current <= 0) return;
    drawFrom.current = now();
  }, [level, help, lookUp, start]);

  const release = useCallback(() => {
    if (!level || drawFrom.current === null) return;
    const draw = Math.min(1, (now() - drawFrom.current) / DRAW_TIME);
    drawFrom.current = null;
    if (draw < MIN_DRAW || !aimRef.current || arrowsLeft.current <= 0) return;
    const at = now();
    const res = resolveShot(level, { aim: { ...aimRef.current }, at });
    shots.current.push({ res, from: at, land: at + level.flight });
    arrowsLeft.current -= 1;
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

  // the frame loop: move the fish, land arrows, count the time
  useEffect(() => {
    if (!open || !level) return;
    let raf = 0, lastHud = 0;
    const frame = () => {
      const t = now();
      // land arrows whose flight is over
      for (const s of shots.current) {
        if (t >= s.land && !marks.current.some((m) => m.at === s.land)) {
          marks.current.push({ x: s.res.impact.x, y: s.res.impact.y, hit: s.res.hit, at: s.land });
          say(t_(`hit_${s.res.hit}`));
        }
      }
      if (phaseRef.current === 'playing') {
        const left = level.time - (t - clock.current.startedAt);
        const allLanded = arrowsLeft.current === 0 && shots.current.every((s) => t >= s.land + 0.6);
        if (left <= 0 || allLanded) finish();
      }
      const draw = drawFrom.current === null ? 0 : Math.min(1, (t - drawFrom.current) / DRAW_TIME);
      rendererRef.current?.render({
        t, aim: aimRef.current, draw,
        flying: shots.current.filter((s) => t < s.land).map((s) => ({ x: s.res.impact.x, y: s.res.impact.y, from: s.from, land: s.land })),
        marks: marks.current,
      });
      if (t - lastHud > 0.1) {
        lastHud = t;
        const timeLeft = phaseRef.current === 'playing' ? Math.max(0, Math.ceil(level.time - (t - clock.current.startedAt))) : level.time;
        setHud((h) => (h.arrows === arrowsLeft.current && h.timeLeft === timeLeft && Math.abs(h.draw - draw) < 0.05 ? h : { arrows: arrowsLeft.current, timeLeft, draw }));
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

  // keys: arrows aim, Space draws, U looks up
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
      } else if (e.key === 'u' || e.key === 'U') { setLookUp(true); window.setTimeout(() => setLookUp(false), 1200); }
    };
    const up = (e: KeyboardEvent) => { if (e.key === ' ') { held.delete(' '); release(); } };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [open, beginDraw, release]);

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
  return (
    <div className="flex-1 min-h-0 flex flex-col relative select-none">
      <div className="flex items-center gap-2 px-3 pt-3 pb-2 shrink-0 z-10">
        <button onClick={onMap} aria-label={t('back')} className="w-10 h-10 rounded-full bg-black/40 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <div className="flex-1">
          <p className="text-white font-black text-sm">{t('level', { n: fmt(levelNo) })}{level.kind === 'challenge' ? ` · ⚡ ${t('challenge')}` : level.kind === 'boss' ? ` · 👑 ${t('boss')}` : ''}</p>
          <p className="text-white/60 text-[11px]">{arenaTheme(level.arena).name}</p>
        </div>
        <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-black/40" aria-label={`${t('arrows')}: ${hud.arrows}`}>
          {Array.from({ length: level.arrows }, (_, i) => <span key={i} className={i < hud.arrows ? 'text-amber-200' : 'text-white/20'}>➶</span>)}
        </div>
        <div className="px-2 py-1 rounded-lg bg-black/40 text-white text-xs font-bold tabular-nums w-12 text-center">{t('timeLeft', { s: hud.timeLeft })}</div>
        <div className="px-2 py-1 rounded-lg bg-black/40 text-white text-xs font-bold flex items-center gap-1" aria-label={t('wind')}>
          {windSpeed < 0.01 ? t('calm') : <><span style={{ display: 'inline-block', transform: `rotate(${windDeg}deg)` }}>➜</span>🚩</>}
        </div>
      </div>
      <div className="flex-1 min-h-0 relative">
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full touch-none" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
        {loading && <div className="absolute inset-0 flex items-center justify-center text-white/60 text-sm">{t('loading')}</div>}
        {note && <div role="status" className="absolute top-3 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-black/60 text-white font-black text-sm">{note}</div>}
        {phase === 'ready' && !help && <div className="absolute bottom-24 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-black/50 text-white/90 text-xs text-center max-w-[85%]">{t('tapToStart')}</div>}
        {lookUp && (
          <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'radial-gradient(circle, #ffffff 0%, #fff3c4 45%, rgba(255,240,200,0.9) 100%)', backdropFilter: 'blur(12px)' }}>
            <p className="text-black/70 font-bold text-sm px-6 text-center">{t('lookUpLine')}</p>
          </div>
        )}
        {/* the bow: bends as it is drawn */}
        <svg viewBox="0 0 200 60" className="absolute bottom-2 left-1/2 -translate-x-1/2 w-56 pointer-events-none" aria-hidden="true">
          <path d={`M10 50 Q100 ${8 + hud.draw * 6} 190 50`} stroke="#8b5a2b" strokeWidth="7" fill="none" strokeLinecap="round" />
          <path d={`M10 50 L100 ${50 + hud.draw * 9} L190 50`} stroke="#f5f0e1" strokeWidth="1.5" fill="none" />
          {hud.draw > 0 && <line x1="100" y1={50 + hud.draw * 9} x2="100" y2={10} stroke={hud.draw >= 1 ? '#ffd54a' : '#f5e6c4'} strokeWidth="3" />}
        </svg>
        <button onClick={() => { setLookUp(true); window.setTimeout(() => setLookUp(false), 1200); }} className="absolute bottom-3 right-3 px-3 py-2 rounded-xl bg-black/40 text-white text-xs font-bold">☀️ {t('lookUp')}</button>
      </div>

      {help && (
        <div role="dialog" aria-modal="true" className="absolute inset-0 z-20 bg-black/70 flex items-end sm:items-center justify-center">
          <div className="w-full max-w-sm bg-[#1a140c] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5">
            <p className="text-white font-black text-lg mb-2">{t('title')} 🏹</p>
            {['help1', 'help2', 'help3', 'help4', 'help5'].map((k) => <p key={k} className="text-white/75 text-sm mb-1.5">• {t(k)}</p>)}
            <button onClick={() => { setHelp(false); try { localStorage.setItem(HELP_KEY, '1'); } catch { /* ignore */ } }} className="w-full mt-3 py-3 rounded-2xl bg-amber-300 text-black font-black">{t('gotIt')}</button>
          </div>
        </div>
      )}

      {phase === 'result' && result && (
        <div role="dialog" aria-modal="true" className="absolute inset-0 z-20 bg-black/60 flex items-end sm:items-center justify-center">
          <div className="w-full max-w-sm bg-[#1a140c] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 text-center">
            <p className="text-white font-black text-xl">{result.won ? t('won') : t('lost')}</p>
            <div className="flex justify-center gap-1 my-2">
              {[1, 2, 3].map((s) => <Star key={s} className={`w-8 h-8 ${s <= result.stars ? 'text-amber-300 fill-amber-300' : 'text-white/20'}`} />)}
            </div>
            <p className="text-white/80 text-sm">{result.hits.map((h) => t(`hit_${h.hit}`)).join(' · ') || t('hit_miss')}</p>
            {!result.won && <p className="text-white/60 text-xs mt-1">{t('lostLine')}</p>}
            <p className="text-white font-bold mt-2">{t('score', { n: fmt(result.score) })}</p>
            {scorePlay.coinsAwarded ? <p className="text-lime-300 text-xs font-bold mt-1">{t('coins', { n: scorePlay.coinsAwarded })}</p> : null}
            <div className="grid grid-cols-2 gap-2 mt-4">
              <button onClick={() => { setPhase('ready'); shots.current = []; marks.current = []; arrowsLeft.current = level.arrows; setResult(null); }} className="py-3 rounded-2xl bg-white/10 text-white font-bold">{t('replay')}</button>
              {result.won && nextOpen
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
  const playing = Number(params.get('level')) || 0;
  const reload = useCallback(() => { loadAll().then(setAll); }, []);
  useEffect(() => { reload(); }, [reload]);
  const play = (n: number) => nav.openLevel({ level: String(n) });
  const { t } = useTeerT();

  return (
    <div className="h-[100dvh] bg-[#140f08] flex flex-col overflow-hidden">
      {playing > 0 ? (
        <Range key={playing} levelNo={playing} all={all} onSaved={reload} onMap={() => nav.toMap()} onNext={() => play(playing + 1)} />
      ) : (
        <>
          <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
            <button onClick={nav.exit} aria-label={t('back')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <div className="text-center">
              <p className="text-white font-black text-lg">{t('title')} 🏹</p>
              <p className="text-white/50 text-[11px]">{t('tagline')}</p>
            </div>
            <button onClick={() => navigate('/games/leaderboard')} aria-label={t('board')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Trophy className="w-4 h-4 text-white" /></button>
          </div>
          <LevelMap all={all} onPlay={play} />
        </>
      )}
    </div>
  );
}
