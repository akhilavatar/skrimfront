/**
 * 3D round J2 — the 3D zodiac wheel (Bhachakra) on the Kundli screen.
 *
 * A wheel you can turn and tilt: the 12 Rashis, the 27 Nakshatras with their
 * 108 padas, house numbers from the Lagna, and the nine planets at their
 * exact degree (lanes keep close planets apart). The Lagna is a gold line.
 * Taps report "graha:<id>" or "rashi:<n>". Nothing animates on its own, so
 * the drawing loop sleeps until the person drags.
 */
import * as THREE from 'three';
import { createStage } from './base';
import type { SceneContext, SceneHandle } from '../../components/jyotish/Scene3D';
import { buildZodiacRing, lagnaMarker, placePlanets, type PlanetMark } from './wheelBuild';
import { planetLanes } from './wheelMath';

export interface WheelData {
  /** Changes when the chart changes (the scene is rebuilt then). */
  key: string;
  refLon: number;
  lagnaLon: number | null;
  firstHouseRashi: number;
  rashiNames: string[];
  nakshatraNames: string[];
  grahas: PlanetMark[];
  lagnaWord: string;
  houseWord: string;
}

export function create(canvas: HTMLCanvasElement, first: WheelData, ctx?: SceneContext): SceneHandle<WheelData> {
  const st = createStage(canvas, { camera: [0, 7.4, 6.2], look: [0, 0, 0.2] });
  const { scene, keep } = st;
  const wheel = new THREE.Group();
  wheel.rotation.x = 0.05;
  scene.add(wheel);
  st.turntable(wheel, { tilt: true });
  st.onPick((id) => ctx?.pick(id));

  const hub = new THREE.Mesh(keep(new THREE.CylinderGeometry(1.15, 1.15, 0.08, 48)), keep(new THREE.MeshStandardMaterial({ color: '#141a4a', metalness: 0.3, roughness: 0.5 })));
  wheel.add(hub);

  let content: THREE.Group | null = null;
  let key = '';
  const build = (d: WheelData) => {
    if (content) wheel.remove(content);
    content = new THREE.Group();
    wheel.add(content);
    buildZodiacRing(st, content, {
      refLon: d.refLon, rashiNames: d.rashiNames, nakshatraNames: d.nakshatraNames,
      rashiR: [2.75, 3.45], nakshatraR: [3.5, 4.15], firstHouseRashi: d.firstHouseRashi, houseWord: d.houseWord,
      pickRashis: true, lowEnd: st.lowEnd,
    });
    const lanes = planetLanes(d.grahas.map((g) => ({ id: g.id, lon: g.lon })));
    placePlanets(st, content, d.grahas.map((g) => ({ ...g, lane: lanes[g.id] ?? 0 })), { refLon: d.refLon, r: 2.35, laneStep: 0.4 });
    if (d.lagnaLon !== null) lagnaMarker(st, content, d.lagnaLon, d.refLon, 4.2, d.lagnaWord);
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
