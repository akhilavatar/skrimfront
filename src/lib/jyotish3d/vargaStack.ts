/**
 * 3D round J6 — divisional charts as a stack of see-through wheels. Each
 * layer is a 12-sign ring with the planets in their sign for that chart and
 * the Lagna's sign lit. The chosen layer is bright and slightly larger; the
 * others are faint. Tap a layer to choose it ("varga:<D>"). All layers share
 * the same sign positions, so a planet's movement between charts is easy to
 * follow up the stack.
 */
import * as THREE from 'three';
import { createStage, type Stage } from './base';
import type { SceneContext, SceneHandle } from '../../components/jyotish/Scene3D';
import { GRAHA_COLOURS, onWheel, spreadInSign, wheelAngle } from './wheelMath';
import { RASHI_COLOURS } from './wheelBuild';

export interface VargaLayer { varga: string; label: string; lagnaSign: number | null; signs: Record<string, number> }
export interface VargaStackData { key: string; layers: VargaLayer[]; selected: string; refLon: number; shorts: Record<string, string>; rashiNames: string[] }

const GAP = 0.62;

function buildLayer(st: Stage, l: VargaLayer, refLon: number, shorts: Record<string, string>, rashiNames: string[], showNames: boolean): THREE.Group {
  const { keep } = st;
  const g = new THREE.Group();
  const r1 = 2.1;
  const r2 = 2.75;
  for (let i = 0; i < 12; i++) {
    const a0 = wheelAngle(i * 30, refLon);
    const lag = l.lagnaSign === i + 1;
    const col = lag ? '#ffd98a' : RASHI_COLOURS[i];
    const seg = new THREE.Mesh(
      keep(new THREE.RingGeometry(r1, r2, 1, 6, a0 + 0.006, Math.PI / 6 - 0.012)),
      keep(new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: lag ? 0.6 : 0.15, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })),
    );
    seg.rotation.x = -Math.PI / 2;
    g.add(seg);
    if (showNames) {
      const [x, z] = onWheel(wheelAngle(i * 30 + 15, refLon), r2 + 0.32);
      const n = st.label(rashiNames[i], { size: 0.22, color: '#c7d2fe' });
      n.position.set(x, 0.05, z);
      g.add(n);
    }
  }
  // Planets grouped by sign.
  const bySign = new Map<number, string[]>();
  for (const [id, s] of Object.entries(l.signs)) bySign.set(s, [...(bySign.get(s) ?? []), id]);
  const ball = keep(new THREE.SphereGeometry(0.1, 12, 8));
  bySign.forEach((ids, sign) => {
    const offs = spreadInSign(ids.length);
    ids.forEach((id, k) => {
      const col = GRAHA_COLOURS[id] ?? '#ffffff';
      const [x, z] = onWheel(wheelAngle((sign - 1) * 30 + offs[k], refLon), (r1 + r2) / 2);
      const b = new THREE.Mesh(ball, keep(new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.9, transparent: true })));
      b.position.set(x, 0.1, z);
      g.add(b);
      const t = st.label(shorts[id] ?? id, { size: 0.18 });
      t.position.set(x, 0.32, z);
      g.add(t);
    });
  });
  const name = st.label(l.label, { size: 0.3, color: '#ffffff', bg: 'rgba(20,16,60,0.7)' });
  name.position.set(-r2 - 0.9, 0.1, 0);
  g.add(name);
  // A thin invisible disc makes the whole layer easy to tap.
  const hit = new THREE.Mesh(keep(new THREE.CircleGeometry(r2, 32)), keep(new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })));
  hit.rotation.x = -Math.PI / 2;
  g.add(hit);
  st.pickable(g, `varga:${l.varga}`);
  return g;
}

export function create(canvas: HTMLCanvasElement, first: VargaStackData, ctx?: SceneContext): SceneHandle<VargaStackData> {
  const st = createStage(canvas, { camera: [0, 6.5, 7.4], look: [0, 1.4, 0] });
  const root = new THREE.Group();
  st.scene.add(root);
  st.turntable(root, { tilt: true });
  st.onPick((id) => ctx?.pick(id));
  let layers: Array<{ varga: string; g: THREE.Group }> = [];
  let key = '';
  let content: THREE.Group | null = null;

  const setOpacity = (g: THREE.Object3D, k: number) => {
    g.traverse((o: THREE.Object3D) => {
      const m = (o as THREE.Mesh).material as THREE.Material & { opacity?: number; userData: Record<string, unknown> } | undefined;
      if (!m || (m as THREE.MeshBasicMaterial).visible === false) return;
      if (m.userData.baseOpacity === undefined) m.userData.baseOpacity = m.opacity ?? 1;
      m.transparent = true;
      m.opacity = (m.userData.baseOpacity as number) * k;
    });
  };

  const choose = (sel: string) => {
    for (const l of layers) {
      const on = l.varga === sel;
      l.g.scale.setScalar(on ? 1.08 : 1);
      setOpacity(l.g, on ? 1 : 0.28);
    }
    st.invalidate();
  };

  const build = (d: VargaStackData) => {
    if (content) root.remove(content);
    content = new THREE.Group();
    root.add(content);
    layers = d.layers.map((l, i) => {
      const g = buildLayer(st, l, d.refLon, d.shorts, d.rashiNames, i === 0);
      g.position.y = i * GAP;
      content!.add(g);
      return { varga: l.varga, g };
    });
    key = d.key;
  };
  build(first);
  choose(first.selected);
  st.onFrame(() => false);
  return {
    update: (d) => { if (d.key !== key) build(d); choose(d.selected); },
    reset: () => st.resetView(),
    dispose: () => st.dispose(),
  };
}
