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
 */
import React, { useEffect, useRef, useState } from 'react';

export interface SceneHandle<D> { update(d: D): void; dispose(): void }
export type SceneLoader<D> = () => Promise<{ create(canvas: HTMLCanvasElement, d: D): SceneHandle<D> }>;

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

export function prefers3D(): boolean {
  try { return localStorage.getItem(PREF_KEY) !== 'off'; } catch { return true; }
}
export function setPrefers3D(on: boolean): void {
  try { localStorage.setItem(PREF_KEY, on ? 'on' : 'off'); } catch { /* storage blocked */ }
}

export function Scene3D<D>({ load, data, fallback, label, height = 300 }: { load: SceneLoader<D>; data: D; fallback: React.ReactNode; label: string; height?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handle = useRef<SceneHandle<D> | null>(null);
  const [able] = useState(can3D);
  const [want, setWant] = useState(prefers3D);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const show3D = able && want && !failed;
  const dataRef = useRef(data);
  dataRef.current = data;

  useEffect(() => {
    if (!show3D) return;
    const cv = canvasRef.current;
    if (!cv) return;
    let cancelled = false;
    setLoading(true);
    load()
      .then(({ create }) => {
        if (cancelled) return;
        handle.current = create(cv, dataRef.current);
        setLoading(false);
      })
      .catch(() => { if (!cancelled) { setLoading(false); setFailed(true); } });
    return () => { cancelled = true; handle.current?.dispose(); handle.current = null; };
  }, [show3D, load]);

  useEffect(() => {
    if (!handle.current) return;
    try { handle.current.update(data); } catch { setFailed(true); }
  }, [data]);

  const toggle = () => { const next = !want; setWant(next); setPrefers3D(next); };

  return (
    <div className="flex flex-col gap-1.5">
      {show3D ? (
        <div className="relative w-full rounded-2xl overflow-hidden border border-white/10 bg-[#070a1f]" style={{ height }}>
          <canvas ref={canvasRef} className="w-full h-full block touch-none" role="img" aria-label={label} />
          {loading && <p className="absolute inset-0 flex items-center justify-center text-xs text-white/60">Loading 3D…</p>}
        </div>
      ) : (
        fallback
      )}
      {able && !failed && (
        <button type="button" onClick={toggle} className="self-end min-h-9 px-3 rounded-full bg-white/5 text-[11px] font-bold text-white/70">
          {want ? '2D view' : '3D view'}
        </button>
      )}
    </div>
  );
}

export default Scene3D;
