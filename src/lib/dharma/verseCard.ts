/**
 * Speaking Krishna round 5: a verse as a picture to keep or send (4:5, like a
 * post): the Sanskrit in your script, its Roman letters, the meaning, and the
 * chapter and verse, on a dawn background with a lotus drawn in gold. No
 * picture of Krishna (no faces on cards), nothing downloaded.
 */
import { toIast, toScript, type SanskritScript } from './script';

/** Pure: words laid into lines no wider than max, using the given measure. */
export function wrapWords(text: string, max: number, measure: (s: string) => number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (line && measure(next) > max) { lines.push(line); line = w; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export interface CardVerse { chapter: number; verse: number; sa: string[]; en: string }

const W = 1080;
const H = 1350;

function lotus(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(245, 196, 90, 0.9)';
  ctx.lineWidth = 3;
  for (let i = -3; i <= 3; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 9);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(r * 0.35, -r * 0.55, 0, -r);
    ctx.quadraticCurveTo(-r * 0.35, -r * 0.55, 0, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.moveTo(-r * 1.1, 4);
  ctx.quadraticCurveTo(0, r * 0.3, r * 1.1, 4);
  ctx.stroke();
  ctx.restore();
}

/** Draws the card; returns a PNG. */
export async function verseCardImage(v: CardVerse, script: SanskritScript): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no canvas');
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#1b1538'); sky.addColorStop(0.55, '#4a2a55'); sky.addColorStop(0.85, '#c2693f'); sky.addColorStop(1, '#f3b36b');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, H * 0.98, 20, W / 2, H * 0.98, W * 0.7);
  glow.addColorStop(0, 'rgba(255, 214, 140, 0.55)'); glow.addColorStop(1, 'rgba(255, 214, 140, 0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(245, 196, 90, 0.7)'; ctx.lineWidth = 4;
  ctx.strokeRect(40, 40, W - 80, H - 80);
  ctx.lineWidth = 1.5; ctx.strokeRect(56, 56, W - 112, H - 112);

  lotus(ctx, W / 2, 190, 70);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f7d27a';
  ctx.font = '600 34px system-ui, sans-serif';
  ctx.fillText(`Bhagavad Gita ${v.chapter}.${v.verse}`, W / 2, 262);

  let y = 360;
  const saFont = script === 'latn' ? 'italic 44px Georgia, serif' : '600 50px "Noto Sans Devanagari", "Noto Sans Telugu", "Noto Sans Kannada", "Noto Sans Tamil", system-ui, sans-serif';
  ctx.font = saFont;
  ctx.fillStyle = '#fff4dc';
  for (const half of v.sa) {
    for (const line of wrapWords(toScript(half, script), W - 200, (s) => ctx.measureText(s).width)) {
      ctx.fillText(line, W / 2, y);
      y += script === 'latn' ? 58 : 70;
    }
  }
  if (script !== 'latn') {
    y += 12;
    ctx.font = 'italic 30px Georgia, serif';
    ctx.fillStyle = 'rgba(255, 244, 220, 0.72)';
    for (const half of v.sa) {
      for (const line of wrapWords(toIast(half), W - 220, (s) => ctx.measureText(s).width)) { ctx.fillText(line, W / 2, y); y += 40; }
    }
  }
  y += 40;
  ctx.fillStyle = 'rgba(245, 196, 90, 0.8)';
  ctx.fillRect(W / 2 - 60, y - 20, 120, 2);
  y += 36;
  ctx.font = '400 36px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  const lines = wrapWords(v.en, W - 220, (s) => ctx.measureText(s).width);
  const room = Math.floor((H - 150 - y) / 50);
  const shown = lines.length > room ? [...lines.slice(0, room - 1), `${lines[room - 1]}…`] : lines;
  for (const line of shown) { ctx.fillText(line, W / 2, y); y += 50; }

  ctx.font = '500 26px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.fillText('Meaning in plain words · Skrim', W / 2, H - 92);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'));
}

/** Opens the phone's share sheet with the picture, or saves it where sharing files isn't possible. */
export async function shareVerseCard(v: CardVerse, script: SanskritScript): Promise<'shared' | 'saved'> {
  const blob = await verseCardImage(v, script);
  const file = new File([blob], `gita-${v.chapter}-${v.verse}.png`, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: `Bhagavad Gita ${v.chapter}.${v.verse}` });
      return 'shared';
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return 'shared';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'saved';
}
