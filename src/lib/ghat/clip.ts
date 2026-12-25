/**
 * Ghat Road Rider — a clip of your ride, made on the phone: the ride is
 * played again from your recorded moves (the rules are the same every time)
 * and drawn into a hidden upright canvas, in your bike, helmet and jacket.
 * The last 3 seconds (the finish arch, or the moment the bike stopped) play
 * in slow motion. Nothing is uploaded unless the player shares it.
 */
import { byFrame, type Input } from '../arcade/inputs';
import { makeRunClip } from '../arcade/clip';
import type { Settings } from '../arcade/settings';
import { initState, replay, step, type RoadLevel, type RoadState } from '../road/sim';
import { routeOf } from './routes';
import { gearOf } from './gear';

export async function makeRideClip(o: { level: RoadLevel; inputs: Input[]; title: string; label: string; settings: Settings; onProgress(f: number): void }): Promise<Blob> {
  const W = 720, H = 1280;
  const gl = document.createElement('canvas'); gl.width = W; gl.height = H;
  const { create3D } = await import('../road/render3d');
  const r = routeOf(o.level.part);
  const draw = create3D(gl, o.level, { quality: 'medium', size: { w: W, h: H }, look: { sky: r.sky, ground: r.ground, hill: r.hill, tree: r.tree, scenery: r.scenery }, gear: gearOf(o.settings.picks) });
  const end = replay(o.level, o.inputs).f;
  return makeRunClip<RoadState>({
    run: {
      init: () => initState(o.level),
      step: (s, codes) => step(o.level, s, codes),
      done: (s) => s.done,
      frame: (s) => s.f,
      slow: [Math.max(0, end - 180), end + 1],
      total: end,
      draw,
    },
    gl, inputs: byFrame(o.inputs), game: 'Ghat Road Rider', title: o.title, label: o.label, accent: '#84cc16', onProgress: o.onProgress,
  });
}

/** The score card's picture: you on your bike at the top of the pass, hills behind, the road winding below. */
export function drawCard(g: CanvasRenderingContext2D, S: number, gear: { bike: string; helmet: string; jacket: string }) {
  // hills, far and near
  g.fillStyle = '#94a3b8';
  g.beginPath(); g.moveTo(0, 470); g.lineTo(160, 250); g.lineTo(330, 430); g.lineTo(520, 200); g.lineTo(720, 410); g.lineTo(S, 260); g.lineTo(S, 520); g.lineTo(0, 520); g.fill();
  g.fillStyle = '#f8fafc';
  for (const [x, y] of [[160, 250], [520, 200], [S, 260]] as const) { g.beginPath(); g.moveTo(x - 40, y + 45); g.lineTo(x, y); g.lineTo(x + 40, y + 45); g.fill(); }
  g.fillStyle = '#4d7c0f'; g.fillRect(0, 500, S, 120);
  // the road winding down below
  g.strokeStyle = '#4b5563'; g.lineWidth = 34; g.lineCap = 'round';
  g.beginPath(); g.moveTo(80, 600); g.quadraticCurveTo(300, 470, 200, 540); g.quadraticCurveTo(80, 610, 400, 560); g.quadraticCurveTo(700, 520, 760, 470); g.stroke();
  g.strokeStyle = '#fde047'; g.lineWidth = 3; g.setLineDash([16, 14]); g.stroke(); g.setLineDash([]);
  // the bike and its rider
  const x = 680, y = 470;
  g.fillStyle = '#111827'; for (const wx of [x - 70, x + 70]) { g.beginPath(); g.arc(wx, y, 34, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#9ca3af'; for (const wx of [x - 70, x + 70]) { g.beginPath(); g.arc(wx, y, 12, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = gear.bike; g.beginPath(); g.moveTo(x - 80, y - 20); g.lineTo(x + 60, y - 30); g.lineTo(x + 80, y - 5); g.lineTo(x - 70, y); g.fill();
  g.fillRect(x - 20, y - 62, 70, 34);
  g.fillStyle = gear.jacket; g.fillRect(x - 40, y - 130, 46, 76);
  g.fillStyle = '#1f2937'; g.fillRect(x - 36, y - 56, 22, 50);
  g.fillStyle = gear.helmet; g.beginPath(); g.arc(x - 16, y - 150, 30, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#0f172a'; g.fillRect(x - 4, y - 160, 22, 14);
}
