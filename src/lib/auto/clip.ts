/**
 * Auto Wala — sharing pictures. The clip plays the shift's last trip again
 * from your recorded moves (the rules are the same every time) on a hidden
 * upright canvas, in your auto's paint, with the drop in slow motion; the
 * score card shows the shift's trips as a little map. Nothing is uploaded
 * unless the player shares it.
 */
import type { Input } from '../arcade/inputs';
import { makeRunClip } from '../arcade/clip';
import type { Settings } from '../arcade/settings';
import { initState, replay, step, type AutoLevel, type AutoState } from './sim';
import { pathPoints } from '../road/track';
import { trackOf } from '../road/sim';
import { cityOf } from './routes';
import { looksOf } from './looks';
import { placeOfLevel } from './places';

export async function makeAutoClip(o: { level: AutoLevel; inputs: Input[]; title: string; label: string; settings: Settings; onProgress(f: number): void }): Promise<Blob> {
  const W = 720, H = 1280;
  const gl = document.createElement('canvas'); gl.width = W; gl.height = H;
  const { create3D } = await import('../road/render3d');
  const p = placeOfLevel(o.level);
  // play up to the moment the last trip's way is picked: the clip starts there
  const by = new Map<number, string[]>();
  for (const i of o.inputs) { const a = by.get(i.f) ?? []; a.push(i.c); by.set(i.f, a); }
  const start = initState(o.level);
  const last = o.level.trips.length - 1;
  while (!start.done && !(start.trip === last && start.road)) step(o.level, start, by.get(start.f) ?? []);
  const f0 = start.f;
  const end = replay(o.level, o.inputs).f;
  const shifted = new Map<number, string[]>();
  for (const [f, cs] of by) if (f >= f0) shifted.set(f - f0, cs);
  const trip = o.level.trips[start.trip] ?? o.level.trips[last];
  const way = trip.ways[start.way >= 0 ? start.way : trip.fair];
  const c = cityOf(o.level.part);
  const r3 = create3D(gl, way, { quality: 'medium', size: { w: W, h: H }, look: { sky: o.level.night ? '#0b1026' : c.sky, ground: c.ground, hill: '#78716c', tree: '#166534', scenery: `city${o.level.part}`, palette: p.city.palette, landmark: p.city.landmark, sea: p.city.sea, hills: p.city.hills, river: p.city.river, names: { area: p.area, city: p.city.name, state: p.city.state } }, player: 'auto', gear: looksOf(o.settings.picks) });
  const draw = { render: (s: AutoState, t: number) => { if (s.road) r3.render(s.road, t); }, dispose: () => r3.dispose() };
  return makeRunClip<AutoState>({
    run: {
      init: () => structuredClone(start),
      step: (s, codes) => step(o.level, s, codes),
      done: (s) => s.done || (s.trip > last),
      frame: (s) => s.f - f0,
      slow: [Math.max(0, end - f0 - 150), end - f0 + 1],
      total: end - f0,
      draw,
    },
    gl, inputs: shifted, game: 'Auto Wala', title: o.title, label: o.label, accent: '#facc15', onProgress: o.onProgress,
  });
}

/** The score card's picture: the shift's trips as a little city map, each way drawn end to end, with the pick-ups and drops. */
export function drawCard(g: CanvasRenderingContext2D, S: number, l: AutoLevel, paint: string) {
  // the city's blocks
  g.fillStyle = 'rgba(255,255,255,0.06)';
  for (let x = 40; x < S; x += 120) for (let y = 40; y < 560; y += 120) g.fillRect(x, y, 96, 96);
  // each trip's fair way, joined end to end
  const pts: { x: number; z: number; trip: number }[] = [];
  let ox = 0, oz = 0;
  l.trips.forEach((t, i) => {
    const w = t.ways[t.fair], p = pathPoints(trackOf(w), 6, 0);
    const n = p.length - 1;
    for (const q of p) pts.push({ x: q.x + ox, z: q.z + oz, trip: i });
    ox += p[n].x; oz += p[n].z;
  });
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of pts) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
  const sc = Math.min((S - 200) / Math.max(1, maxX - minX), 440 / Math.max(1, maxZ - minZ));
  const X = (x: number) => 100 + (x - minX) * sc + ((S - 200) - (maxX - minX) * sc) / 2;
  const Y = (z: number) => 60 + (z - minZ) * sc + (440 - (maxZ - minZ) * sc) / 2;
  const cols = ['#facc15', '#38bdf8', '#f472b6', '#4ade80'];
  g.lineWidth = 14; g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < l.trips.length; i++) {
    const tp = pts.filter((p) => p.trip === i);
    g.strokeStyle = cols[i % 4]; g.beginPath();
    tp.forEach((p, k) => (k ? g.lineTo(X(p.x), Y(p.z)) : g.moveTo(X(p.x), Y(p.z))));
    g.stroke();
    const a = tp[0], b = tp[tp.length - 1];
    g.fillStyle = '#60a5fa'; g.beginPath(); g.arc(X(a.x), Y(a.z), 16, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#22c55e'; g.beginPath(); g.arc(X(b.x), Y(b.z), 20, 0, Math.PI * 2); g.fill();
  }
  // the auto at the last drop
  const e = pts[pts.length - 1];
  g.fillStyle = paint; g.fillRect(X(e.x) - 34, Y(e.z) - 70, 68, 44);
  g.fillStyle = '#facc15'; g.fillRect(X(e.x) - 38, Y(e.z) - 80, 76, 12);
}
