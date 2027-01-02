/**
 * Sanatana Dharma round 4: the 3D Kurukshetra scene above the verses. Drag
 * to look around; it turns slowly by itself until touched (not at all when
 * the phone asks for less motion). Loaded only when opened. If WebGL fails,
 * onFail switches the reader to the flat drawing.
 */
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { setupRenderer, type Tier } from '../../lib/look3d/base';
import { createChariotScene, type ChariotScene } from '../../lib/dharma/chariot3d';
import { reducedMotion } from '../../lib/threeD';
import type { GitaSpeaker } from '../../lib/dharma/gita/types';

export default function GitaChariot3D({ speaker, chapter, verse, label, onFail }: {
  speaker: GitaSpeaker;
  chapter: number;
  verse: number;
  label: string;
  onFail: () => void;
}) {
  const box = useRef<HTMLDivElement | null>(null);
  const model = useRef<ChariotScene | null>(null);
  const fail = useRef(onFail);
  fail.current = onFail;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const tier: Tier = window.innerWidth < 700 ? 'medium' : 'high';
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch { fail.current(); return; }
    setupRenderer(renderer, { tier, shadows: false, exposure: 1.1 });
    el.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:pan-y';
    const world = createChariotScene();
    model.current = world;
    const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 300);
    const calm = reducedMotion();
    let yaw = 0.9;
    let pitch = 0.22;
    const dist = 9.5;
    let touched = calm;
    const size = () => {
      const w = Math.max(1, el.clientWidth);
      const h = Math.max(1, el.clientHeight);
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.fov = w < h ? 58 : 45;
      cam.updateProjectionMatrix();
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);

    let drag: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => { drag = { x: e.clientX, y: e.clientY }; };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      yaw -= (e.clientX - drag.x) * 0.008;
      pitch = Math.max(0.05, Math.min(0.9, pitch + (e.clientY - drag.y) * 0.004));
      drag = { x: e.clientX, y: e.clientY };
      touched = true;
    };
    const up = () => { drag = null; };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') { yaw += 0.15; touched = true; }
      else if (e.key === 'ArrowRight') { yaw -= 0.15; touched = true; }
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    el.addEventListener('keydown', key);

    let frame = 0;
    let last = 0;
    const loop = (ms: number) => {
      frame = requestAnimationFrame(loop);
      if (document.visibilityState !== 'visible') { last = 0; return; }
      const t = ms / 1000;
      const dt = last ? Math.min(0.05, t - last) : 0;
      last = t;
      if (!touched) yaw += dt * 0.05;
      world.tick(t, dt, calm);
      const l = world.look;
      cam.position.set(l.x + Math.sin(yaw) * Math.cos(pitch) * dist, l.y + Math.sin(pitch) * dist, l.z + Math.cos(yaw) * Math.cos(pitch) * dist);
      cam.lookAt(l);
      renderer.render(world.scene, cam);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      el.removeEventListener('keydown', key);
      world.dispose();
      model.current = null;
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, []);

  useEffect(() => { model.current?.setMoment(speaker, chapter, verse); }, [speaker, chapter, verse]);

  return <div ref={box} tabIndex={0} role="img" aria-label={label} className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-amber-300" />;
}
