/**
 * UPI Scam Buster — the 3D picture (round 6): the room, the desk and the phone
 * in a hand, drawn with three.js behind the answer buttons. The three.js code is
 * a separate download (render3d.ts is imported only when this shows).
 *
 * - Draws only while it is on screen and the page is visible.
 * - A 3-second speed check switches the heaviest effect off, one at a time,
 *   when the phone is slow; with nothing left, onFallback() puts the painted
 *   picture back for this visit.
 * - Any WebGL trouble (no WebGL, a shader that fails, a lost context) also
 *   calls onFallback() once.
 * - ?scamdebug=1 shows frames a second, draw calls, triangles and the effects on.
 */
import { useEffect, useRef, useState } from 'react';
import { speedCheck } from '../../lib/awaaz/hqSteps';
import { PICTURE_CHECK } from '../../lib/betaal/picture';
import { stepsAfterCheck } from '../../lib/betaal/pictureRules';
import type { PhoneView } from '../../lib/scam/draw';
import type { World } from '../../lib/scam/theme';
import type { Pose, ScamScene3D as Scene } from '../../lib/scam/render3d';
import type { Prop } from '../../lib/scam/scene2d';

export interface ScamScene3DProps {
  picked: 'medium' | 'high';
  world: number;
  view: PhoneView | null;
  theme: World;
  big: boolean;
  pose: Pose;
  label: string;
  /** the desk item picked with shield points (round 9) */
  deskProp?: Prop;
  /** Settings > Less movement (round 10): no sway, no fly-off, no shake */
  still?: boolean;
  onFallback: () => void;
}

export function ScamScene3D({ picked, world, view, theme, big, pose, label, deskProp, still, onFallback }: ScamScene3DProps) {
  const box = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<Scene | null>(null);
  const [ready, setReady] = useState(false);
  const [dbg, setDbg] = useState('');
  const live = useRef({ pose });
  live.current = { pose };
  const fallbackRef = useRef(onFallback);
  fallbackRef.current = onFallback;
  const failed = useRef(false);

  useEffect(() => {
    const fail = () => { if (failed.current) return; failed.current = true; fallbackRef.current(); };
    const outer = box.current;
    if (!outer) return;
    const debug = new URLSearchParams(window.location.search).get('scamdebug') === '1';
    let cancelled = false, raf = 0, last = 0, onScreen = true;
    let scene: Scene | null = null;
    const canvas = document.createElement('canvas');
    canvas.className = 'absolute inset-0 h-full w-full';
    canvas.style.display = 'block';
    outer.appendChild(canvas);

    const check = { frames: 0, secs: 0, skip: PICTURE_CHECK.warmup, done: false };
    const dbgCount = { frames: 0, secs: 0 };
    const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
    const running = () => !cancelled && !!scene && onScreen && document.visibilityState === 'visible';
    const loop = (now: number) => {
      raf = 0;
      if (!running() || !scene) { last = 0; return; }
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      const s = scene;
      s.setPose(live.current.pose);
      try { s.frame(dt); } catch { stop(); fail(); return; }
      if (!check.done && dt > 0 && dt < 0.1) {
        if (check.skip > 0) check.skip -= 1;
        else {
          check.frames += 1; check.secs += dt;
          if (check.secs >= PICTURE_CHECK.seconds) {
            const res = speedCheck(check.frames, check.secs, PICTURE_CHECK.minFps);
            const steps = res ? stepsAfterCheck(res.fps, PICTURE_CHECK.minFps, PICTURE_CHECK.veryLow) : 0;
            if (!steps) check.done = true;
            else {
              let ranOut = false;
              for (let i = 0; i < steps && !ranOut; i++) ranOut = s.lighter() === null;
              if (ranOut) { stop(); fail(); return; }
              check.frames = 0; check.secs = 0; check.skip = 3;
            }
          }
        }
      }
      if (debug && dt > 0) {
        dbgCount.frames += 1; dbgCount.secs += dt;
        if (dbgCount.secs >= 0.5) {
          const st = s.stats();
          setDbg(`${Math.round(dbgCount.frames / dbgCount.secs)} fps · ${st.calls} draws · ${Math.round(st.triangles / 1000)}k tris · ${st.picture} · ${st.effects.join('+')}`);
          dbgCount.frames = 0; dbgCount.secs = 0;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    const kick = () => { if (!raf && running()) { last = 0; raf = requestAnimationFrame(loop); } };
    const onLost = () => { stop(); fail(); };
    canvas.addEventListener('webglcontextlost', onLost);
    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((es) => { onScreen = es.some((e) => e.isIntersecting); if (onScreen) kick(); })
      : null;
    io?.observe(outer);
    const onVis = () => kick();
    document.addEventListener('visibilitychange', onVis);
    const sizeNow = () => { const r = outer.getBoundingClientRect(); scene?.resize(r.width, r.height); };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sizeNow) : null;
    ro?.observe(outer);

    import('../../lib/scam/render3d').then((m) => {
      if (cancelled) return;
      try { scene = m.create3D(canvas, { quality: picked, world, deskProp, still }); } catch { fail(); return; }
      sceneRef.current = scene;
      sizeNow();
      setReady(true);
      kick();
    }).catch(() => { if (!cancelled) fail(); });

    return () => {
      cancelled = true; stop();
      io?.disconnect(); ro?.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      canvas.removeEventListener('webglcontextlost', onLost);
      try { scene?.dispose(); } catch { /* already gone */ }
      sceneRef.current = null;
      canvas.remove();
      setReady(false);
    };
  }, [picked, world, deskProp, still]);

  // a new message (or clues marked on it) goes onto the phone's screen
  useEffect(() => { if (view) sceneRef.current?.setView(view, theme, big); }, [view, theme, big, ready]);

  return (
    <div ref={box} role="img" aria-label={label} className="absolute inset-0 overflow-hidden rounded-3xl"
      style={{ opacity: ready ? 1 : 0, transition: 'opacity 0.4s ease-out' }}>
      {dbg && <div className="pointer-events-none absolute bottom-1 left-1 z-10 rounded bg-black/60 px-1.5 py-0.5 font-mono text-[10px] text-white">{dbg}</div>}
    </div>
  );
}
