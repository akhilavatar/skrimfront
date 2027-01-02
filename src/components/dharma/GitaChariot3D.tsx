/**
 * Sanatana Dharma round 4, made realistic in Speaking Krishna round 2: the
 * 3D Kurukshetra scene above the verses. Drag to look around; it turns
 * by itself along a shot list (round 4) until touched (cuts instead of glides when the phone asks for less
 * motion). Loaded only when opened.
 *
 * Best phones and laptops get soft shadows, sun rays, bloom and the film
 * finish; Normal phones get shadows and the grade at up to 30 frames a
 * second. A speed check in the first seconds steps Best down to Normal, and
 * Normal down to the flat drawing (remembered for next time). Drawing stops
 * while the scene is off screen or the app is hidden. If WebGL fails,
 * onFail switches the reader to the flat drawing.
 */
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { setupRenderer, SpeedCheck, rememberSlow, tierFor, type Tier } from '../../lib/look3d/base';
import { createChariotScene, type ChariotScene, type SceneTier } from '../../lib/dharma/chariot3d';
import { createKuruPost, type KuruPost } from '../../lib/dharma/kuru/post';
import { loadGitaCast } from '../../lib/dharma/kuru/loader';
import { placeCast } from '../../lib/dharma/kuru/cast';
import { shotFor, shotKind, type ShotKind } from '../../lib/dharma/kuru/shots';
import { onSpeaking } from '../../lib/dharma/speakingBus';
import { reducedMotion } from '../../lib/threeD';
import type { GitaSpeaker } from '../../lib/dharma/gita/types';

const GAME = 'gita';

/** Best for big screens, Normal for phones, lowered if it was too slow here before. */
export function gitaTier(width: number, cores: number): SceneTier {
  const asked: Tier = width >= 700 && cores >= 4 ? 'high' : 'medium';
  const t = tierFor(GAME, asked, true);
  return t === 'high' ? 'high' : 'medium';
}

export default function GitaChariot3D({ speaker, chapter, verse, label, onFail }: {
  speaker: GitaSpeaker;
  chapter: number;
  verse: number;
  label: string;
  onFail: () => void;
}) {
  const box = useRef<HTMLDivElement | null>(null);
  const model = useRef<ChariotScene | null>(null);
  const moment = useRef({ speaker, chapter, verse });
  moment.current = { speaker, chapter, verse };
  const fail = useRef(onFail);
  fail.current = onFail;
  /** Loading the figures: null before, 0..1 while, 'done' or 'off' (stand-ins stay). */
  const [cast, setCast] = useState<number | 'done' | 'off' | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    // A phone that was too slow for Normal last time goes straight to the flat drawing.
    if (tierFor(GAME, 'medium', true) === 'low') { fail.current(); return; }
    let tier: SceneTier = gitaTier(window.innerWidth, navigator.hardwareConcurrency || 4);
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); } catch { fail.current(); return; }
    setupRenderer(renderer, { tier, shadows: true, exposure: 1.0 });
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 0.62;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:pan-y';
    let world: ChariotScene;
    try { world = createChariotScene(renderer, tier); } catch { renderer.dispose(); renderer.domElement.remove(); fail.current(); return; }
    model.current = world;
    const cam = new THREE.PerspectiveCamera(45, 1, 0.2, 1200);
    let post: KuruPost = createKuruPost(renderer, world.scene, cam, tier, world.sunDir);
    let alive = true;
    // Round 3: the Blender-made Krishna, Arjuna and horses (about half a megabyte, kept on the phone).
    if (renderer.capabilities.isWebGL2) {
      setCast(0);
      loadGitaCast((f) => { if (alive) setCast(f); })
        .then((gltf) => {
          if (!alive) return;
          world.setCast(placeCast(gltf, world.chariot, { high: tier === 'high', shadows: renderer.shadowMap.enabled }));
          setCast('done');
        })
        .catch(() => { if (alive) setCast('off'); });
    } else {
      setCast('off');
    }
    const calm = reducedMotion();
    let yaw = 0.9;
    let pitch = 0.18;
    const dist = 9.5;
    // Round 4: the camera follows a shot list until you drag; 15 seconds after your last drag it goes back.
    let lastTouch = -1e9;
    let shot: ShotKind | null = null;
    let shotStart = 0;
    const kHead = new THREE.Vector3();
    const aHead = new THREE.Vector3();
    const camLook = new THREE.Vector3(0, 2.2, 1.2);
    const off = onSpeaking((now) => world.setVoice(now));
    const size = () => {
      const w = Math.max(1, el.clientWidth);
      const h = Math.max(1, el.clientHeight);
      renderer.setSize(w, h, false);
      post.setSize(w, h);
      cam.aspect = w / h;
      cam.fov = w < h ? 58 : 45;
      cam.updateProjectionMatrix();
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);
    let visible = true;
    const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((e) => { visible = e.some((x) => x.isIntersecting); }) : null;
    io?.observe(el);

    let drag: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => { drag = { x: e.clientX, y: e.clientY }; };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      yaw -= (e.clientX - drag.x) * 0.008;
      pitch = Math.max(0.04, Math.min(0.9, pitch + (e.clientY - drag.y) * 0.004));
      drag = { x: e.clientX, y: e.clientY };
      touch();
    };
    const up = () => { drag = null; };
    const touch = () => {
      if (performance.now() - lastTouch > 15000) {
        // Start the free view from where the film camera is.
        const d = cam.position.clone().sub(world.look);
        yaw = Math.atan2(d.x, d.z);
        pitch = Math.max(0.04, Math.min(0.9, Math.asin(Math.min(1, Math.max(-1, d.y / Math.max(0.01, d.length()))))));
      }
      lastTouch = performance.now();
      shot = null;
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') { touch(); yaw += 0.15; }
      else if (e.key === 'ArrowRight') { touch(); yaw -= 0.15; }
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    el.addEventListener('keydown', key);

    let speed = new SpeedCheck(tier === 'high' ? 40 : 22, 3);
    let frame = 0;
    let last = 0;
    let drawn = 0;
    const loop = (ms: number) => {
      frame = requestAnimationFrame(loop);
      if (document.visibilityState !== 'visible' || !visible) { last = 0; return; }
      const t = ms / 1000;
      // Normal phones draw at most 30 frames a second (saves battery).
      if (tier === 'medium' && ms - drawn < 31) return;
      drawn = ms;
      const dt = last ? Math.min(0.05, t - last) : 0;
      last = t;
      world.tick(t, dt, calm);
      const free = performance.now() - lastTouch < 15000;
      if (free) {
        const l = world.look;
        cam.position.set(l.x + Math.sin(yaw) * Math.cos(pitch) * dist, l.y + Math.sin(pitch) * dist, l.z + Math.cos(yaw) * Math.cos(pitch) * dist);
        camLook.copy(l);
        cam.lookAt(camLook);
        post.setFocus(0, 0);
      } else {
        const m = moment.current;
        const kind = shotKind(m.speaker, m.chapter, m.verse);
        const cut = kind !== shot;
        if (cut) { shot = kind; shotStart = t; }
        world.heads(kHead, aHead);
        const s = shotFor(kind, t - shotStart, kHead, aHead, el.clientWidth < el.clientHeight);
        // Glide between shots; cut straight away when the phone asks for less motion.
        const k = cut && (calm || dt === 0) ? 1 : Math.min(1, dt * (cut ? 0.8 : 1.6));
        cam.position.lerp(s.pos, calm ? 1 : k);
        camLook.lerp(s.look, calm ? 1 : k);
        cam.fov += (s.fov - cam.fov) * (calm ? 1 : k);
        cam.updateProjectionMatrix();
        cam.lookAt(camLook);
        post.setFocus(cam.position.distanceTo(s.look), s.blur);
      }
      world.setViewer(cam.position);
      // The universal form: the light pours stronger through the dust.
      post.setRays(moment.current.chapter === 11 ? 1 : 0.7);
      post.render(t);
      if (speed.frame(performance.now())) {
        rememberSlow(GAME, tier);
        if (tier === 'high') {
          // Step down to Normal: lighter finish, smaller shadows, fewer pixels.
          tier = 'medium';
          post.dispose();
          renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
          post = createKuruPost(renderer, world.scene, cam, tier, world.sunDir);
          size();
          speed = new SpeedCheck(22, 3);
        } else {
          fail.current();
        }
      }
    };
    frame = requestAnimationFrame(loop);
    return () => {
      alive = false;
      off();
      cancelAnimationFrame(frame);
      ro.disconnect();
      io?.disconnect();
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      el.removeEventListener('keydown', key);
      post.dispose();
      world.dispose();
      model.current = null;
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, []);

  useEffect(() => { model.current?.setMoment(speaker, chapter, verse); }, [speaker, chapter, verse]);

  return (
    <>
      <div ref={box} tabIndex={0} role="img" aria-label={label} className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-amber-300" />
      {typeof cast === 'number' && (
        <div role="status" className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-full bg-black/50 px-3 py-1 text-[11px] text-white/80">
          <span className="h-1 w-16 overflow-hidden rounded-full bg-white/20"><span className="block h-full bg-amber-300 transition-all" style={{ width: `${Math.round(cast * 100)}%` }} /></span>
          Bringing Krishna and Arjuna…
        </div>
      )}
    </>
  );
}
