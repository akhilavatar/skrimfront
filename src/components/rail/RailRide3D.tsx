/**
 * Skrim Rail live-map round 4 — the 3D ride: our train running along its line
 * past our own stations and made-up land. The screen says where the train is
 * (`place`, asked every frame); this draws it from one of four views:
 *
 *  window  from a seat, left or right     front  from the driver's place
 *  side    from beside the train          top    from above
 *
 * Drag to look round, pinch or scroll to move closer (side and top), arrow
 * keys and +/- from a keyboard. Loaded only when a ride is opened.
 */
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { setupRenderer, SpeedCheck, type Tier } from '../../lib/look3d/base';
import { PRESETS } from '../../lib/look3d/light';
import type { LonLat } from '../../lib/rail/geo';
import { createScenery, GROUND_Y, riversOn, type Station } from '../../lib/rail3d/scenery';
import { createSky, SKY, type RideLight } from '../../lib/rail3d/sky';
import { createStation, type StationModel } from '../../lib/rail3d/stationModel';
import { SECOND_TRACK, stationPlan } from '../../lib/rail3d/stationPlan';
import { TrackPath } from '../../lib/rail3d/track';
import { CAR_M, createTrain } from '../../lib/rail3d/trainModel';

export type RideView = 'left' | 'right' | 'front' | 'side' | 'top';

export interface RideStop { code: string; name: string; altNames?: string[]; km: number }
export interface RideFrame { km: number; /** seconds of the train's time since the last frame (0 when paused) */ dt: number; kmph: number }

const COACHES = 8;
const SEAT_CAR = 3;
const SEEN_M = 2300;
const FIRST = { left: { yaw: -0.12, pitch: -0.02 }, right: { yaw: 0.12, pitch: -0.02 }, front: { yaw: 0, pitch: -0.05 }, side: { yaw: 0.62, pitch: 0.17 }, top: { yaw: 0, pitch: 0 } };

export default function RailRide3D({ points, stops, kind, view, light, place, label, onFail }: {
  points: LonLat[];
  stops: RideStop[];
  kind: string | null;
  view: RideView;
  light: RideLight;
  /** Called every frame: where the train's middle is now. */
  place: (seconds: number) => RideFrame;
  label: string;
  onFail: () => void;
}) {
  const box = useRef<HTMLDivElement | null>(null);
  const now = useRef({ view, light, place, onFail });
  now.current = { view, light, place, onFail };

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let tier: Tier = window.innerWidth < 700 ? 'medium' : 'high';
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch { now.current.onFail(); return; }
    setupRenderer(renderer, { tier, shadows: false });
    el.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:none';

    // ---- the line, its stations and the land
    const plans = stops.map((s) => stationPlan(s));
    const track = new TrackPath(points, stops.map((s, i) => ({ m: s.km * 1000, half: plans[i].lengthM / 2 + 40 })));
    const sites: Station[] = stops.map((s, i) => ({ m: s.km * 1000, half: plans[i].lengthM / 2, big: plans[i].look !== 'plain' }));
    const rivers = riversOn(track, points, sites.map((s) => s.m));
    const scene = new THREE.Scene();
    const sky = createSky(2300);
    scene.add(sky.group);
    // The coast is on this line's south end: palms there, low hills further in.
    const south = points[0][1] < points[points.length - 1][1];
    const coastKm = south ? (stops.find((s) => s.code === 'SKBZA')?.km ?? 0) : 0;
    const scenery = createScenery(track, sites, rivers, { ahead: 5, behind: 3, detail: tier === 'high' ? 1 : 0.7, coastUntilM: coastKm * 1000 });
    scene.add(scenery.group);

    const groundGeo = new THREE.CircleGeometry(4000, 40).rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({ roughness: 1, depthWrite: false });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.renderOrder = -8;
    scene.add(ground);
    // far hills: one ragged ring that goes along with the train
    const hillGeo = (() => {
      const n = 180;
      const pos: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        const y = 26 + 22 * Math.sin(a * 5 + 1) + 16 * Math.sin(a * 11 + 2.2) + 9 * Math.sin(a * 23);
        pos.push(Math.sin(a) * 2150, GROUND_Y - 2, Math.cos(a) * 2150, Math.sin(a) * 2150, Math.max(3, y), Math.cos(a) * 2150);
        if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k, k - 1, k + 1); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      return g;
    })();
    const hillMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false, depthWrite: false });
    const hills = new THREE.Mesh(hillGeo, hillMat);
    hills.renderOrder = -9;
    scene.add(hills);

    const sun = new THREE.DirectionalLight();
    const fill = new THREE.HemisphereLight();
    scene.add(sun, sun.target, fill);
    const fog = new THREE.Fog('#ffffff', 200, 1500);
    scene.fog = fog;

    const train = createTrain(kind, COACHES);
    train.cars.forEach((c) => scene.add(c));
    // a train the other way, now and then
    const other = createTrain(kind === 'Passenger' ? 'Superfast' : 'Passenger', 6);
    other.cars.forEach((c) => scene.add(c));
    let otherM = -1e9;

    const standing = new Map<number, StationModel>();
    let lit: RideLight | null = null;
    const setLight = (l: RideLight) => {
      if (l === lit) return;
      lit = l;
      const p = PRESETS[l === 'day' ? 'morning' : l === 'sunset' ? 'golden' : 'night'];
      renderer.toneMappingExposure = p.exposure;
      sun.color.set(p.key[0]);
      sun.intensity = p.key[1] * (l === 'night' ? 1.5 : 1.15);
      sun.position.set(...p.key[2]).multiplyScalar(50);
      fill.color.set(p.fill[0]);
      fill.groundColor.set(p.fill[1]);
      fill.intensity = p.fill[2] * (l === 'night' ? 1.9 : 1.35);
      fog.color.set(SKY[l].horizon);
      fog.near = SKY[l].fogFrom;
      fog.far = SKY[l].fogTo;
      groundMat.color.set(SKY[l].ground);
      hillMat.color.set(SKY[l].horizon).lerp(new THREE.Color(l === 'night' ? '#0A1030' : l === 'sunset' ? '#7A5570' : '#7FA3B5'), 0.55);
      sky.set(l);
      const n = l === 'night' ? 1 : l === 'sunset' ? 0.55 : 0;
      train.setNight(n);
      other.setNight(n);
      scenery.setNight(n);
      standing.forEach((s) => s.setNight(n));
    };

    const putTrain = (cars: THREE.Group[], middle: number, side: number, way: 1 | -1, hide: number) => {
      const head = middle + way * ((cars.length / 2) * CAR_M);
      cars.forEach((c, i) => {
        const m = head - way * (i + 0.5) * CAR_M;
        const p = track.beside(m, side);
        c.position.set(p.x, 0, p.z);
        c.rotation.y = -track.heading(m) + (way === 1 ? 0 : Math.PI);
        c.visible = i !== hide;
      });
    };

    const cam = new THREE.PerspectiveCamera(60, 1, 0.3, 4600);
    const size = () => {
      const w = Math.max(1, el.clientWidth);
      const h = Math.max(1, el.clientHeight);
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.fov = w < h ? 70 : 56;
      cam.setViewOffset(w, h, 0, h * 0.13, w, h); // the controls cover the bottom, so the picture sits a little higher
      cam.updateProjectionMatrix();
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);

    // ---- looking round
    let shown: RideView | null = null;
    let yaw = 0;
    let pitch = 0;
    let zoom = 1;
    const turn = (dx: number, dy: number) => {
      yaw += dx * 0.0042 * (shown === 'side' ? -1.3 : -1);
      pitch += dy * 0.0036;
      if (shown === 'side') pitch = Math.max(0.02, Math.min(1.3, pitch));
      else if (shown !== 'top') { yaw = Math.max(-1.25, Math.min(1.25, yaw)); pitch = Math.max(-0.6, Math.min(0.5, pitch)); }
    };
    const near = (f: number) => { zoom = Math.max(0.45, Math.min(2.6, zoom * f)); };
    const fingers = new Map<number, { x: number; y: number }>();
    let gap = 0;
    const down = (e: PointerEvent) => { fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); gap = 0; el.setPointerCapture?.(e.pointerId); };
    const move = (e: PointerEvent) => {
      const f = fingers.get(e.pointerId);
      if (!f) return;
      if (fingers.size === 1) turn(e.clientX - f.x, e.clientY - f.y);
      f.x = e.clientX;
      f.y = e.clientY;
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()];
        const g = Math.hypot(a.x - b.x, a.y - b.y);
        if (gap > 0 && g > 0) near(gap / g);
        gap = g;
      }
    };
    const up = (e: PointerEvent) => { fingers.delete(e.pointerId); gap = 0; };
    const wheel = (e: WheelEvent) => { e.preventDefault(); near(e.deltaY > 0 ? 1.1 : 0.9); };
    const key = (e: KeyboardEvent) => {
      const by: Record<string, () => void> = { ArrowLeft: () => turn(30, 0), ArrowRight: () => turn(-30, 0), ArrowUp: () => turn(0, 24), ArrowDown: () => turn(0, -24), '+': () => near(0.88), '=': () => near(0.88), '-': () => near(1.12) };
      if (by[e.key]) { e.preventDefault(); by[e.key](); }
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('keydown', key);

    const speed = new SpeedCheck();
    const aim = new THREE.Vector3();
    let frame = 0;
    let last = 0;
    let before: number | null = null;
    const loop = (t: number) => {
      frame = requestAnimationFrame(loop);
      if (document.visibilityState !== 'visible') { last = 0; return; }
      const sec = last ? Math.min(0.1, (t - last) / 1000) : 0;
      last = t;
      const f = now.current.place(sec);
      const m = f.km * 1000;
      const jumped = before === null || Math.abs(m - before) > 900;
      const v = now.current.view;
      if (v !== shown) { shown = v; ({ yaw, pitch } = FIRST[v]); zoom = 1; }
      setLight(now.current.light);
      scenery.update(m, jumped);

      // stations within sight; at most one is built in a frame
      let built = false;
      sites.forEach((s, i) => {
        const far = Math.abs(s.m - m) > SEEN_M;
        const has = standing.get(i);
        if (has && far) { scene.remove(has.group); has.dispose(); standing.delete(i); }
        if (!has && !far && (!built || jumped)) {
          const st = createStation(plans[i]);
          const p = track.pos(s.m);
          st.group.position.set(p.x, 0, p.z);
          st.group.rotation.y = -track.heading(s.m);
          st.setNight(lit === 'night' ? 1 : lit === 'sunset' ? 0.55 : 0);
          scene.add(st.group);
          standing.set(i, st);
          built = true;
        }
      });

      // the other train: comes towards us, and sets off again well ahead once it's gone by
      otherM -= f.dt * 17;
      if (jumped || otherM < m - 1500) otherM = m + 2600 + ((m * 7.3) % 5200);
      const near2 = Math.abs(otherM - m) < 2400;
      other.cars.forEach((c) => { c.visible = near2; });
      if (near2) putTrain(other.cars, otherM, SECOND_TRACK, -1, -1);

      putTrain(train.cars, m, 0, 1, v === 'front' ? 0 : v === 'left' || v === 'right' ? SEAT_CAR : -1);
      before = m;

      const head = m + (train.cars.length / 2) * CAR_M;
      const here = track.pos(m);
      sky.group.position.set(here.x, 0, here.z);
      ground.position.set(here.x, GROUND_Y, here.z);
      hills.position.set(here.x, 0, here.z);
      sun.position.set(here.x, 0, here.z).add(aim.set(...PRESETS[lit === 'day' ? 'morning' : lit === 'sunset' ? 'golden' : 'night'].key[2]).multiplyScalar(50));
      sun.target.position.set(here.x, 0, here.z);

      const sway = f.kmph > 5 && f.dt > 0 ? Math.min(1, f.kmph / 80) : 0;
      if (v === 'left' || v === 'right') {
        const seat = head - (SEAT_CAR + 0.5) * CAR_M;
        const s = v === 'left' ? -1 : 1;
        const p = track.beside(seat, s * 1.1);
        const h = track.heading(seat) + s * (Math.PI / 2) + yaw;
        cam.up.set(0, 1, 0);
        cam.position.set(p.x, 2.72 + Math.sin(t * 0.011) * 0.006 * sway, p.z);
        aim.set(p.x + Math.sin(h) * Math.cos(pitch), cam.position.y + Math.sin(pitch), p.z - Math.cos(h) * Math.cos(pitch));
      } else if (v === 'front') {
        const p = track.pos(head - 1);
        const h = track.heading(head + 25) + yaw;
        cam.up.set(0, 1, 0);
        cam.position.set(p.x, 3.3 + Math.sin(t * 0.013) * 0.008 * sway, p.z);
        aim.set(p.x + Math.sin(h) * Math.cos(pitch), cam.position.y + Math.sin(pitch), p.z - Math.cos(h) * Math.cos(pitch));
      } else if (v === 'side') {
        const eye = head - 1.4 * CAR_M;
        const p = track.pos(eye);
        const h = track.heading(eye) + yaw;
        const d = 46 * zoom;
        cam.up.set(0, 1, 0);
        cam.position.set(p.x + Math.sin(h) * Math.cos(pitch) * d, Math.max(0.6, 2.4 + Math.sin(pitch) * d), p.z - Math.cos(h) * Math.cos(pitch) * d);
        aim.set(p.x, 2.6, p.z);
      } else {
        const p = track.pos(m + 30);
        const h = track.heading(m) + yaw;
        cam.up.set(Math.sin(h), 0, -Math.cos(h));
        cam.position.set(p.x, 235 * zoom, p.z);
        aim.set(p.x, 0, p.z);
      }
      cam.lookAt(aim);
      renderer.render(scene, cam);
      // A phone that can't keep up gets a softer picture, once.
      if (!jumped && speed.frame(t) && tier !== 'low') { tier = 'low'; renderer.setPixelRatio(1); size(); }
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('keydown', key);
      standing.forEach((s) => s.dispose());
      scenery.dispose();
      train.dispose();
      other.dispose();
      sky.dispose();
      [groundGeo, hillGeo].forEach((g) => g.dispose());
      [groundMat, hillMat].forEach((x) => x.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one scene per train; the rest is read each frame
  }, [points, stops, kind]);

  return <div ref={box} tabIndex={0} role="application" aria-label={label} className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-neon-blue" />;
}
