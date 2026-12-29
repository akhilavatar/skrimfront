/**
 * Vikram aur Betaal — the night scene in 3D, for good phones (Medium and High
 * pictures). The same 4:3 rounded box as BetaalScene; the three.js code is a
 * separate download (render3d.ts is imported only when this shows), so the
 * game's first load stays small.
 *
 * - Draws only while the box is on screen and the page is visible.
 * - On Automatic, a 3-second speed check switches effects off one by one when
 *   the phone is slow, remembers the result, and falls back to the SVG scene
 *   when nothing is left to switch off.
 * - Any WebGL trouble (no WebGL, a shader that fails, a lost context) calls
 *   onFallback() once: the parent then shows the SVG scene.
 * - Betaal's words are drawn over the picture as plain HTML (sharp text, any language).
 * - ?btdebug=1 shows frames a second, draw calls, triangles and the picture level.
 */
import { useEffect, useRef, useState } from 'react';
import type { SceneLook, SceneMood } from './BetaalScene';
import { speedCheck } from '../../lib/awaaz/hqSteps';
import { autoAfterSlow, loadPicture, PICTURE_CHECK, savePictureAuto, stepsAfterCheck, type Picture } from '../../lib/betaal/picture';
import { useBetaalT } from '../../lib/betaal/i18n';
import type { Scene3D } from '../../lib/betaal/render3d';

export interface BetaalScene3DProps {
  /** 'walk' (Vikram carries Betaal), 'right' (Betaal stays, sparkles), 'wrong' (he laughs and flies back to the tree). */
  mood: SceneMood;
  /** Lantern and robe colours and Betaal's face, as in BetaalScene. */
  look?: SceneLook;
  /** True while the riddle is being read: the camera slowly pushes in. */
  reading?: boolean;
  /** pickPicture()'s answer for this phone; 'simple' calls onFallback straight away. */
  picked: Picture;
  /** Betaal's words, in a speech bubble over the picture (nothing when empty). */
  bubble?: string | null;
  /** Called once when the 3D scene can't be drawn here: show <BetaalScene> instead. */
  onFallback: () => void;
}

const SKY = 'linear-gradient(180deg, #0b1030 0%, #24306a 70%, #3b3f7a 100%)';

export function BetaalScene3D({ mood, look, reading = false, picked, bubble, onFallback }: BetaalScene3DProps) {
  const { t } = useBetaalT();
  const box = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<Scene3D | null>(null);
  const [ready, setReady] = useState(false);
  const [dbg, setDbg] = useState('');
  // the latest props, read by the drawing loop without restarting it
  const live = useRef({ mood, reading, look: look ?? {} });
  live.current = { mood, reading, look: look ?? {} };
  const fallbackRef = useRef(onFallback);
  fallbackRef.current = onFallback;
  const failed = useRef(false);

  useEffect(() => {
    const fail = () => { if (failed.current) return; failed.current = true; fallbackRef.current(); };
    if (picked === 'simple') { fail(); return; }
    const outer = box.current, host = holder.current;
    if (!outer || !host) return;
    const debug = new URLSearchParams(window.location.search).get('btdebug') === '1';
    let cancelled = false, raf = 0, last = 0, onScreen = true;
    let scene: Scene3D | null = null;

    // a fresh canvas each time, so a context that was let go is never reused
    const canvas = document.createElement('canvas');
    canvas.className = 'absolute inset-0 h-full w-full';
    canvas.style.display = 'block';
    host.appendChild(canvas);

    // the speed check runs only on Automatic; the first frames are skipped (shaders being built)
    const check = { frames: 0, secs: 0, skip: PICTURE_CHECK.warmup, done: loadPicture() !== 'auto' };
    const dbgCount = { frames: 0, secs: 0 };

    const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
    const running = () => !cancelled && !!scene && onScreen && document.visibilityState === 'visible';
    const loop = (now: number) => {
      raf = 0;
      if (!running() || !scene) { last = 0; return; }
      const dt = last ? (now - last) / 1000 : 0;
      last = now;
      const s = scene;
      s.setMood(live.current.mood);
      s.setReading(live.current.reading);
      try { s.frame(dt); } catch { stop(); fail(); return; }

      // a frame longer than half a second is a hitch (another app, a tab switch), not the phone's speed
      if (!check.done && dt > 0 && dt < 0.5) {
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
              // any slow check starts the next visit at Medium; nothing left to switch off means Simple
              savePictureAuto(autoAfterSlow(ranOut));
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

    import('../../lib/betaal/render3d').then((m) => {
      if (cancelled) return;
      try {
        scene = m.create3D(canvas, { quality: picked, look: live.current.look });
      } catch { fail(); return; }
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
  }, [picked]);

  // a new lantern, robe or face from the puzzle path
  const lantern = look?.lantern, robe = look?.robe, face = look?.face;
  useEffect(() => { sceneRef.current?.setLook({ lantern, robe, face }); }, [lantern, robe, face, ready]);

  return (
    <div ref={box} className="relative w-full overflow-hidden rounded-3xl" style={{ aspectRatio: '4 / 3', background: SKY }}>
      <style>{`
        @keyframes bt3-ha { 0% { opacity: 0; transform: translateY(0) } 30% { opacity: 1 } 100% { opacity: 0; transform: translateY(-24px) } }
        @media (prefers-reduced-motion: reduce) { .bt3-ha { display: none } }
      `}</style>
      <div ref={holder} className="absolute inset-0" role="img" aria-label={t('scene3dLabel')}
        style={{ opacity: ready ? 1 : 0, transition: 'opacity 0.4s ease-out' }} />
      {/* Betaal laughs as he flies back to the tree */}
      {mood === 'wrong' && (
        <div className="pointer-events-none absolute inset-0 text-[13px] font-bold text-[#e8f0ff]" aria-hidden="true">
          <span className="bt3-ha absolute" style={{ left: '58%', top: '38%', animation: 'bt3-ha 1.4s ease-out 0.4s both' }}>ha</span>
          <span className="bt3-ha absolute" style={{ left: '66%', top: '31%', animation: 'bt3-ha 1.4s ease-out 0.8s both' }}>ha</span>
          <span className="bt3-ha absolute" style={{ left: '74%', top: '26%', animation: 'bt3-ha 1.4s ease-out 1.2s both' }}>ha!</span>
        </div>
      )}
      {bubble ? (
        <div className="pointer-events-none absolute left-1/2 top-3 max-w-[82%] -translate-x-1/2 rounded-2xl bg-white/90 px-3 py-2 text-center text-sm font-medium leading-snug text-slate-900 shadow-lg" aria-live="polite">
          {bubble}
          <span className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-white/90" aria-hidden="true" />
        </div>
      ) : null}
      {dbg && (
        <div className="pointer-events-none absolute bottom-1 left-1 rounded bg-black/60 px-1.5 py-0.5 font-mono text-[10px] text-white">{dbg}</div>
      )}
    </div>
  );
}
