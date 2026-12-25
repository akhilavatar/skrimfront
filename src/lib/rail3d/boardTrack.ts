/**
 * Skrim Rail 3D round R4 — a station's next two hours as a 3D track. Each
 * train due is a small train on a track that runs from "now" (left) to two
 * hours ahead (right); trains with live riders glow green, last-known ones
 * amber, timetable-only ones grey. Taps report "train:<number>".
 */
import * as THREE from 'three';
import { createStage } from '../jyotish3d/base';
import type { SceneContext, SceneHandle } from '../../components/jyotish/Scene3D';
import { boardX } from './ribbonMath';
import { RAIL_BG } from './ribbon';

export interface BoardTrain { number: string; dueMs: number; time: string; source: 'live_riders' | 'last_known' | 'timetable' }
export interface BoardTrackData { key: string; nowMs: number; hours: number; trains: BoardTrain[]; nowWord: string; endWord: string }

const SOURCE_COLOUR = { live_riders: '#34d399', last_known: '#fbbf24', timetable: '#94a3b8' } as const;

export function create(canvas: HTMLCanvasElement, first: BoardTrackData, ctx?: SceneContext): SceneHandle<BoardTrackData> {
  const st = createStage(canvas, { camera: [0, 4.2, 6.6], look: [0, 0, 0], bg: RAIL_BG, stars: false });
  const { keep } = st;
  const holder = new THREE.Group();
  st.scene.add(holder);
  st.turntable(holder, { tilt: true });
  st.onPick((id) => ctx?.pick(id));
  // The track: two rails and sleepers.
  const railMat = keep(new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.6, roughness: 0.4 }));
  for (const z of [-0.18, 0.18]) {
    const r = new THREE.Mesh(keep(new THREE.BoxGeometry(8.6, 0.05, 0.05)), railMat);
    r.position.set(0, 0.05, z);
    holder.add(r);
  }
  const sleeper = keep(new THREE.BoxGeometry(0.08, 0.03, 0.6));
  const sleeperMat = keep(new THREE.MeshStandardMaterial({ color: '#3f3a36' }));
  for (let x = -4.2; x <= 4.2; x += 0.3) {
    const s = new THREE.Mesh(sleeper, sleeperMat);
    s.position.set(x, 0.015, 0);
    holder.add(s);
  }
  const ends = [st.label(first.nowWord, { size: 0.3, color: '#00F0FF' }), st.label(first.endWord, { size: 0.3, color: '#94a3b8' })];
  ends[0].position.set(-4, 0.5, 0.9);
  ends[1].position.set(4, 0.5, 0.9);
  ends.forEach((e) => holder.add(e));

  let content: THREE.Group | null = null;
  let key = '';
  const build = (d: BoardTrackData) => {
    if (content) holder.remove(content);
    content = new THREE.Group();
    holder.add(content);
    const body = keep(new THREE.BoxGeometry(0.36, 0.22, 0.26));
    // Trains due close together are lifted into rows so labels don't overlap.
    const rows: number[] = [];
    d.trains.forEach((t) => {
      const x = boardX(t.dueMs, d.nowMs, d.hours, 8);
      let row = 0;
      while (rows[row] !== undefined && x - rows[row] < 0.9) row++;
      rows[row] = x;
      const col = SOURCE_COLOUR[t.source];
      const g = new THREE.Group();
      const b = new THREE.Mesh(body, keep(new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.5 })));
      b.position.y = 0.2;
      g.add(b);
      const l = st.label(`${t.number} · ${t.time}`, { size: 0.26, bg: 'rgba(11,15,20,0.8)' });
      l.position.y = 0.62 + row * 0.38;
      g.add(l);
      g.position.set(x, 0, 0);
      content!.add(g);
      st.pickable(g, `train:${t.number}`);
    });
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
