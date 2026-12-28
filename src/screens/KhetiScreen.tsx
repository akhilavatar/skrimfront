/**
 * Kheti Duniya — a farming world where you keep learning. A small Indian
 * village you walk around in, with your own plot of land. There are no levels,
 * no scores and no race: the people of the village teach you farming as you go.
 *
 * Walking: tap a place (or any tile) to walk there; on a computer the arrow
 * keys (or WASD) take one step, Enter goes into the place you stand at, + and -
 * zoom. The picture is 2.5D with Three.js (lib/kheti/render3d.ts, downloaded
 * only when used), or plain 2D where WebGL doesn't work or "Simple" is picked.
 *
 * The world is saved on this phone and on the server (lib/kheti/save.ts).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, Minus, Plus, Settings } from 'lucide-react';
import { useGameNav } from '../lib/gameNav';
import { useKhetiT } from '../lib/kheti/i18n';
import { findPath, spotCentre, spotNear, walkable, type Spot, type SpotId } from '../lib/kheti/map';
import { newWorld, type WorldState } from '../lib/kheti/state';
import { loadWorld, localWorld, saveWorld } from '../lib/kheti/save';
import { EMPTY_BED, hasWebGL, VILLAGE, type Renderer, type View } from '../lib/kheti/view';
import { create2D } from '../lib/kheti/render2d';
import { Btn, Sheet } from '../components/kheti/Sheet';

type Quality = 'auto' | 'low' | 'high';
const QKEY = 'kheti_quality';
const loadQuality = (): Quality => { try { const q = localStorage.getItem(QKEY); return q === 'low' || q === 'high' ? q : 'auto'; } catch { return 'auto'; } };

const STEP_MS = 220;

export default function KhetiScreen() {
  const nav = useGameNav();
  const { t } = useKhetiT();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const worldRef = useRef<WorldState>(localWorld() ?? newWorld());
  const [world, setWorld] = useState<WorldState>(worldRef.current);
  const [ready, setReady] = useState(false);
  const [quality, setQuality] = useState<Quality>(loadQuality);
  const [zoom, setZoom] = useState(6);
  const zoomRef = useRef(6);
  const [near, setNear] = useState<Spot | null>(null);
  const [open, setOpen] = useState<SpotId | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [label, setLabel] = useState<{ px: number; py: number } | null>(null);
  // walking: the tiles still to walk, and the float position between tiles
  const walkRef = useRef<{ x: number; y: number }[]>([]);
  const targetRef = useRef<{ x: number; y: number } | null>(null);
  const floatRef = useRef({ x: worldRef.current.pos.x, y: worldRef.current.pos.y });
  const stepStartRef = useRef(0);
  const openRef = useRef<SpotId | null>(null);
  openRef.current = open;

  /** Change the world, keep it, and redraw the parts of the screen that show it. */
  const update = useCallback((fn: (w: WorldState) => void, now = false) => {
    const w: WorldState = JSON.parse(JSON.stringify(worldRef.current));
    fn(w);
    worldRef.current = w;
    saveWorld(w, now);
    setWorld(w);
  }, []);

  // load the world (the server's copy may be newer than this phone's)
  useEffect(() => {
    let alive = true;
    void loadWorld().then((w) => {
      if (!alive) return;
      worldRef.current = w; setWorld(w);
      floatRef.current = { ...w.pos };
      setReady(true);
    });
    return () => { alive = false; };
  }, []);

  // the picture
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    let cancelled = false;
    const use2D = () => { if (!cancelled) rendererRef.current = create2D(cv); };
    if (quality !== 'low' && hasWebGL()) {
      import('../lib/kheti/render3d').then(({ create3D }) => {
        if (cancelled) return;
        try { rendererRef.current = create3D(cv, { quality: quality === 'high' ? 'high' : 'medium' }); } catch { use2D(); }
      }).catch(use2D);
    } else use2D();
    const onResize = () => rendererRef.current?.resize();
    window.addEventListener('resize', onResize);
    return () => { cancelled = true; window.removeEventListener('resize', onResize); rendererRef.current?.dispose(); rendererRef.current = null; };
  }, [quality]);

  const view = useCallback((): View => ({
    player: floatRef.current,
    target: targetRef.current,
    light: 1,
    rain: 0,
    zoom: zoomRef.current,
    plot: Array.from({ length: 24 }, () => EMPTY_BED),
    trials: Array.from({ length: 6 }, () => EMPTY_BED),
    selected: -1,
    palette: VILLAGE,
    people: [],
    pond: 0.5,
  }), []);

  // the loop: walk one tile every STEP_MS, then draw
  useEffect(() => {
    let raf = 0;
    let lastNear: string | null = null;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const w = worldRef.current;
      const path = walkRef.current;
      if (path.length) {
        if (!stepStartRef.current) stepStartRef.current = now;
        const k = Math.min(1, (now - stepStartRef.current) / STEP_MS);
        const next = path[0];
        floatRef.current = { x: w.pos.x + (next.x - w.pos.x) * k, y: w.pos.y + (next.y - w.pos.y) * k };
        if (k >= 1) {
          path.shift();
          worldRef.current = { ...w, pos: { ...next } };
          stepStartRef.current = path.length ? now : 0;
          if (!path.length) { targetRef.current = null; saveWorld(worldRef.current); setWorld(worldRef.current); }
        }
      } else floatRef.current = { ...w.pos };
      const p = worldRef.current.pos;
      const s = path.length ? null : spotNear(p.x, p.y);
      if ((s?.id ?? null) !== lastNear) { lastNear = s?.id ?? null; setNear(s); }
      const r = rendererRef.current;
      if (!r) return;
      r.draw(view());
      if (s) { const c = spotCentre(s); const q = r.project(c.x, c.y, 1.6); setLabel((o) => (o && Math.abs(o.px - q.px) < 0.5 && Math.abs(o.py - q.py) < 0.5 ? o : q)); }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [view]);

  const walkTo = useCallback((to: { x: number; y: number }) => {
    const from = worldRef.current.pos;
    const path = findPath(from, to);
    walkRef.current = path;
    stepStartRef.current = 0;
    targetRef.current = path.length ? path[path.length - 1] : null;
  }, []);

  const onTap = (e: { clientX: number; clientY: number; currentTarget: HTMLCanvasElement }) => {
    const r = rendererRef.current;
    if (!r || openRef.current) return;
    const box = e.currentTarget.getBoundingClientRect();
    const tile = r.pick(e.clientX - box.left, e.clientY - box.top);
    if (tile) walkTo(tile);
  };

  // keyboard: arrows or WASD step, Enter goes in, + and - zoom
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (openRef.current || settingsOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const d: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
      const step = d[e.key];
      if (step) {
        e.preventDefault();
        if (walkRef.current.length) return;
        const p = worldRef.current.pos;
        const n = { x: p.x + step[0], y: p.y + step[1] };
        if (walkable(n.x, n.y)) { walkRef.current = [n]; stepStartRef.current = 0; }
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') { const s = spotNear(worldRef.current.pos.x, worldRef.current.pos.y); if (s) { e.preventDefault(); setOpen(s.id); } }
      if (e.key === '+' || e.key === '=') changeZoom(-1);
      if (e.key === '-') changeZoom(1);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  const changeZoom = (d: number) => { const z = Math.max(4, Math.min(11, zoomRef.current + d)); zoomRef.current = z; setZoom(z); };
  const pickQuality = (q: Quality) => { try { localStorage.setItem(QKEY, q); } catch { /* ignore */ } setQuality(q); };

  return (
    <div className="fixed inset-0 bg-[#0b0f0a] text-white flex flex-col select-none">
      <header className="flex items-center gap-2 px-3 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2 z-10">
        <button onClick={nav.exit} aria-label={t('back')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5" /></button>
        <div className="flex-1 min-w-0">
          <h1 className="font-bold leading-tight">🌾 {t('title')}</h1>
          <p className="text-xs text-white/60 truncate">{t('tagline')}</p>
        </div>
        <button onClick={() => setSettingsOpen(true)} aria-label={t('settings')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Settings className="w-5 h-5" /></button>
      </header>

      <div className="relative flex-1 min-h-0">
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full touch-none" onPointerUp={onTap} aria-label={t('walkHint')} />
        {!ready && <div className="absolute inset-0 flex items-center justify-center text-white/70 text-sm">{t('loading')}</div>}
        {near && label && !open && (
          <div className="absolute pointer-events-none -translate-x-1/2 -translate-y-full px-2.5 py-1 rounded-full bg-black/70 text-xs font-semibold whitespace-nowrap" style={{ left: label.px, top: label.py }}>
            {near.emoji} {t(`spot_${near.id}`)}
          </div>
        )}
        <div className="absolute right-3 top-3 flex flex-col gap-2">
          <button onClick={() => changeZoom(-1)} aria-label="Zoom in" className="w-10 h-10 rounded-full bg-black/50 flex items-center justify-center" disabled={zoom <= 4}><Plus className="w-4 h-4" /></button>
          <button onClick={() => changeZoom(1)} aria-label="Zoom out" className="w-10 h-10 rounded-full bg-black/50 flex items-center justify-center" disabled={zoom >= 11}><Minus className="w-4 h-4" /></button>
        </div>
        {near && !open && (
          <div className="absolute left-1/2 -translate-x-1/2 bottom-[max(env(safe-area-inset-bottom),1rem)] flex items-center gap-3 px-4 py-3 rounded-2xl bg-black/75 border border-white/10">
            <span className="text-2xl" aria-hidden>{near.emoji}</span>
            <span className="font-semibold">{t(`spot_${near.id}`)}</span>
            <Btn kind="main" onClick={() => setOpen(near.id)}>{t('goIn')}</Btn>
          </div>
        )}
      </div>

      <Sheet open={!!open} title={open ? t(`spot_${open}`) : ''} emoji={open ? near?.emoji : undefined} onClose={() => setOpen(null)}>
        {open && (
          <div className="space-y-3 text-sm text-white/80">
            <p>{t(`about_${open}`)}</p>
            <p className="text-white/50">{t('soon')}</p>
          </div>
        )}
      </Sheet>

      <Sheet open={settingsOpen} title={t('settings')} onClose={() => setSettingsOpen(false)}>
        <p className="text-sm text-white/70 mb-2">{t('quality')}</p>
        <div className="flex gap-2 flex-wrap">
          {(['auto', 'low', 'high'] as Quality[]).map((q) => (
            <Btn key={q} kind={quality === q ? 'main' : 'plain'} onClick={() => pickQuality(q)}>{t(`q_${q}`)}</Btn>
          ))}
        </div>
        <p className="text-xs text-white/50 mt-4">{t('walkHint')}</p>
      </Sheet>

      <Sheet open={ready && !world.welcomed} title={t('welcome_title')} emoji="👵🏽" onClose={() => update((w) => { w.welcomed = true; }, true)}>
        <p className="text-sm text-white/80 mb-4">{t('welcome_body')}</p>
        <Btn kind="main" onClick={() => update((w) => { w.welcomed = true; }, true)}>{t('welcome_go')}</Btn>
      </Sheet>
    </div>
  );
}
