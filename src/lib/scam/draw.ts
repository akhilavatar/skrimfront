/**
 * UPI Scam Buster — draws a practice message on the cartoon phone. Messages
 * are drawn on a canvas, never shown as text that can be selected or copied,
 * so nobody can lift one as a ready-made scam text. Every message carries a
 * large PRACTICE stamp and a "not real" line, and addresses are drawn like
 * links but can't be tapped.
 */
import type { Kind } from './content';
import type { World } from './theme';

export interface PhoneView {
  kind: Kind;
  from: string;
  body: string;
  /** earlier messages in the same chat (a long con) */
  before?: string[];
  stamp: string;
  practiceLine: string;
  /** a word for the kind of screen, shown under the sender ("Text message", "Incoming call") */
  sub?: string;
  /** the amount on a payment screen, and whether it is a request to pay or money received */
  amount?: string;
  screen?: 'request' | 'received';
  /** words on the payment screen and the QR (already in the player's language) */
  labels?: { request: string; received: string; pay: string; decline: string; scan: string; onCall?: string };
  /** makes the QR picture (the same message always draws the same squares) */
  qrSeed?: number;
  /** clues to point at on the message itself (after a wrong answer, and in the practice round) */
  marks?: string[];
}

/** Words that show a clue, by clue: the marked words glow so the player sees where the trick is. */
const MARK_WORDS: Record<string, RegExp> = {
  rush: /^(today|tonight|now|urgent|urgently|immediately|fast|quick|quickly|minutes?|hours?|midnight|hurry|asap|आज|अभी|तुरंत|ఈరోజు|ఇప్పుడే|వెంటనే|இன்று|இப்போதே|உடனே|ಇಂದು|ಈಗಲೇ|ತಕ್ಷಣ)$/i,
  otp: /^(otp|code|codes)$/i,
  pin: /^(pin|upi)$/i,
  card: /^(card|cvv|expiry)$/i,
  threat: /^(blocked|block|cut|arrest|arrested|stop|stops|frozen|freeze|suspended|police|case|jail|cancelled|बंद)$/i,
  tooGood: /^(free|won|win|prize|lottery|reward|90%|guaranteed|bonus)$/i,
  prize: /^(won|prize|lottery|lucky|winner)$/i,
  secret: /^(secret|nobody|anyone|between)$/i,
  screen: /^(install|app|screen|share)$/i,
  contacts: /^(contacts|photos|gallery)$/i,
  apk: /^(apk|app)$/i,
};
const MONEY = /^₹/;

/** Whether a word should glow for the clues being pointed at. */
export function markWord(word: string, marks: string[] | undefined): boolean {
  if (!marks?.length) return false;
  const w = word.replace(/^[("'“‘]+|[)"'”’.,!?:;]+$/g, '');
  if (!w) return false;
  if ((marks.includes('link') || marks.includes('lookalike')) && LINK.test(word)) return true;
  if ((marks.includes('fee') || marks.includes('collect') || marks.includes('amount') || marks.includes('fakeCredit')) && MONEY.test(w)) return true;
  return marks.some((m) => MARK_WORDS[m]?.test(w));
}
/** Clues that are about who sent it: the sender line gets a ring. */
export const SENDER_MARKS = ['sender', 'fakeSender', 'newnum', 'hacked', 'lookalike'];

/** A made-up QR-like picture: random squares with the three corner marks. It encodes nothing. */
function drawQR(g: CanvasRenderingContext2D, x: number, y: number, size: number, seed: number) {
  g.fillStyle = '#ffffff'; rounded(g, x - 8, y - 8, size + 16, size + 16, 10); g.fill();
  const n = 21, c = size / n;
  let s = (seed >>> 0) || 7;
  const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
  g.fillStyle = '#111';
  const corner = (cx: number, cy: number) => {
    g.fillRect(x + cx * c, y + cy * c, 7 * c, 7 * c);
    g.fillStyle = '#fff'; g.fillRect(x + (cx + 1) * c, y + (cy + 1) * c, 5 * c, 5 * c);
    g.fillStyle = '#111'; g.fillRect(x + (cx + 2) * c, y + (cy + 2) * c, 3 * c, 3 * c);
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const inCorner = (i < 8 && j < 8) || (i > n - 9 && j < 8) || (i < 8 && j > n - 9);
    if (!inCorner && rnd() < 0.48) g.fillRect(x + i * c, y + j * c, Math.ceil(c), Math.ceil(c));
  }
  corner(0, 0); corner(n - 7, 0); corner(0, n - 7);
}

const LINK = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.(example|test)[.,!)]*$/i;

function rounded(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

/** Breaks text into lines that fit `maxW`; long words are kept whole. */
export function wrap(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const w of para.split(' ')) {
      const next = line ? `${line} ${w}` : w;
      if (g.measureText(next).width > maxW && line) { out.push(line); line = w; } else line = next;
    }
    out.push(line);
  }
  return out;
}

/** Draws a line of words, with addresses in link blue and underlined, and clue words glowing. */
function drawWords(g: CanvasRenderingContext2D, line: string, x: number, y: number, ink: string, marks?: string[], fs = 15) {
  let cx = x;
  const space = g.measureText(' ').width;
  for (const w of line.split(' ')) {
    const isLink = LINK.test(w);
    if (markWord(w, marks)) {
      const ww = g.measureText(w).width;
      g.fillStyle = 'rgba(250, 204, 21, 0.55)'; rounded(g, cx - 3, y - fs + 1, ww + 6, fs + 6, 5); g.fill();
      g.fillStyle = '#dc2626'; g.fillRect(cx - 1, y + 4, ww + 2, 2.5);
    }
    g.fillStyle = isLink ? '#2563eb' : ink;
    g.fillText(w, cx, y);
    const ww = g.measureText(w).width;
    if (isLink) { g.fillRect(cx, y + 3, ww, 1.5); }
    cx += ww + space;
  }
}

/** Sets the canvas size to its shown size (sharp on high-density screens) and returns the drawing size. */
export function fitCanvas(c: HTMLCanvasElement, light = false): { w: number; h: number; g: CanvasRenderingContext2D } | null {
  const g = c.getContext('2d');
  if (!g) return null;
  // light mode (older phones): draw at normal density, which is much less work
  const dpr = light ? 1 : Math.min(3, window.devicePixelRatio || 1);
  const w = c.clientWidth || 320, h = c.clientHeight || 560;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w, h, g };
}

export function drawPhone(c: HTMLCanvasElement, v: PhoneView, theme: World, opts: { big?: boolean; light?: boolean } = {}) {
  const fit = fitCanvas(c, opts.light);
  if (!fit) return;
  const { w, h, g } = fit;
  g.clearRect(0, 0, w, h);
  // the phone
  const pw = Math.min(w - 16, 380), ph = h - 12, px = (w - pw) / 2, py = 6;
  g.fillStyle = '#0b0b0f'; rounded(g, px, py, pw, ph, 30); g.fill();
  const sx = px + 10, sy = py + 10, sw = pw - 20, sh = ph - 20;
  const wall = g.createLinearGradient(0, sy, 0, sy + sh);
  wall.addColorStop(0, theme.wall[0]); wall.addColorStop(1, theme.wall[1]);
  g.fillStyle = wall; rounded(g, sx, sy, sw, sh, 22); g.fill();
  g.save(); rounded(g, sx, sy, sw, sh, 22); g.clip();
  // status bar
  g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = '600 12px system-ui, sans-serif'; g.textBaseline = 'middle';
  g.fillText('9:41', sx + 18, sy + 16);
  g.textAlign = 'right'; g.fillText('▂▄▆ 🔋', sx + sw - 16, sy + 16); g.textAlign = 'left';
  // header: who it is from
  const hy = sy + 34;
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(sx, hy, sw, 54);
  g.fillStyle = theme.accent; g.beginPath(); g.arc(sx + 30, hy + 27, 16, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#111'; g.font = '800 15px system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText((v.from.replace(/[^A-Za-z\u0900-\u0D7F]/g, '')[0] || '#').toUpperCase(), sx + 30, hy + 28);
  g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '700 14px system-ui, sans-serif';
  const name = v.from.length > 30 ? `${v.from.slice(0, 29)}…` : v.from;
  g.fillText(name, sx + 54, hy + 20);
  if (v.marks?.some((m) => SENDER_MARKS.includes(m) && m !== 'lookalike') || (v.marks?.includes('lookalike') && !/[a-z0-9-]+\.(example|test)/i.test(v.body))) {
    const nw = g.measureText(name).width;
    g.strokeStyle = '#facc15'; g.lineWidth = 2.5; rounded(g, sx + 48, hy + 6, nw + 14, 26, 9); g.stroke();
  }
  if (v.sub) { g.fillStyle = 'rgba(255,255,255,0.65)'; g.font = '12px system-ui, sans-serif'; g.fillText(v.sub, sx + 54, hy + 38); }
  // the messages
  const fs = opts.big ? 18 : 15, lh = Math.round(fs * 1.4);
  g.font = `${fs}px system-ui, sans-serif`; g.textBaseline = 'alphabetic';
  const bw = sw - 40;
  const bubbles = [...(v.before ?? []), v.body];
  // lay out from the bottom of the earlier ones, so the newest message is always in view
  const laid = bubbles.map((b) => wrap(g, b, bw - 24));
  const heights = laid.map((ls) => ls.length * lh + 20);
  let top = hy + 66;
  const bottom = sy + sh - 44;
  // a payment screen: the amount big, with Pay and Decline drawn (they can't be pressed)
  if (v.kind === 'collect' && v.amount && v.labels) {
    const received = v.screen === 'received';
    g.fillStyle = 'rgba(255,255,255,0.95)'; rounded(g, sx + 14, top, sw - 28, received ? 96 : 140, 18); g.fill();
    g.textAlign = 'center';
    g.fillStyle = received ? '#15803d' : '#6b7280'; g.font = '700 13px system-ui, sans-serif';
    g.fillText(received ? v.labels.received : v.labels.request, sx + sw / 2, top + 24);
    g.fillStyle = received ? '#15803d' : '#111827'; g.font = `900 ${fs + 16}px system-ui, sans-serif`;
    g.fillText(v.amount, sx + sw / 2, top + 66);
    if (!received) {
      const bwid = (sw - 64) / 2;
      g.fillStyle = '#e5e7eb'; rounded(g, sx + 24, top + 90, bwid, 36, 12); g.fill();
      g.fillStyle = '#2563eb'; rounded(g, sx + 40 + bwid, top + 90, bwid, 36, 12); g.fill();
      g.font = '800 14px system-ui, sans-serif';
      g.fillStyle = '#374151'; g.fillText(v.labels.decline, sx + 24 + bwid / 2, top + 113);
      g.fillStyle = '#fff'; g.fillText(v.labels.pay, sx + 40 + bwid * 1.5, top + 113);
    }
    g.textAlign = 'left'; g.font = `${fs}px system-ui, sans-serif`;
    top += (received ? 96 : 140) + 12;
  }
  // a call: a green "on call" strip with a timer and a red end button
  if (v.kind === 'call') {
    g.fillStyle = 'rgba(22,163,74,0.9)'; rounded(g, sx + 14, top, sw - 28, 44, 14); g.fill();
    g.fillStyle = '#fff'; g.font = '700 13px system-ui, sans-serif';
    g.fillText(`📞 ${v.labels?.onCall ?? ''}`, sx + 26, top + 27);
    g.fillStyle = '#dc2626'; g.beginPath(); g.arc(sx + sw - 38, top + 22, 13, 0, Math.PI * 2); g.fill();
    g.font = `${fs}px system-ui, sans-serif`;
    top += 56;
  }
  // a QR code (made-up squares, it encodes nothing)
  if (v.kind === 'qr') {
    const size = Math.min(150, sw * 0.45);
    drawQR(g, sx + (sw - size) / 2, top + 8, size, v.qrSeed ?? 7);
    if (v.labels) { g.fillStyle = '#fff'; g.font = '700 12px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(v.labels.scan, sx + sw / 2, top + size + 34); g.textAlign = 'left'; }
    g.font = `${fs}px system-ui, sans-serif`;
    top += size + 44;
  }
  let y = Math.max(top, bottom - heights.reduce((a, b) => a + b + 10, 0));
  laid.forEach((lines, i) => {
    const bh = heights[i], last = i === laid.length - 1;
    if (y + bh < top) { y += bh + 10; return; }
    g.fillStyle = last ? '#ffffff' : 'rgba(255,255,255,0.82)'; rounded(g, sx + 14, y, bw, bh, 16); g.fill();
    lines.forEach((ln, j) => drawWords(g, ln, sx + 26, y + 10 + fs + j * lh, '#111827', last ? v.marks : undefined, fs));
    y += bh + 10;
  });
  // the PRACTICE stamp and the "not real" line
  g.save();
  g.translate(sx + sw / 2, sy + sh / 2); g.rotate(-0.32);
  g.strokeStyle = 'rgba(220,38,38,0.55)'; g.lineWidth = 4; g.fillStyle = 'rgba(220,38,38,0.40)';
  g.font = `900 ${Math.round(sw / 6.5)}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const tw = g.measureText(v.stamp).width;
  rounded(g, -tw / 2 - 14, -sw / 12 - 6, tw + 28, sw / 6 + 12, 10); g.stroke();
  g.fillText(v.stamp, 0, 2);
  g.restore();
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(sx, sy + sh - 30, sw, 30);
  g.fillStyle = '#fecaca'; g.font = '700 12px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(`⚠ ${v.practiceLine}`, sx + sw / 2, sy + sh - 15);
  g.textAlign = 'left';
  g.restore();
}
