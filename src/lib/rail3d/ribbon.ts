/**
 * Skrim Rail 3D round R4 — a train's whole route as a compact 3D line, with
 * no base map. It works offline (from the timetable saved on the phone) and
 * on phones where the map is slow. Stations are small pillars (the ends
 * tallest, the next one purple); the train glows where it is; labels show the
 * first, last and next stations and the next station's expected time.
 * Taps report "stop:<code>". Still unless dragged.
 */
import * as THREE from 'three';
import { createStage, type Stage } from '../jyotish3d/base';
import type { SceneContext, SceneHandle } from '../../components/jyotish/Scene3D';
import { layoutRibbon, type RibbonStop } from './ribbonMath';
import type { LonLat } from '../rail/geo';

export interface RibbonData {
  key: string;
  stops: RibbonStop[];
  routePoints: LonLat[] | null;
  stopKm: Array<number | null> | null;
  trainKm: number | null;
  nextCode: string | null;
  /** Shown beside the next station, e.g. "12:40". */
  nextTime: string | null;
  /** Hide the train (for a share picture of a whole route, for example). */
  hideTrain?: boolean;
  /** 3D round R6: stations to mark and label (boarding and getting off). */
  marks?: Array<{ code: string; text: string }>;
}

export const RAIL_BG = '#0b0f14';

/** Builds the ribbon into `parent`. Shared with the share picture (round R6). */
export function buildRibbon(st: Stage, parent: THREE.Object3D, d: RibbonData): void {
  const { keep } = st;
  const lay = layoutRibbon(d.stops, d.routePoints, d.stopKm, 8);
  // The line: a glowing tube along the (simplified) route.
  const pts = lay.path.map(([x, z]) => new THREE.Vector3(x, 0.06, z));
  if (pts.length >= 2) {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.2);
    const seg = Math.min(600, Math.max(32, pts.length * 4));
    parent.add(new THREE.Mesh(keep(new THREE.TubeGeometry(curve, seg, 0.045, st.lowEnd ? 5 : 8, false)), keep(new THREE.MeshStandardMaterial({ color: '#00F0FF', emissive: '#00F0FF', emissiveIntensity: 0.9 }))));
    parent.add(new THREE.Mesh(keep(new THREE.TubeGeometry(curve, seg, 0.12, st.lowEnd ? 5 : 8, false)), keep(new THREE.MeshBasicMaterial({ color: '#00F0FF', transparent: true, opacity: 0.12, depthWrite: false }))));
  }
  // A dark ground plate.
  const plate = new THREE.Mesh(keep(new THREE.CircleGeometry(5.6, 48)), keep(new THREE.MeshStandardMaterial({ color: '#111823', roughness: 0.9 })));
  plate.rotation.x = -Math.PI / 2;
  parent.add(plate);
  // Stations.
  const placedIdx = d.stops.map((_, i) => i).filter((i) => lay.stops[i]);
  const first = placedIdx[0];
  const last = placedIdx[placedIdx.length - 1];
  const geo = keep(new THREE.CylinderGeometry(0.07, 0.07, 1, 10));
  const mats = {
    end: keep(new THREE.MeshStandardMaterial({ color: '#00F0FF', emissive: '#00F0FF', emissiveIntensity: 0.5 })),
    next: keep(new THREE.MeshStandardMaterial({ color: '#B026FF', emissive: '#B026FF', emissiveIntensity: 0.8 })),
    stop: keep(new THREE.MeshStandardMaterial({ color: '#5b6b80' })),
    mark: keep(new THREE.MeshStandardMaterial({ color: '#f9a8d4', emissive: '#f9a8d4', emissiveIntensity: 0.7 })),
  };
  d.stops.forEach((s, i) => {
    const p = lay.stops[i];
    if (!p) return;
    const mark = d.marks?.find((m) => m.code === s.code);
    const kind = mark ? 'mark' : i === first || i === last ? 'end' : s.code === d.nextCode ? 'next' : 'stop';
    const h = kind === 'end' ? 0.9 : kind === 'next' || kind === 'mark' ? 0.75 : 0.28;
    const pillar = new THREE.Mesh(geo, mats[kind]);
    pillar.scale.y = h;
    pillar.position.set(p[0], h / 2, p[1]);
    parent.add(pillar);
    st.pickable(pillar, `stop:${s.code}`);
    if (kind !== 'stop') {
      const text = mark ? `${mark.text}: ${s.name}` : kind === 'next' && d.nextTime ? `${s.name} · ${d.nextTime}` : s.name;
      const l = st.label(text, { size: 0.32, color: kind === 'next' ? '#e9d5ff' : kind === 'mark' ? '#fce7f3' : '#e5e7eb', bg: 'rgba(11,15,20,0.75)' });
      l.position.set(p[0], h + 0.3, p[1]);
      parent.add(l);
    }
  });
  // The train.
  if (!d.hideTrain && d.trainKm !== null) {
    const [x, z] = lay.at(d.trainKm);
    const train = new THREE.Group();
    const body = new THREE.Mesh(keep(new THREE.BoxGeometry(0.34, 0.2, 0.2)), keep(new THREE.MeshStandardMaterial({ color: '#B026FF', emissive: '#B026FF', emissiveIntensity: 0.6 })));
    body.position.y = 0.18;
    train.add(body);
    const glow = new THREE.Mesh(keep(new THREE.SphereGeometry(0.32, 16, 10)), keep(new THREE.MeshBasicMaterial({ color: '#00F0FF', transparent: true, opacity: 0.2, depthWrite: false })));
    glow.position.y = 0.18;
    train.add(glow);
    // Face the way of travel.
    const [x2, z2] = lay.at(d.trainKm + 1);
    train.rotation.y = Math.atan2(-(z2 - z), x2 - x);
    train.position.set(x, 0, z);
    parent.add(train);
  }
}

export function create(canvas: HTMLCanvasElement, first: RibbonData, ctx?: SceneContext): SceneHandle<RibbonData> {
  const st = createStage(canvas, { camera: [0, 7.5, 7.5], look: [0, 0, 0], bg: RAIL_BG, stars: false });
  const holder = new THREE.Group();
  st.scene.add(holder);
  st.turntable(holder, { tilt: true });
  st.onPick((id) => ctx?.pick(id));
  let content: THREE.Group | null = null;
  let key = '';
  const build = (d: RibbonData) => {
    if (content) holder.remove(content);
    content = new THREE.Group();
    holder.add(content);
    buildRibbon(st, content, d);
    key = d.key;
    st.invalidate();
  };
  build(first);
  st.onFrame(() => false);
  return {
    update: (d) => { if (d.key !== key) build(d); },
    reset: () => st.resetView(),
    dispose: () => st.dispose(),
  };
}
