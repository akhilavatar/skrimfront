/**
 * Dharmakshetra — sharing: a "my Pandava" card picture, a battle card, and
 * "beat my score" challenge links that open the same level (or today's trial,
 * this week's challenge, or today's Chakravyuha) for a friend. Nothing is
 * stored on a server for a link, and a challenge link pays nothing extra:
 * the friend just plays the level as usual.
 */
import { BANNERS } from './unlocks';
export { saveFile, shareFile } from '../awaaz/clip';

const ORIGIN = () => (typeof window !== 'undefined' ? window.location.origin : '');
const MAX_SCORE = 3000;

/** A link to a level (or the daily trial, weekly challenge or Chakravyuha), with the score to beat. */
export function beatLink(level: number | 'daily' | 'weekly' | 'chakra', score: number, origin = ORIGIN()): string {
  return `${origin}/games/dharmakshetra?level=${level}&beat=${Math.max(0, Math.min(MAX_SCORE, Math.round(score)))}`;
}
export function readBeat(v: string | null): number | null {
  const n = Number(v);
  return v !== null && v !== '' && Number.isInteger(n) && n >= 0 && n <= MAX_SCORE ? n : null;
}

const BROTHER_COLOUR: Record<string, string> = { bhima: '#b91c1c', arjuna: '#1d4ed8', yudhishthira: '#ca8a04', nakula: '#0f766e', sahadeva: '#6d28d9' };
const BROTHER_EMOJI: Record<string, string> = { bhima: '🔨', arjuna: '🏹', yudhishthira: '🔱', nakula: '🐎', sahadeva: '👁️' };

function frame(g: CanvasRenderingContext2D, S: number, a: string, b: string) {
  const bg = g.createLinearGradient(0, 0, 0, S); bg.addColorStop(0, a); bg.addColorStop(1, '#1c1410');
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  // a painted border: dots on a red band, like a Kalamkari edge
  g.fillStyle = '#7f1d1d'; g.fillRect(0, 0, S, 44); g.fillRect(0, S - 44, S, 44); g.fillRect(0, 0, 44, S); g.fillRect(S - 44, 0, 44, S);
  g.fillStyle = b;
  for (let i = 22; i < S; i += 44) for (const [x, y] of [[i, 22], [i, S - 22], [22, i], [S - 22, i]]) { g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill(); }
}
const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((res, rej) => c.toBlob((x) => (x ? res(x) : rej(new Error('No picture'))), 'image/png'));

/** "My Pandava": the brother you fight as most, with your stars, punya and furthest level. */
export async function pandavaCard(o: { brother: string; brotherName: string; title: string; stars: number; punya: number; highest: number; part: string; bannerId?: string; lines: { stars: string; punya: string; level: string } }): Promise<Blob> {
  const S = 1080, c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d')!;
  const col = BROTHER_COLOUR[o.brother] ?? '#b91c1c';
  frame(g, S, col, '#facc15');
  g.textAlign = 'center';
  g.fillStyle = '#fde68a'; g.font = '900 64px system-ui, sans-serif'; g.fillText(o.title, S / 2, 150);
  // the brother: a painted figure with his weapon sign
  g.fillStyle = '#fef3c7'; g.beginPath(); g.arc(S / 2, 400, 170, 0, Math.PI * 2); g.fill();
  g.lineWidth = 10; g.strokeStyle = '#1c1410'; g.stroke();
  g.font = '200px system-ui, sans-serif'; g.fillText(BROTHER_EMOJI[o.brother] ?? '🪷', S / 2, 470);
  g.fillStyle = '#ffffff'; g.font = '900 96px system-ui, sans-serif'; g.fillText(o.brotherName, S / 2, 680);
  g.fillStyle = '#fde68a'; g.font = 'bold 40px system-ui, sans-serif'; g.fillText(o.part, S / 2, 740);
  const items = [[o.lines.stars, `★ ${o.stars.toLocaleString('en-IN')}`], [o.lines.punya, `🪷 ${o.punya.toLocaleString('en-IN')}`], [o.lines.level, o.highest.toLocaleString('en-IN')]];
  items.forEach(([label, value], i) => {
    const x = S / 2 + (i - 1) * 300;
    g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(x - 130, 790, 260, 150);
    g.fillStyle = '#ffffff'; g.font = '900 54px system-ui, sans-serif'; g.fillText(value, x, 870);
    g.fillStyle = 'rgba(255,255,255,0.7)'; g.font = 'bold 28px system-ui, sans-serif'; g.fillText(label.slice(0, 16), x, 915);
  });
  const banner = BANNERS.find((b) => b.id === o.bannerId);
  g.fillStyle = 'rgba(231,229,228,0.85)'; g.font = 'bold 30px system-ui, sans-serif';
  g.fillText(`${banner ? `${banner.emoji} ` : ''}Dharmakshetra · SkrimChat`, S / 2, 1000);
  return toBlob(c);
}

/** A battle card: the level, the stars and the score, with a line to beat. */
export async function battleCard(o: { title: string; level: string; brother: string; brotherName: string; stars: number; score: number; line: string }): Promise<Blob> {
  const S = 1080, c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d')!;
  frame(g, S, BROTHER_COLOUR[o.brother] ?? '#7f1d1d', '#facc15');
  g.textAlign = 'center';
  g.font = '220px system-ui, sans-serif'; g.fillText(BROTHER_EMOJI[o.brother] ?? '🪷', S / 2, 360);
  g.fillStyle = '#ffffff'; g.font = '900 76px system-ui, sans-serif'; g.fillText(o.title, S / 2, 520);
  g.fillStyle = '#fde68a'; g.font = '900 60px system-ui, sans-serif'; g.fillText(o.level.slice(0, 32), S / 2, 610);
  g.fillStyle = '#e7e5e4'; g.font = 'bold 42px system-ui, sans-serif'; g.fillText(o.brotherName, S / 2, 680);
  g.fillStyle = '#fde047'; g.font = '90px system-ui, sans-serif'; g.fillText('★'.repeat(o.stars) + '☆'.repeat(3 - o.stars), S / 2, 820);
  g.fillStyle = '#ffffff'; g.font = '900 64px system-ui, sans-serif'; g.fillText(o.score.toLocaleString('en-IN'), S / 2, 910);
  g.fillStyle = 'rgba(231,229,228,0.85)'; g.font = 'bold 32px system-ui, sans-serif'; g.fillText(o.line.slice(0, 44), S / 2, 1000);
  return toBlob(c);
}
