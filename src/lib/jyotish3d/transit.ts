/**
 * 3D round J5 — transits in motion. Time runs upwards:
 *   - the zodiac ring and the birth planets (faint) lie at the bottom,
 *   - each planet's path over the chosen range rises as a thin coloured
 *     corkscrew (lighter where it runs retrograde, so loops stand out;
 *     the Moon's path is left out, it would wrap 13 times a year),
 *   - a see-through disc marks the chosen day, with the planets on it
 *     where they are that day.
 * The slider outside the canvas sets `day`; only the disc and planets move.
 * Taps report "graha:<id>".
 */
import * as THREE from 'three';
import { createStage } from './base';
import type { SceneContext, SceneHandle } from '../../components/jyotish/Scene3D';
import { buildZodiacRing, lagnaMarker, placePlanets, type PlanetMark } from './wheelBuild';
import { GRAHA_COLOURS, onWheel, planetLanes, wheelAngle } from './wheelMath';

export interface TransitData {
  /** Changes when the path changes (the trails are rebuilt then). */
  key: string;
  refLon: number;
  lagnaLon: number | null;
  rashiNames: string[];
  lagnaWord: string;
  natal: PlanetMark[];
  /** Daily longitudes and retrograde flags per planet. */
  lons: Record<string, number[]>;
  retro: Record<string, number[]>;
  shorts: Record<string, string>;
  day: number;
}

const HEIGHT = 3.2;
const R_MOVE = 2.35;
const TRAIL_SKIP = new Set(['moon']);

export function create(canvas: HTMLCanvasElement, first: TransitData, ctx?: SceneContext): SceneHandle<TransitData> {
  const st = createStage(canvas, { camera: [0, 6.2, 8.2], look: [0, 1.2, 0] });
  const { keep } = st;
  const root = new THREE.Group();
  st.scene.add(root);
  st.turntable(root, { tilt: true });
  st.onPick((id) => ctx?.pick(id));

  const disc = new THREE.Mesh(keep(new THREE.CircleGeometry(3.45, 64)), keep(new THREE.MeshBasicMaterial({ color: '#8b5cf6', transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false })));
  disc.rotation.x = -Math.PI / 2;
  root.add(disc);
  const discEdge = new THREE.Mesh(keep(new THREE.TorusGeometry(3.45, 0.015, 6, 96)), keep(new THREE.MeshBasicMaterial({ color: '#c4b5fd' })));
  discEdge.rotation.x = Math.PI / 2;
  root.add(discEdge);

  let staticPart: THREE.Group | null = null;
  const movers = new Map<string, THREE.Group>();
  let key = '';
  let count = 1;
  let data = first;

  const yOf = (day: number) => (count <= 1 ? 0 : (day / (count - 1)) * HEIGHT);

  const build = (d: TransitData) => {
    if (staticPart) root.remove(staticPart);
    movers.forEach((m) => root.remove(m));
    movers.clear();
    staticPart = new THREE.Group();
    root.add(staticPart);
    buildZodiacRing(st, staticPart, { refLon: d.refLon, rashiNames: d.rashiNames, rashiR: [2.75, 3.45], pickRashis: false });
    placePlanets(st, staticPart, d.natal, { refLon: d.refLon, r: 1.65, size: 0.11, dim: true, height: 0.12, prefix: 'natal:' });
    if (d.lagnaLon !== null) lagnaMarker(st, staticPart, d.lagnaLon, d.refLon, 3.7, d.lagnaWord);
    const ids = Object.keys(d.lons);
    count = Math.max(1, ...ids.map((id) => d.lons[id].length));
    // Trails.
    for (const id of ids) {
      if (TRAIL_SKIP.has(id)) continue;
      const lons = d.lons[id];
      const ret = d.retro[id] ?? [];
      const pos: number[] = [];
      const col: number[] = [];
      const base = new THREE.Color(GRAHA_COLOURS[id] ?? '#ffffff');
      const light = base.clone().lerp(new THREE.Color('#ffffff'), 0.65);
      for (let i = 0; i < lons.length; i++) {
        const [x, z] = onWheel(wheelAngle(lons[i], d.refLon), R_MOVE);
        pos.push(x, yOf(i), z);
        const c = ret[i] ? light : base;
        col.push(c.r, c.g, c.b);
      }
      const g = keep(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      staticPart.add(new THREE.Line(g, keep(new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55 }))));
    }
    // Moving planets.
    const ball = keep(new THREE.SphereGeometry(0.15, st.lowEnd ? 12 : 18, st.lowEnd ? 8 : 12));
    for (const id of ids) {
      const col = GRAHA_COLOURS[id] ?? '#ffffff';
      const g = new THREE.Group();
      g.add(new THREE.Mesh(ball, keep(new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.95 }))));
      const l = st.label(d.shorts[id] ?? id, { size: 0.24 });
      l.position.y = 0.34;
      g.add(l);
      root.add(g);
      st.pickable(g, `graha:${id}`);
      movers.set(id, g);
    }
    key = d.key;
  };

  const moveTo = (d: TransitData) => {
    const day = Math.max(0, Math.min(count - 1, d.day));
    const y = yOf(day);
    disc.position.y = y;
    discEdge.position.y = y;
    const today = Object.keys(d.lons).map((id) => ({ id, lon: d.lons[id][Math.min(day, d.lons[id].length - 1)] }));
    const lanes = planetLanes(today, 6);
    for (const p of today) {
      const m = movers.get(p.id);
      if (!m) continue;
      const [x, z] = onWheel(wheelAngle(p.lon, d.refLon), R_MOVE + (lanes[p.id] ?? 0) * 0.28);
      m.position.set(x, y + 0.02, z);
    }
    st.invalidate();
  };

  build(first);
  moveTo(first);
  st.onFrame(() => false);

  return {
    update: (d) => {
      data = d;
      if (d.key !== key) build(d);
      moveTo(data);
    },
    reset: () => st.resetView(),
    dispose: () => st.dispose(),
  };
}
