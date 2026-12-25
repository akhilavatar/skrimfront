/**
 * Jyotish Mitra round 45 — one frame for the 3D views (tarot, Lo Shu grid,
 * Vastu house, Pancha Pakshi birds, KP Prashna wheel).
 *
 * Three.js is downloaded only when a 3D view is opened. The 3D view is
 * skipped, and the plain 2D view shown instead, when:
 *   - the phone asks for reduced motion,
 *   - the phone looks slow (2 or fewer cores, or 2 GB or less memory),
 *   - WebGL is missing, or the 3D code fails to load or draw,
 *   - the person taps "2D view" (remembered on this device).
 *
 * 3D round J1 adds, for every 3D view:
 *   - taps on 3D objects (`onPick`), passed to the scene as `ctx.pick`,
 *   - an optional list of real buttons under the view (`items`), so nobody
 *     has to hit a small 3D object, and screen readers get the same choices,
 *   - full screen and "reset view" buttons,
 *   - `prefKey` (each section remembers its own 2D/3D choice) and `bg`,
 *   - `t` for the button words in the reader's language.
 */
import React, { useEffect, useRef, useState } from 'react';

export interface SceneHandle<D> { update(d: D): void; dispose(): void; reset?(): void }
export interface SceneContext { pick(id: string): void }
export type SceneLoader<D> = () => Promise<{ create(canvas: HTMLCanvasElement, d: D, ctx: SceneContext): SceneHandle<D> }>;
export interface SceneItem { id: string; label: string; active?: boolean }

const PREF_KEY = 'skrim_jyotish_3d';

/** Whether this device should get 3D at all (motion, speed and WebGL). */
export function can3D(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
    const nav = navigator as Navigator & { deviceMemory?: number };
    if ((nav.hardwareConcurrency || 4) <= 2) return false;
    if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2) return false;
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Whether 3D is wanted. `dflt` is used when the person never chose (Skrim Rail starts flat). */
export function prefers3D(key = PREF_KEY, dflt = true): boolean {
  try {
    const v = localStorage.getItem(key);
    return v === null ? dflt : v !== 'off';
  } catch { return dflt; }
}
export function setPrefers3D(on: boolean, key = PREF_KEY): void {
  try { localStorage.setItem(key, on ? 'on' : 'off'); } catch { /* storage blocked */ }
}

export type Words = (key: string, english: string) => string;
const plain: Words = (_k, en) => en;

export function Scene3D<D>({
  load, data, fallback, label, height = 300, onPick, items, itemsLabel, prefKey = PREF_KEY, prefDefault = true, bg = '#070a1f', t = plain,
}: {
  load: SceneLoader<D>;
  data: D;
  fallback: React.ReactNode;
  label: string;
  height?: number;
  /** A 3D object (or one of `items`) was tapped. */
  onPick?: (id: string) => void;
  /** The same choices as real buttons under the 3D view. */
  items?: SceneItem[];
  itemsLabel?: string;
  prefKey?: string;
  prefDefault?: boolean;
  bg?: string;
  t?: Words;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handle = useRef<SceneHandle<D> | null>(null);
  const [able] = useState(can3D);
  const [want, setWant] = useState(() => prefers3D(prefKey, prefDefault));
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [full, setFull] = useState(false);
  const show3D = able && want && !failed;
  const dataRef = useRef(data);
  dataRef.current = data;
  const pickRef = useRef(onPick);
  pickRef.current = onPick;

  useEffect(() => {
    if (!show3D) return;
    const cv = canvasRef.current;
    if (!cv) return;
    let cancelled = false;
    setLoading(true);
    load()
      .then(({ create }) => {
        if (cancelled) return;
        handle.current = create(cv, dataRef.current, { pick: (id: string) => pickRef.current?.(id) });
        setLoading(false);
      })
      .catch(() => { if (!cancelled) { setLoading(false); setFailed(true); } });
    return () => { cancelled = true; handle.current?.dispose(); handle.current = null; };
  }, [show3D, load]);

  useEffect(() => {
    if (!handle.current) return;
    try { handle.current.update(data); } catch { setFailed(true); }
  }, [data]);

  // Close full screen with the Escape key.
  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setFull(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [full]);

  const toggle = () => { const next = !want; setWant(next); setPrefers3D(next, prefKey); };
  const over = 'min-h-9 px-3 rounded-full bg-black/40 text-[11px] font-bold text-white/80';

  return (
    <div className="flex flex-col gap-1.5">
      {show3D ? (
        <div
          className={full ? 'fixed inset-0 z-[80] flex flex-col' : 'relative w-full rounded-2xl overflow-hidden border border-white/10'}
          style={{ height: full ? undefined : height, background: bg }}
        >
          <canvas ref={canvasRef} className={`w-full ${full ? 'flex-1 min-h-0' : 'h-full'} block touch-none`} role="img" aria-label={label} />
          {loading && <p className="absolute inset-0 flex items-center justify-center text-xs text-white/60">{t('ui.3d.loading', 'Loading 3D…')}</p>}
          <div className={`absolute ${full ? 'top-3 right-3' : 'top-2 right-2'} flex gap-1.5`}>
            {!loading && handle.current?.reset && (
              <button type="button" onClick={() => handle.current?.reset?.()} className={over}>
                {t('ui.3d.reset', 'Reset view')}
              </button>
            )}
            <button type="button" onClick={() => setFull((f) => !f)} aria-pressed={full} className={over}>
              {full ? t('ui.3d.close_full', 'Close') : t('ui.3d.full', 'Full screen')}
            </button>
          </div>
          {full && items && items.length > 0 && <ItemButtons items={items} label={itemsLabel ?? label} onPick={onPick} dark />}
        </div>
      ) : (
        fallback
      )}
      {show3D && !full && items && items.length > 0 && <ItemButtons items={items} label={itemsLabel ?? label} onPick={onPick} />}
      {able && !failed && (
        <button type="button" onClick={toggle} className="self-end min-h-9 px-3 rounded-full bg-white/5 text-[11px] font-bold text-white/70">
          {want ? t('ui.3d.to_2d', '2D view') : t('ui.3d.to_3d', '3D view')}
        </button>
      )}
    </div>
  );
}

function ItemButtons({ items, label, onPick, dark }: { items: SceneItem[]; label: string; onPick?: (id: string) => void; dark?: boolean }) {
  return (
    <div role="group" aria-label={label} className={`flex flex-wrap gap-1.5 ${dark ? 'p-3 bg-black/50' : ''}`}>
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          onClick={() => onPick?.(it.id)}
          aria-pressed={it.active}
          className={`min-h-9 px-3 rounded-full text-[11px] font-bold border ${it.active ? 'bg-white/15 border-white/30 text-white' : 'bg-white/5 border-white/10 text-white/75'}`}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

export default Scene3D;
