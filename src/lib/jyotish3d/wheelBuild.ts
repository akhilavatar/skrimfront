/**
 * 3D round J2 — building blocks for zodiac wheels, shared by the Kundli
 * wheel (J2), the moving transits (J5) and the varga and match wheels (J6).
 */
import * as THREE from 'three';
import type { Stage } from './base';
import { GRAHA_COLOURS, onWheel, wheelAngle } from './wheelMath';

export const RASHI_COLOURS = ['#ef4444', '#16a34a', '#eab308', '#cbd5e1', '#f97316', '#65a30d', '#ec4899', '#b91c1c', '#a855f7', '#475569', '#0ea5e9', '#14b8a6'];

export interface RingOptions {
  refLon: number;
  rashiNames: string[];
  nakshatraNames?: string[];
  /** Inner and outer radius of the Rashi band. */
  rashiR?: [number, number];
  /** Inner and outer radius of the Nakshatra band (when nakshatraNames is given). */
  nakshatraR?: [number, number];
  /** Rashi that is house 1 (draws the house numbers inside the band). */
  firstHouseRashi?: number | null;
  houseWord?: string;
  /** Make Rashi segments tappable with ids "rashi:N". */
  pickRashis?: boolean;
  lowEnd?: boolean;
}

/** The Rashi band (12 segments), an optional Nakshatra band (27, with pada ticks) and house numbers. */
export function buildZodiacRing(st: Stage, parent: THREE.Object3D, o: RingOptions): void {
  const { keep } = st;
  const [r1, r2] = o.rashiR ?? [2.7, 3.4];
  for (let i = 0; i < 12; i++) {
    const a0 = wheelAngle(i * 30, o.refLon);
    const col = RASHI_COLOURS[i];
    const mat = keep(new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.18, roughness: 0.6, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    const seg = new THREE.Mesh(keep(new THREE.RingGeometry(r1, r2, 1, 8, a0 + 0.004, (Math.PI / 6) - 0.008)), mat);
    seg.rotation.x = -Math.PI / 2;
    parent.add(seg);
    if (o.pickRashis) st.pickable(seg, `rashi:${i + 1}`);
    const mid = wheelAngle(i * 30 + 15, o.refLon);
    const [x, z] = onWheel(mid, (r1 + r2) / 2);
    const name = st.label(o.rashiNames[i] ?? String(i + 1), { size: 0.3 });
    name.position.set(x, 0.08, z);
    parent.add(name);
    if (o.firstHouseRashi) {
      const h = ((i + 1 - o.firstHouseRashi + 12) % 12) + 1;
      const [hx, hz] = onWheel(mid, r1 - 0.3);
      const hl = st.label(`${o.houseWord ?? 'H'}${h}`, { size: 0.22, color: h === 1 ? '#ffd98a' : '#c7d2fe' });
      hl.position.set(hx, 0.06, hz);
      parent.add(hl);
    }
  }
  if (o.nakshatraNames) {
    const [n1, n2] = o.nakshatraR ?? [r2 + 0.05, r2 + 0.65];
    const span = 360 / 27;
    for (let i = 0; i < 27; i++) {
      const a0 = wheelAngle(i * span, o.refLon);
      const shade = i % 2 ? '#2e3a8c' : '#1e2766';
      const seg = new THREE.Mesh(
        keep(new THREE.RingGeometry(n1, n2, 1, 4, a0 + 0.003, (span * Math.PI) / 180 - 0.006)),
        keep(new THREE.MeshStandardMaterial({ color: shade, emissive: shade, emissiveIntensity: 0.25, side: THREE.DoubleSide })),
      );
      seg.rotation.x = -Math.PI / 2;
      parent.add(seg);
      if (!o.lowEnd) {
        const [x, z] = onWheel(wheelAngle(i * span + span / 2, o.refLon), (n1 + n2) / 2);
        const l = st.label(o.nakshatraNames[i] ?? String(i + 1), { size: 0.2, color: '#dbe1ff' });
        l.position.set(x, 0.07, z);
        parent.add(l);
      }
    }
    // Pada ticks: 108 short lines between the bands.
    const pts: number[] = [];
    for (let p = 0; p < 108; p++) {
      const a = wheelAngle(p * (360 / 108), o.refLon);
      const inner = p % 4 === 0 ? n1 : n2 - 0.12;
      const [x1, z1] = onWheel(a, inner);
      const [x2, z2] = onWheel(a, n2);
      pts.push(x1, 0.02, z1, x2, 0.02, z2);
    }
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    parent.add(new THREE.LineSegments(g, keep(new THREE.LineBasicMaterial({ color: '#8b95ff', transparent: true, opacity: 0.6 }))));
  }
}

export interface PlanetMark { id: string; short: string; lon: number; retro?: boolean; combust?: boolean; lane?: number }

/** Glowing planet spheres at their exact degree, each tappable as "graha:<id>" (or `${prefix}<id>`). */
export function placePlanets(st: Stage, parent: THREE.Object3D, marks: PlanetMark[], o: { refLon: number; r: number; laneStep?: number; size?: number; dim?: boolean; prefix?: string; height?: number }): THREE.Group {
  const { keep } = st;
  const g = new THREE.Group();
  parent.add(g);
  const size = o.size ?? 0.17;
  const geo = keep(new THREE.SphereGeometry(size, st.lowEnd ? 12 : 20, st.lowEnd ? 8 : 14));
  for (const m of marks) {
    const col = GRAHA_COLOURS[m.id] ?? '#ffffff';
    const a = wheelAngle(m.lon, o.refLon);
    const r = o.r - (m.lane ?? 0) * (o.laneStep ?? 0.42);
    const [x, z] = onWheel(a, r);
    const y = o.height ?? 0.25;
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    const mat = keep(new THREE.MeshStandardMaterial({
      color: col, emissive: col, emissiveIntensity: m.combust ? 0.2 : o.dim ? 0.35 : 0.9,
      transparent: !!o.dim, opacity: o.dim ? 0.55 : 1,
    }));
    const ball = new THREE.Mesh(geo, mat);
    holder.add(ball);
    // A thin stem down to the wheel shows the exact degree.
    const stem = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.012, 0.012, y, 6)), keep(new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6 })));
    stem.position.y = -y / 2;
    holder.add(stem);
    const text = `${m.short}${m.retro ? ' ℞' : ''}`;
    const l = st.label(text, { size: 0.26, color: o.dim ? '#c7d2fe' : '#ffffff' });
    l.position.set(0, size + 0.2, 0);
    holder.add(l);
    g.add(holder);
    st.pickable(holder, `${o.prefix ?? 'graha:'}${m.id}`);
  }
  return g;
}

/** A gold line from the centre to the Lagna degree, with its word at the end. */
export function lagnaMarker(st: Stage, parent: THREE.Object3D, lon: number, refLon: number, r: number, word: string): void {
  const { keep } = st;
  const a = wheelAngle(lon, refLon);
  const [x, z] = onWheel(a, r);
  const g = keep(new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.03, 0, x, 0.03, z], 3));
  parent.add(new THREE.Line(g, keep(new THREE.LineBasicMaterial({ color: '#ffd98a' }))));
  const l = st.label(word, { size: 0.3, color: '#ffd98a', bg: 'rgba(20,16,60,0.7)' });
  const [lx, lz] = onWheel(a, r + 0.35);
  l.position.set(lx, 0.2, lz);
  parent.add(l);
}
