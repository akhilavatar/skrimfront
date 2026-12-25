/**
 * 3D round J3 — the Kundli as a raised board.
 *
 * The North or South Indian chart the person already uses, built as tiles
 * you can tilt and turn. The Lagna's house stands taller and glows; planets
 * stand in their house as small spheres with their short names. A tap on a
 * house (or anything in it) reports "house:<n>". Nothing animates on its own.
 *
 * The 2D chart (KundliChart) is drawn on a 100×100 square; here 100 units
 * become 7 metres of board, centred on the origin.
 */
import * as THREE from 'three';
import { createStage } from './base';
import type { SceneContext, SceneHandle } from '../../components/jyotish/Scene3D';
import { NORTH, SOUTH } from '../../components/jyotish/KundliChart';
import { GRAHA_COLOURS } from './wheelMath';
import { planetSpots } from './boardMath';

export interface BoardHouse { house: number; rashi: number; grahas: Array<{ id: string; short: string; retro?: boolean }> }
export interface BoardData {
  key: string;
  style: 'north' | 'south';
  houses: BoardHouse[];
  rashiNames: string[];
  lagnaWord: string;
}

const SIZE = 7;
const toX = (px: number) => ((px - 50) / 100) * SIZE;
const toZ = (py: number) => ((py - 50) / 100) * SIZE;

export function create(canvas: HTMLCanvasElement, first: BoardData, ctx?: SceneContext): SceneHandle<BoardData> {
  const st = createStage(canvas, { camera: [0, 7.6, 5.6], look: [0, 0, 0.3] });
  const { scene, keep } = st;
  const board = new THREE.Group();
  scene.add(board);
  st.turntable(board, { tilt: true });
  st.onPick((id) => ctx?.pick(id));

  const base = new THREE.Mesh(keep(new THREE.BoxGeometry(SIZE + 0.3, 0.12, SIZE + 0.3)), keep(new THREE.MeshStandardMaterial({ color: '#0d1236', roughness: 0.7 })));
  base.position.y = -0.06;
  board.add(base);
  const tileMat = keep(new THREE.MeshStandardMaterial({ color: '#232a6e', emissive: '#232a6e', emissiveIntensity: 0.25, roughness: 0.55 }));
  const lagnaMat = keep(new THREE.MeshStandardMaterial({ color: '#4b3a8f', emissive: '#ffd98a', emissiveIntensity: 0.35, roughness: 0.4 }));
  const edgeMat = keep(new THREE.LineBasicMaterial({ color: '#b026ff', transparent: true, opacity: 0.8 }));
  const ballGeo = keep(new THREE.SphereGeometry(0.15, st.lowEnd ? 12 : 18, st.lowEnd ? 8 : 12));

  let content: THREE.Group | null = null;
  let key = '';

  const tile = (pts: Array<[number, number]>, lagna: boolean): THREE.Group => {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    // Shape lies in x / -z so that, turned flat, it lands where the 2D chart has it.
    pts.forEach(([px, py], i) => { const x = toX(px); const y = -toZ(py); if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y); });
    shape.closePath();
    const depth = lagna ? 0.32 : 0.16;
    const geo = keep(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }));
    // Shrink slightly towards the centre so neighbouring tiles show a gap.
    const mesh = new THREE.Mesh(geo, lagna ? lagnaMat : tileMat);
    mesh.rotation.x = -Math.PI / 2;
    g.add(mesh);
    const edges = new THREE.LineSegments(keep(new THREE.EdgesGeometry(geo)), edgeMat);
    edges.rotation.x = -Math.PI / 2;
    g.add(edges);
    g.userData.top = depth;
    return g;
  };

  const build = (d: BoardData) => {
    if (content) board.remove(content);
    content = new THREE.Group();
    board.add(content);
    const lagnaRashi = d.houses[0]?.rashi ?? 1;
    for (const h of d.houses) {
      let pts: Array<[number, number]>;
      let cx: number;
      let cy: number;
      if (d.style === 'north') {
        const cell = NORTH.find((c) => c.house === h.house)!;
        pts = cell.points.split(' ').map((p) => p.split(',').map(Number) as [number, number]);
        cx = cell.cx;
        cy = cell.cy;
      } else {
        const [col, row] = SOUTH[h.rashi];
        const x = col * 25;
        const y = row * 25;
        const pad = 0.8;
        pts = [[x + pad, y + pad], [x + 25 - pad, y + pad], [x + 25 - pad, y + 25 - pad], [x + pad, y + 25 - pad]];
        cx = x + 12.5;
        cy = y + 12.5;
      }
      const isLagna = h.rashi === lagnaRashi;
      const t = tile(pts, isLagna);
      content.add(t);
      st.pickable(t, `house:${h.house}`);
      const top = t.userData.top as number;
      // Rashi number (North) or name (South), and the Lagna word.
      const head = st.label(d.style === 'north' ? String(h.rashi) : d.rashiNames[h.rashi - 1], { size: d.style === 'north' ? 0.28 : 0.24, color: '#c7d2fe' });
      head.position.set(toX(cx), top + 0.18, toZ(cy) - (d.style === 'north' ? 0.42 : 0.62));
      t.add(head);
      if (isLagna) {
        const lw = st.label(d.lagnaWord, { size: 0.26, color: '#ffd98a' });
        lw.position.set(toX(cx), top + 0.18, toZ(cy) + (d.style === 'north' ? 0.55 : 0.7));
        t.add(lw);
      }
      const spots = planetSpots(h.grahas.length, toX(cx), toZ(cy) + 0.05);
      h.grahas.forEach((g, i) => {
        const col = GRAHA_COLOURS[g.id] ?? '#ffffff';
        const ball = new THREE.Mesh(ballGeo, keep(new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.85 })));
        ball.position.set(spots[i][0], top + 0.17, spots[i][1]);
        t.add(ball);
        const l = st.label(`${g.short}${g.retro ? '℞' : ''}`, { size: 0.2 });
        l.position.set(spots[i][0], top + 0.45, spots[i][1]);
        t.add(l);
      });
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
