/**
 * 3D round J7 — the Vimshottari Dashas as a rising path. Each turn of the
 * spiral is one Mahadasha (its height in proportion to its years), coloured
 * by its planet; the short steps along it are its Antardashas; a glowing
 * marker shows today. It shows periods only. Taps report "maha:<index>".
 */
import * as THREE from 'three';
import { createStage } from './base';
import type { SceneContext, SceneHandle } from '../../components/jyotish/Scene3D';
import { GRAHA_COLOURS } from './wheelMath';
import { periodYears, placeOnPath } from './moonDashaMath';

export interface DashaPathData {
  key: string;
  mahas: Array<{ lord: string; short: string; start: string; end: string; years: string; antars: Array<{ lord: string; start: string; end: string }> }>;
  nowMs: number;
  todayWord: string;
}

const R = 2.2;
const Y_PER_YEAR = 0.045;

export function create(canvas: HTMLCanvasElement, first: DashaPathData, ctx?: SceneContext): SceneHandle<DashaPathData> {
  const st = createStage(canvas, { camera: [0, 3.2, 9.2], look: [0, 2.4, 0] });
  const { keep } = st;
  const root = new THREE.Group();
  st.scene.add(root);
  st.turntable(root, { tilt: true });
  st.onPick((id) => ctx?.pick(id));
  let content: THREE.Group | null = null;
  let key = '';

  const build = (d: DashaPathData) => {
    if (content) root.remove(content);
    content = new THREE.Group();
    root.add(content);
    const total = d.mahas.reduce((s, m) => s + periodYears(m), 0);
    const centre = (total * Y_PER_YEAR) / 2;
    let y0 = 0;
    // point on turn i at fraction f
    const tops: number[] = [];
    d.mahas.forEach((m, i) => {
      const h = periodYears(m) * Y_PER_YEAR;
      tops.push(y0 + h);
      const col = GRAHA_COLOURS[m.lord] ?? '#ffffff';
      const pts: THREE.Vector3[] = [];
      const steps = 48;
      for (let k = 0; k <= steps; k++) {
        const f = k / steps;
        const a = f * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * R, y0 + f * h - centre, -Math.sin(a) * R));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.Mesh(keep(new THREE.TubeGeometry(curve, steps, 0.07, st.lowEnd ? 5 : 8, false)), keep(new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.45 })));
      content!.add(tube);
      st.pickable(tube, `maha:${i}`);
      // Antardasha steps: small blocks where each one starts.
      const mStart = Date.parse(m.start);
      const mLen = Date.parse(m.end) - mStart;
      for (const an of m.antars) {
        const f = mLen > 0 ? (Date.parse(an.start) - mStart) / mLen : 0;
        const a = f * Math.PI * 2;
        const c2 = GRAHA_COLOURS[an.lord] ?? '#ffffff';
        const step = new THREE.Mesh(keep(new THREE.BoxGeometry(0.08, 0.16, 0.22)), keep(new THREE.MeshStandardMaterial({ color: c2, emissive: c2, emissiveIntensity: 0.5 })));
        step.position.set(Math.cos(a) * R, y0 + f * h - centre, -Math.sin(a) * R);
        step.rotation.y = a;
        content!.add(step);
      }
      const l = st.label(`${m.short} · ${m.years}`, { size: 0.26, bg: 'rgba(20,16,60,0.7)' });
      l.position.set(Math.cos(0.15) * (R + 1.05), y0 + 0.08 * h - centre, -Math.sin(0.15) * (R + 1.05));
      content!.add(l);
      y0 += h;
    });
    // Today.
    const pos = placeOnPath(d.mahas, d.nowMs);
    const m = d.mahas[pos.index];
    if (m) {
      const h = periodYears(m) * Y_PER_YEAR;
      const base = pos.index > 0 ? tops[pos.index - 1] : 0;
      const a = pos.frac * Math.PI * 2;
      const marker = new THREE.Mesh(keep(new THREE.SphereGeometry(0.2, 18, 12)), keep(new THREE.MeshBasicMaterial({ color: '#ffffff' })));
      marker.position.set(Math.cos(a) * R, base + pos.frac * h - centre, -Math.sin(a) * R);
      content.add(marker);
      const halo = new THREE.Mesh(keep(new THREE.SphereGeometry(0.42, 18, 12)), keep(new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0.3, depthWrite: false })));
      halo.position.copy(marker.position);
      content.add(halo);
      const tl = st.label(d.todayWord, { size: 0.3, color: '#ffd98a' });
      tl.position.copy(marker.position).add(new THREE.Vector3(0, 0.5, 0));
      content.add(tl);
    }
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
