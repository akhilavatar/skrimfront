/**
 * Vikram aur Betaal — sharing. A "solved it" message and picture for the
 * daily riddle that show the night's result and your streak without giving
 * the answer away, and "can you solve this?" links to any puzzle on the path.
 */
import { PUZZLES_AVAILABLE } from './puzzles';

const ORIGIN = () => (typeof window !== 'undefined' ? window.location.origin : '');

/** The result line, like "🌙 Betaal 42 ✅ 🔥7", with nothing about the answer. */
export function resultLine(riddleNo: number, correct: boolean, saved: boolean, streak: number): string {
  const mark = correct ? '✅' : saved ? '🛡️' : '❌';
  return `🌙 Betaal ${riddleNo} ${mark}${streak > 0 ? ` 🔥${streak}` : ''}`;
}

export function gameLink(origin = ORIGIN()): string { return `${origin}/games/betaal`; }

/** A link that opens one puzzle of the path for a friend. */
export function puzzleLink(level: number, origin = ORIGIN()): string { return `${origin}/games/betaal?puzzle=${level}`; }
export function readPuzzle(v: string | null): number | null {
  const n = Number(v);
  return v !== null && Number.isInteger(n) && n >= 1 && n <= PUZZLES_AVAILABLE ? n : null;
}

/**
 * Round 10: the share pictures are painted like the game's night scene: a deep sky with stars,
 * the moon with its glow, far hills, the old banyan with hanging roots (and, on the tree card,
 * your lanterns, bells and ribbons), the forest path, King Vikram with Betaal on his back as
 * silhouettes in moonlight, and a soft mist. Drawn on a canvas in code, no picture files.
 */
export interface PaintTree { lanterns: number; bells: number; ribbons: number }
export function paintNight(g: CanvasRenderingContext2D, S: number, tree?: PaintTree) {
  const sky = g.createLinearGradient(0, 0, 0, S);
  sky.addColorStop(0, '#070b24'); sky.addColorStop(0.55, '#1c2660'); sky.addColorStop(1, '#2f3470');
  g.fillStyle = sky; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,250,235,${0.25 + (i % 6) * 0.11})`; g.beginPath(); g.arc((i * 137) % S, (i * 71) % (S * 0.45), 1.2 + (i % 3) * 0.9, 0, Math.PI * 2); g.fill(); }
  // the moon: a soft glow, then the disc with a faint warm edge
  const mx = S * 0.2, my = S * 0.4; // low over the hills, so the text panel at the top never hides it
  const glow = g.createRadialGradient(mx, my, 0, mx, my, S * 0.26);
  glow.addColorStop(0, 'rgba(255,240,200,0.55)'); glow.addColorStop(1, 'rgba(255,240,200,0)');
  g.fillStyle = glow; g.fillRect(0, 0, S, S);
  g.fillStyle = '#fff4d0'; g.beginPath(); g.arc(mx, my, S * 0.075, 0, Math.PI * 2); g.fill();
  // far hills, softened
  g.fillStyle = '#232d64'; g.beginPath(); g.moveTo(0, S * 0.6); g.quadraticCurveTo(S * 0.25, S * 0.48, S * 0.5, S * 0.57); g.quadraticCurveTo(S * 0.78, S * 0.5, S, S * 0.56); g.lineTo(S, S); g.lineTo(0, S); g.fill();
  // the banyan: trunk, canopy and hanging roots, lit from the moon's side
  const tx = S * 0.76;
  g.fillStyle = '#2a1d2e'; g.beginPath(); g.moveTo(tx - S * 0.03, S * 0.78); g.bezierCurveTo(tx - S * 0.04, S * 0.6, tx - S * 0.05, S * 0.45, tx - S * 0.02, S * 0.36); g.lineTo(tx + S * 0.03, S * 0.36); g.bezierCurveTo(tx + S * 0.05, S * 0.5, tx + S * 0.03, S * 0.62, tx + S * 0.05, S * 0.78); g.fill();
  for (const [dx, dy, rx, ry, c] of [[0, 0.3, 0.25, 0.13, '#14302a'], [-0.12, 0.27, 0.14, 0.09, '#1b3d33'], [0.12, 0.26, 0.14, 0.09, '#183a30'], [-0.04, 0.22, 0.12, 0.07, '#21473b']] as const) {
    g.fillStyle = c; g.beginPath(); g.ellipse(tx + S * dx, S * dy, S * rx, S * ry, 0, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = 'rgba(255,240,200,0.18)'; g.lineWidth = S * 0.006; g.beginPath(); g.ellipse(tx - S * 0.02, S * 0.29, S * 0.24, S * 0.12, 0, Math.PI * 1.05, Math.PI * 1.45); g.stroke();
  g.strokeStyle = '#3a2a33'; g.lineWidth = S * 0.003;
  for (let i = 0; i < 9; i++) { const x = tx + S * (-0.2 + i * 0.05); g.beginPath(); g.moveTo(x, S * 0.33); g.quadraticCurveTo(x + 6, S * 0.45, x - 3, S * (0.52 + (i % 3) * 0.04)); g.stroke(); }
  if (tree) {
    const spots = (n: number, seed: number) => Array.from({ length: n }, (_, i) => [tx + S * (-0.2 + ((i * 37 + seed) % 40) / 100), S * (0.22 + ((i * 53 + seed) % 14) / 100)] as const);
    for (const [x, y] of spots(tree.ribbons, 11)) { g.strokeStyle = ['#e0457b', '#f2c230', '#36b37e', '#4f8cff'][Math.round(x) % 4]; g.lineWidth = S * 0.006; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + S * 0.01, y + S * 0.04, x - S * 0.005, y + S * 0.07); g.stroke(); }
    for (const [x, y] of spots(tree.bells, 29)) { g.fillStyle = '#d8a93a'; g.beginPath(); g.moveTo(x - S * 0.012, y + S * 0.02); g.quadraticCurveTo(x, y - S * 0.015, x + S * 0.012, y + S * 0.02); g.fill(); }
    for (const [x, y] of spots(tree.lanterns, 3)) {
      const lg = g.createRadialGradient(x, y, 0, x, y, S * 0.03); lg.addColorStop(0, 'rgba(255,200,110,0.8)'); lg.addColorStop(1, 'rgba(255,200,110,0)');
      g.fillStyle = lg; g.fillRect(x - S * 0.03, y - S * 0.03, S * 0.06, S * 0.06);
      g.fillStyle = '#ffcf6b'; g.fillRect(x - S * 0.006, y - S * 0.008, S * 0.012, S * 0.016);
    }
  }
  // ground and the path
  g.fillStyle = '#12183a'; g.beginPath(); g.moveTo(0, S * 0.8); g.quadraticCurveTo(S * 0.3, S * 0.75, S * 0.55, S * 0.8); g.quadraticCurveTo(S * 0.8, S * 0.84, S, S * 0.79); g.lineTo(S, S); g.lineTo(0, S); g.fill();
  const path = g.createLinearGradient(0, S * 0.75, 0, S); path.addColorStop(0, '#6d5a8a'); path.addColorStop(1, '#a58e6e');
  g.fillStyle = path; g.beginPath(); g.moveTo(S * 0.35, S); g.bezierCurveTo(S * 0.42, S * 0.9, S * 0.5, S * 0.82, S * 0.62, S * 0.79); g.lineTo(S * 0.66, S * 0.8); g.bezierCurveTo(S * 0.57, S * 0.85, S * 0.53, S * 0.92, S * 0.56, S); g.fill();
  // King Vikram walking with Betaal on his back, as moonlit silhouettes
  const vx = S * 0.44, vy = S * 0.79, k = S / 1080;
  g.fillStyle = '#0d0f22';
  g.beginPath(); g.ellipse(vx, vy - 150 * k, 34 * k, 70 * k, 0, 0, Math.PI * 2); g.fill(); // body and robe
  g.beginPath(); g.arc(vx, vy - 236 * k, 22 * k, 0, Math.PI * 2); g.fill(); // head
  g.beginPath(); g.moveTo(vx - 18 * k, vy - 258 * k); g.lineTo(vx - 10 * k, vy - 284 * k); g.lineTo(vx, vy - 266 * k); g.lineTo(vx + 10 * k, vy - 284 * k); g.lineTo(vx + 18 * k, vy - 258 * k); g.fill(); // crown
  g.fillRect(vx - 22 * k, vy - 90 * k, 14 * k, 90 * k); g.fillRect(vx + 8 * k, vy - 90 * k, 14 * k, 86 * k); // legs
  g.beginPath(); g.moveTo(vx + 30 * k, vy - 200 * k); g.quadraticCurveTo(vx + 80 * k, vy - 120 * k, vx + 56 * k, vy - 40 * k); g.lineTo(vx + 24 * k, vy - 80 * k); g.fill(); // cape
  g.fillStyle = 'rgba(232,240,255,0.92)'; // Betaal, pale, riding on his back
  g.beginPath(); g.ellipse(vx + 34 * k, vy - 236 * k, 26 * k, 34 * k, -0.4, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(vx + 52 * k, vy - 282 * k, 20 * k, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#1b2350'; g.beginPath(); g.arc(vx + 46 * k, vy - 285 * k, 4 * k, 0, Math.PI * 2); g.arc(vx + 58 * k, vy - 285 * k, 4 * k, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255,244,208,0.55)'; g.lineWidth = 3 * k; g.beginPath(); g.arc(vx, vy - 236 * k, 22 * k, Math.PI * 0.9, Math.PI * 1.5); g.stroke(); // moon rim on the king
  // mist
  const mist = g.createLinearGradient(0, S * 0.74, 0, S * 0.9); mist.addColorStop(0, 'rgba(210,222,255,0)'); mist.addColorStop(0.5, 'rgba(210,222,255,0.16)'); mist.addColorStop(1, 'rgba(210,222,255,0)');
  g.fillStyle = mist; g.fillRect(0, S * 0.74, S, S * 0.16);
}

/** A square picture for the daily result: the painted night scene, the result and the streak. */
export async function resultCard(o: { title: string; line: string; streakText: string; footer: string }): Promise<Blob> {
  const S = 1080, c = document.createElement('canvas');
  c.width = S; c.height = S;
  const g = c.getContext('2d')!;
  paintNight(g, S);
  // the text sits at the top, so the king, Betaal and the banyan stay in view below
  g.fillStyle = 'rgba(244,234,210,0.94)'; g.beginPath(); g.roundRect(120, 50, S - 240, 300, 48); g.fill();
  g.textAlign = 'center'; g.fillStyle = '#2b1d12';
  g.font = 'bold 56px system-ui, sans-serif'; g.fillText(o.title.slice(0, 30), S / 2, 130);
  g.font = '80px system-ui, sans-serif'; g.fillText(o.line, S / 2, 235);
  g.font = 'bold 44px system-ui, sans-serif'; g.fillText(o.streakText.slice(0, 40), S / 2, 310);
  g.font = 'bold 36px system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillText(o.footer.slice(0, 50), S / 2, 1030);
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('No picture'))), 'image/png'));
}

/** Round 10: a picture of your Betaal's Tree, with its lanterns, bells and ribbons. */
export async function treeCard(o: { title: string; line: string; footer: string; tree: PaintTree }): Promise<Blob> {
  const S = 1080, c = document.createElement('canvas');
  c.width = S; c.height = S;
  const g = c.getContext('2d')!;
  paintNight(g, S, o.tree);
  g.fillStyle = 'rgba(244,234,210,0.94)'; g.beginPath(); g.roundRect(80, 40, S - 160, 150, 40); g.fill();
  g.textAlign = 'center'; g.fillStyle = '#2b1d12';
  g.font = 'bold 54px system-ui, sans-serif'; g.fillText(o.title.slice(0, 32), S / 2, 110);
  g.font = 'bold 38px system-ui, sans-serif'; g.fillText(o.line.slice(0, 48), S / 2, 164);
  g.font = 'bold 36px system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillText(o.footer.slice(0, 50), S / 2, 1050);
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('No picture'))), 'image/png'));
}

/** Shares text (and a picture where the phone allows); falls back to copying the text. Returns how it went. */
export async function shareOut(text: string, picture?: Blob): Promise<'shared' | 'copied' | 'failed'> {
  try {
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (picture && nav.canShare) {
      const file = new File([picture], 'betaal.png', { type: 'image/png' });
      if (nav.canShare({ files: [file] })) { await nav.share({ files: [file], text }); return 'shared'; }
    }
    if (nav.share) { await nav.share({ text }); return 'shared'; }
  } catch (e) { if ((e as Error).name === 'AbortError') return 'failed'; }
  try { await navigator.clipboard.writeText(text); return 'copied'; } catch { return 'failed'; }
}
