/**
 * Jyotish Mitra round 45 — tarot cards in 3D: the deck shuffles, the drawn
 * cards are dealt into their places and turn over one by one. A reversed card
 * lands upside down. Drag to turn the table.
 */
import * as THREE from 'three';
import { clamp01, createStage, easeInOut, easeOutBack } from './base';
import type { SceneHandle } from '../../components/jyotish/Scene3D';

export interface TarotData { drawId: number; cards: Array<{ position: string; name: string; reversed: boolean }> }

const W = 1.1;
const H = 1.8;

export function create(canvas: HTMLCanvasElement, first: TarotData): SceneHandle<TarotData> {
  const st = createStage(canvas, { camera: [0, 5.2, 6.2], look: [0, 0, 0.3] });
  const { scene, keep } = st;
  const table = new THREE.Group();
  scene.add(table);
  st.turntable(table);

  const cloth = new THREE.Mesh(keep(new THREE.CircleGeometry(5.2, 64)), keep(new THREE.MeshStandardMaterial({ color: '#1b1546', roughness: 0.95 })));
  cloth.rotation.x = -Math.PI / 2;
  cloth.position.y = -0.02;
  table.add(cloth);
  const ring = new THREE.Mesh(keep(new THREE.RingGeometry(5.05, 5.2, 96)), keep(new THREE.MeshBasicMaterial({ color: '#d4af37', side: THREE.DoubleSide })));
  ring.rotation.x = -Math.PI / 2;
  table.add(ring);

  const backTex = st.canvasTexture(256, 420, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 420);
    gr.addColorStop(0, '#2a1f6b');
    gr.addColorStop(1, '#0d1236');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 420);
    g.strokeStyle = '#d4af37';
    g.lineWidth = 6;
    g.strokeRect(12, 12, 232, 396);
    g.fillStyle = '#ffd98a';
    for (let i = 0; i < 40; i++) { g.globalAlpha = 0.3 + Math.random() * 0.6; g.fillRect(20 + Math.random() * 216, 20 + Math.random() * 380, 2, 2); }
    g.globalAlpha = 1;
    g.font = 'bold 110px serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('☾', 128, 210);
  });
  const backMat = keep(new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.5 }));
  const edgeMat = keep(new THREE.MeshStandardMaterial({ color: '#e9e2c8' }));
  const geo = keep(new THREE.BoxGeometry(W, 0.02, H));

  const faceMat = (name: string, position: string) => {
    const tex = st.canvasTexture(256, 420, (g) => {
      g.fillStyle = '#f7f1df';
      g.fillRect(0, 0, 256, 420);
      g.strokeStyle = '#7c3aed';
      g.lineWidth = 6;
      g.strokeRect(10, 10, 236, 400);
      g.fillStyle = '#4c1d95';
      g.textAlign = 'center';
      g.font = 'bold 22px sans-serif';
      g.fillText(position.toUpperCase(), 128, 46, 220);
      g.font = '120px serif';
      g.fillText('✦', 128, 210);
      g.font = 'bold 28px serif';
      const words = name.split(' ');
      const lines: string[] = [];
      let cur = '';
      for (const w of words) { if ((cur + ' ' + w).trim().length > 14) { lines.push(cur.trim()); cur = w; } else cur += ' ' + w; }
      lines.push(cur.trim());
      lines.slice(0, 3).forEach((l, i) => g.fillText(l, 128, 320 + i * 32, 230));
    });
    return keep(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
  };

  // A deck of 22 backs for the shuffle.
  const deck: THREE.Mesh[] = [];
  for (let i = 0; i < 22; i++) {
    const m = new THREE.Mesh(geo, [edgeMat, edgeMat, backMat, edgeMat, edgeMat, edgeMat]);
    m.position.set(0, 0.02 * i, 0);
    table.add(m);
    deck.push(m);
  }

  let dealt: Array<{ mesh: THREE.Mesh; target: THREE.Vector3; reversed: boolean; delay: number }> = [];
  let t0 = 0;
  let now = 0;

  const layout = (n: number) => {
    if (n === 1) return [new THREE.Vector3(0, 0.05, 0.6)];
    if (n === 2) return [-0.8, 0.8].map((x) => new THREE.Vector3(x, 0.05, 0.6));
    if (n <= 3) return [-1.5, 0, 1.5].map((x) => new THREE.Vector3(x, 0.05, 0.6));
    // Five: a cross.
    return [new THREE.Vector3(0, 0.05, 0.6), new THREE.Vector3(-1.5, 0.05, 0.6), new THREE.Vector3(1.5, 0.05, 0.6), new THREE.Vector3(0, 0.05, -1.6), new THREE.Vector3(0, 0.05, 2.8)].slice(0, n);
  };

  const deal = (d: TarotData) => {
    dealt.forEach((x) => table.remove(x.mesh));
    const spots = layout(d.cards.length);
    dealt = d.cards.map((c, i) => {
      const mesh = new THREE.Mesh(geo, [edgeMat, edgeMat, backMat, faceMat(c.name, c.position), edgeMat, edgeMat]);
      mesh.position.set(0, 0.5, -1.2);
      mesh.visible = false;
      table.add(mesh);
      return { mesh, target: spots[i] ?? new THREE.Vector3(i - 2, 0.05, 0.6), reversed: c.reversed, delay: 1.4 + i * 0.45 };
    });
    t0 = now;
  };

  let lastId = -1;
  const update = (d: TarotData) => {
    if (d.drawId === lastId) return;
    lastId = d.drawId;
    if (d.cards.length) deal(d);
  };

  st.onFrame((t) => {
    now = t;
    const e = t - t0;
    // Shuffle: the deck splits and riffles for the first 1.3 seconds of a draw.
    deck.forEach((m, i) => {
      const side = i % 2 ? 1 : -1;
      const k = lastId >= 0 && e < 1.3 ? Math.sin(clamp01(e / 1.3) * Math.PI * 3) : 0;
      m.position.set(side * 0.9 * Math.abs(k), 0.02 * i + Math.abs(k) * 0.3, -1.2 + side * 0.1 * k);
      m.rotation.y = side * 0.25 * k;
    });
    for (const c of dealt) {
      const p = clamp01((e - c.delay) / 0.6);
      c.mesh.visible = e > c.delay - 0.05;
      const from = new THREE.Vector3(0, 0.5, -1.2);
      c.mesh.position.lerpVectors(from, c.target, easeInOut(p));
      c.mesh.position.y += Math.sin(p * Math.PI) * 0.8;
      // Turn over after landing.
      const f = clamp01((e - c.delay - 0.65) / 0.5);
      c.mesh.rotation.z = Math.PI * easeOutBack(f);
      c.mesh.rotation.y = c.reversed ? Math.PI : 0;
    }
  });

  update(first);
  return { update, dispose: st.dispose };
}
