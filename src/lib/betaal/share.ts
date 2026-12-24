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

/** A square picture for the daily result: the night scene's colours, the result and the streak. */
export async function resultCard(o: { title: string; line: string; streakText: string; footer: string }): Promise<Blob> {
  const S = 1080, c = document.createElement('canvas');
  c.width = S; c.height = S;
  const g = c.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, S);
  sky.addColorStop(0, '#0b1030'); sky.addColorStop(0.7, '#24306a'); sky.addColorStop(1, '#3b3f7a');
  g.fillStyle = sky; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + (i % 5) * 0.12})`; g.beginPath(); g.arc((i * 97) % S, (i * 53) % 420, 2 + (i % 3), 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#fff6d5'; g.beginPath(); g.arc(220, 200, 90, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#163028'; g.beginPath(); g.ellipse(820, 360, 300, 150, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f4ead2'; g.beginPath(); g.roundRect(120, 520, S - 240, 400, 48); g.fill();
  g.textAlign = 'center'; g.fillStyle = '#2b1d12';
  g.font = 'bold 64px system-ui, sans-serif'; g.fillText(o.title.slice(0, 30), S / 2, 620);
  g.font = '96px system-ui, sans-serif'; g.fillText(o.line, S / 2, 760);
  g.font = 'bold 48px system-ui, sans-serif'; g.fillText(o.streakText.slice(0, 40), S / 2, 850);
  g.font = 'bold 38px system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillText(o.footer.slice(0, 50), S / 2, 1010);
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
