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
  /** the phone case colour picked with shield points (round 9) */
  caseColor?: string;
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
  labels?: { request: string; received: string; pay: string; decline: string; scan: string; onCall?: string;
    typing?: string; video?: string; ordered?: string; shipped?: string; out?: string; prize?: string; scanPay?: string; caller?: string };
  /** the sender is typing (a moment before a chat message shows) */
  typing?: boolean;
  /** seconds into a call, for the call timer */
  callSeconds?: number;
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

/** Which screen a message is shown on: each kind of message looks like its own app (round 4). */
export type Screen = 'sms' | 'chat' | 'pay' | 'qr' | 'call' | 'video' | 'web' | 'popup' | 'track';
export function screenFor(v: Pick<PhoneView, 'kind' | 'from' | 'body'>): Screen {
  if (/video call/i.test(v.from)) return 'video';
  if (v.kind === 'call' || /\((call|caller ID)\)/i.test(v.from) || /^(Caller|Recorded voice):/i.test(v.body)) return 'call';
  if (v.kind === 'collect') return 'pay';
  if (v.kind === 'qr') return 'qr';
  if (v.kind === 'kyc') return /[a-z0-9-]+\.(example|test)/i.test(v.body) ? 'web' : 'sms';
  if (v.kind === 'prize') return 'popup';
  if (v.kind === 'courier') return 'track';
  if (v.kind === 'chat' || v.kind === 'job' || v.kind === 'family') return 'chat';
  return 'sms';
}
/** The address a web page message points at (shown in the browser's address bar), if any. */
export function addressIn(body: string): string | null {
  const m = body.match(/[a-z0-9-]+(\.[a-z0-9-]+)*\.(example|test)/i);
  return m ? m[0] : null;
}

const FONT = 'system-ui, sans-serif';
const initial = (from: string) => (from.replace(/[^A-Za-z\u0900-\u0D7F]/g, '')[0] || '#').toUpperCase();

/** The phone itself (body, glass, notch) around a screen; returns the screen's box. */
export function drawPhoneBody(g: CanvasRenderingContext2D, px: number, py: number, pw: number, ph: number, color = '#0b0b0f') {
  g.fillStyle = color; rounded(g, px, py, pw, ph, 30); g.fill();
  // a thin lighter rim so the phone reads as an object
  g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1.5; rounded(g, px + 1, py + 1, pw - 2, ph - 2, 29); g.stroke();
  return { sx: px + 10, sy: py + 10, sw: pw - 20, sh: ph - 20 };
}

/** Draws one practice message as the screen of its kind, inside the box (sx, sy, sw, sh). */
export function drawScreen(g: CanvasRenderingContext2D, box: { sx: number; sy: number; sw: number; sh: number }, v: PhoneView, theme: World, opts: { big?: boolean } = {}) {
  const { sx, sy, sw, sh } = box;
  const scr = screenFor(v);
  const dark = scr === 'call' || scr === 'video';
  const wall = g.createLinearGradient(0, sy, 0, sy + sh);
  if (dark) { wall.addColorStop(0, '#0f172a'); wall.addColorStop(1, scr === 'video' ? '#1c1917' : '#14532d'); }
  else if (scr === 'chat') { wall.addColorStop(0, '#0b3b36'); wall.addColorStop(1, '#134e4a'); }
  else if (scr === 'web' || scr === 'track') { wall.addColorStop(0, '#f1f5f9'); wall.addColorStop(1, '#e2e8f0'); }
  else { wall.addColorStop(0, theme.wall[0]); wall.addColorStop(1, theme.wall[1]); }
  g.fillStyle = wall; rounded(g, sx, sy, sw, sh, 22); g.fill();
  g.save(); rounded(g, sx, sy, sw, sh, 22); g.clip();
  const light = scr === 'web' || scr === 'track';
  // status bar
  g.fillStyle = light ? 'rgba(15,23,42,0.8)' : 'rgba(255,255,255,0.85)'; g.font = `600 12px ${FONT}`; g.textBaseline = 'middle';
  g.fillText('9:41', sx + 18, sy + 16);
  g.textAlign = 'right'; g.fillText('▂▄▆ 🔋', sx + sw - 16, sy + 16); g.textAlign = 'left';
  const fs = opts.big ? 18 : 15, lh = Math.round(fs * 1.4);
  const senderRing = v.marks?.some((m) => SENDER_MARKS.includes(m) && m !== 'lookalike') || (v.marks?.includes('lookalike') && !addressIn(v.body));
  const L = v.labels;
  let top = sy + 34;
  const bottom = sy + sh - 44;

  // ---- the header of each app
  const header = (bg: string, avatar: string, title: string, sub?: string, icon?: string) => {
    g.fillStyle = bg; g.fillRect(sx, top, sw, 54);
    g.fillStyle = avatar; g.beginPath(); g.arc(sx + 30, top + 27, 16, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#111'; g.font = `800 15px ${FONT}`; g.textAlign = 'center';
    g.fillText(icon ?? initial(v.from), sx + 30, top + 28);
    g.textAlign = 'left'; g.fillStyle = light ? '#0f172a' : '#fff'; g.font = `700 14px ${FONT}`;
    const name = title.length > 30 ? `${title.slice(0, 29)}…` : title;
    g.fillText(name, sx + 54, top + 20);
    if (senderRing) { const nw = g.measureText(name).width; g.strokeStyle = '#facc15'; g.lineWidth = 2.5; rounded(g, sx + 48, top + 6, nw + 14, 26, 9); g.stroke(); }
    if (sub) { g.fillStyle = light ? 'rgba(15,23,42,0.6)' : 'rgba(255,255,255,0.65)'; g.font = `12px ${FONT}`; g.fillText(sub, sx + 54, top + 38); }
    top += 66;
  };

  // ---- bubbles of text (newest at the bottom, so it is always in view)
  const bubbles = (texts: string[], style: 'sms' | 'chat' | 'card' | 'caption', end = bottom) => {
    g.font = `${fs}px ${FONT}`; g.textBaseline = 'alphabetic';
    const bw = sw - (style === 'chat' ? 56 : 40);
    const laid = texts.map((b) => wrap(g, b, bw - 24));
    const heights = laid.map((ls) => ls.length * lh + (style === 'chat' ? 30 : 20));
    let y = Math.max(top, end - heights.reduce((a, b) => a + b + 10, 0));
    laid.forEach((lines, i) => {
      const bh = heights[i], last = i === laid.length - 1;
      if (y + bh < top) { y += bh + 10; return; }
      const bx = sx + 14;
      g.fillStyle = style === 'caption' ? 'rgba(0,0,0,0.55)' : style === 'chat' ? (last ? '#ffffff' : 'rgba(255,255,255,0.85)') : last ? '#ffffff' : 'rgba(255,255,255,0.82)';
      rounded(g, bx, y, bw, bh, style === 'chat' ? 12 : 16); g.fill();
      if (style === 'chat') { g.beginPath(); g.moveTo(bx, y + 6); g.lineTo(bx - 8, y); g.lineTo(bx + 10, y); g.closePath(); g.fill(); }
      const color = style === 'caption' ? '#ffffff' : '#111827';
      lines.forEach((ln, j) => drawWords(g, ln, bx + 12, y + 10 + fs + j * lh, color, last ? v.marks : undefined, fs));
      if (style === 'chat') { g.fillStyle = '#64748b'; g.font = `11px ${FONT}`; g.textAlign = 'right'; g.fillText('9:41 ✓✓', bx + bw - 10, y + bh - 8); g.textAlign = 'left'; g.font = `${fs}px ${FONT}`; }
      y += bh + 10;
    });
  };

  const texts = [...(v.before ?? []), v.body];
  if (scr === 'sms') {
    header('rgba(0,0,0,0.25)', theme.accent, v.from, v.sub);
    bubbles(texts, 'sms');
  } else if (scr === 'chat') {
    header('#075e54', '#a7f3d0', v.from, v.typing ? (L?.typing ?? 'typing…') : v.sub, v.kind === 'job' ? '💼' : v.kind === 'family' ? '❤' : undefined);
    if (v.typing) {
      // three dots in a bubble while they type
      g.fillStyle = '#ffffff'; rounded(g, sx + 14, bottom - 40, 70, 34, 14); g.fill();
      g.fillStyle = '#94a3b8'; [0, 1, 2].forEach((k) => { g.beginPath(); g.arc(sx + 34 + k * 15, bottom - 23, 4, 0, Math.PI * 2); g.fill(); });
      // earlier messages of a long con stay above the dots
      if (v.before?.length) bubbles(v.before, 'chat', bottom - 50);
    } else bubbles(texts, 'chat');
  } else if (scr === 'pay') {
    header('rgba(0,0,0,0.25)', theme.accent, v.from, v.sub);
    if (v.amount && L) {
      const received = v.screen === 'received';
      g.fillStyle = 'rgba(255,255,255,0.97)'; rounded(g, sx + 14, top, sw - 28, received ? 96 : 140, 18); g.fill();
      g.textAlign = 'center';
      g.fillStyle = received ? '#15803d' : '#6b7280';
      fitText(g, received ? L.received : L.request, sx + sw / 2, top + 24, sw - 48, 700, 13);
      g.fillStyle = received ? '#15803d' : '#111827'; g.font = `900 ${fs + 16}px ${FONT}`;
      g.fillText(v.amount, sx + sw / 2, top + 66);
      if (!received) {
        const bwid = (sw - 64) / 2;
        g.fillStyle = '#e5e7eb'; rounded(g, sx + 24, top + 90, bwid, 36, 12); g.fill();
        g.fillStyle = '#2563eb'; rounded(g, sx + 40 + bwid, top + 90, bwid, 36, 12); g.fill();
        g.font = `800 14px ${FONT}`;
        g.fillStyle = '#374151'; g.fillText(L.decline, sx + 24 + bwid / 2, top + 113);
        g.fillStyle = '#fff'; g.fillText(L.pay, sx + 40 + bwid * 1.5, top + 113);
      }
      g.textAlign = 'left';
      top += (received ? 96 : 140) + 12;
    }
    bubbles(texts, 'sms');
  } else if (scr === 'qr') {
    header('rgba(0,0,0,0.25)', theme.accent, v.from, v.sub);
    // a "Scan & Pay" stand like the ones on shop counters, with the made-up QR on it
    const size = Math.min(140, sw * 0.42), cw = size + 44, cx = sx + (sw - cw) / 2;
    g.fillStyle = '#f8fafc'; rounded(g, cx, top, cw, size + 66, 14); g.fill();
    g.fillStyle = theme.accent; rounded(g, cx, top, cw, 26, 14); g.fill(); g.fillRect(cx, top + 14, cw, 12);
    g.fillStyle = '#111'; g.font = `800 12px ${FONT}`; g.textAlign = 'center'; g.fillText(L?.scanPay ?? 'Scan & Pay', cx + cw / 2, top + 17);
    drawQR(g, cx + 22, top + 36, size, v.qrSeed ?? 7);
    if (L) { g.fillStyle = '#334155'; fitText(g, L.scan, cx + cw / 2, top + size + 58, cw - 12, 700, 11); }
    g.textAlign = 'left';
    top += size + 78;
    bubbles(texts, 'sms');
  } else if (scr === 'call' || scr === 'video') {
    // a call screen: big caller picture, name, timer, buttons; what they say as a caption
    const cyc = top + 70;
    if (scr === 'video') {
      // a dark "officer" shape on a video call, with a red REC dot
      g.fillStyle = '#292524'; rounded(g, sx + 18, top, sw - 36, 150, 14); g.fill();
      g.fillStyle = '#57534e'; g.beginPath(); g.arc(sx + sw / 2, top + 58, 28, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(sx + sw / 2, top + 140, 58, 44, 0, Math.PI, 0); g.fill();
      g.fillStyle = '#dc2626'; g.beginPath(); g.arc(sx + 34, top + 16, 5, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.font = `700 11px ${FONT}`; g.fillText(L?.video ?? 'Video call', sx + 44, top + 20);
    } else {
      g.fillStyle = 'rgba(255,255,255,0.15)'; g.beginPath(); g.arc(sx + sw / 2, cyc, 44, 0, Math.PI * 2); g.fill();
      g.fillStyle = theme.accent; g.beginPath(); g.arc(sx + sw / 2, cyc, 36, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#111'; g.font = `800 28px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(initial(v.from), sx + sw / 2, cyc + 1);
    }
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const ny = scr === 'video' ? top + 176 : cyc + 70;
    g.fillStyle = '#fff'; g.font = `800 17px ${FONT}`;
    const name = v.from.length > 28 ? `${v.from.slice(0, 27)}…` : v.from;
    g.fillText(name, sx + sw / 2, ny);
    if (senderRing) { const nw = g.measureText(name).width; g.strokeStyle = '#facc15'; g.lineWidth = 2.5; rounded(g, sx + sw / 2 - nw / 2 - 8, ny - 20, nw + 16, 28, 9); g.stroke(); }
    const secs = v.callSeconds ?? 42;
    g.fillStyle = 'rgba(255,255,255,0.7)'; g.font = `13px ${FONT}`;
    g.fillText(`${L?.onCall ?? ''} ${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`, sx + sw / 2, ny + 22);
    g.textAlign = 'left';
    // buttons along the bottom: mute, speaker, keypad and the red end button
    const by = bottom - 30;
    // spaced to fit narrow phones too
    const gap = Math.min(64, (sw - 40) / 4), br = Math.min(20, gap * 0.4);
    ['🔇', '🔊', '⌨'].forEach((ic, k) => { const bx = sx + sw / 2 + (k - 1.5) * gap; g.fillStyle = 'rgba(255,255,255,0.15)'; g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff'; g.font = `${Math.round(br * 0.75)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ic, bx, by + 1); });
    g.fillStyle = '#dc2626'; g.beginPath(); g.arc(sx + sw / 2 + 1.5 * gap, by, br + 2, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.fillText('✆', sx + sw / 2 + 1.5 * gap, by + 1);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    top = ny + 36;
    // what they say sits above the buttons
    drawCaption(g, texts, sx, top, sw, bottom - 64, fs, lh, v.marks);
  } else if (scr === 'web') {
    // a browser: the address bar shows where the link goes
    const addr = addressIn(v.body) ?? '';
    g.fillStyle = '#e2e8f0'; g.fillRect(sx, top, sw, 44);
    g.fillStyle = '#ffffff'; rounded(g, sx + 12, top + 8, sw - 24, 28, 14); g.fill();
    g.fillStyle = '#64748b'; g.font = `12px ${FONT}`; g.fillText('🔒', sx + 22, top + 26);
    g.fillStyle = '#0f172a'; g.font = `600 13px ${FONT}`;
    const a = addr.length > 34 ? `${addr.slice(0, 33)}…` : addr;
    g.fillText(a, sx + 40, top + 26);
    if (v.marks?.includes('lookalike') || v.marks?.includes('link')) { const aw = g.measureText(a).width; g.fillStyle = 'rgba(250,204,21,0.45)'; rounded(g, sx + 36, top + 11, aw + 8, 22, 6); g.fill(); g.fillStyle = '#0f172a'; g.fillText(a, sx + 40, top + 26); }
    top += 54;
    // the page: a title from the sender, then the message
    g.fillStyle = '#1e3a8a'; g.font = `800 15px ${FONT}`; g.fillText(v.from.length > 30 ? `${v.from.slice(0, 29)}…` : v.from, sx + 16, top + 8);
    if (senderRing) { const nw = g.measureText(v.from.slice(0, 30)).width; g.strokeStyle = '#facc15'; g.lineWidth = 2.5; rounded(g, sx + 10, top - 10, nw + 12, 26, 8); g.stroke(); }
    if (v.sub) { g.fillStyle = '#64748b'; g.font = `12px ${FONT}`; g.fillText(v.sub, sx + 16, top + 26); }
    top += 40;
    bubbles(texts, 'card');
  } else if (scr === 'popup') {
    header('rgba(0,0,0,0.25)', theme.accent, v.from, v.sub);
    // a prize pop-up: a gift and bright dots
    g.fillStyle = '#fde68a'; rounded(g, sx + 24, top, sw - 48, 74, 16); g.fill();
    for (let k = 0; k < 14; k++) { g.fillStyle = ['#f43f5e', '#22c55e', '#3b82f6', '#a855f7'][k % 4]; g.fillRect(sx + 34 + ((k * 53) % (sw - 80)), top + 8 + ((k * 29) % 58), 5, 5); }
    g.font = `30px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🎁', sx + sw / 2, top + 30);
    g.fillStyle = '#7c2d12'; fitText(g, L?.prize ?? '', sx + sw / 2, top + 60, sw - 64, 800, 13);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    top += 86;
    bubbles(texts, 'sms');
  } else if (scr === 'track') {
    header('#ffffff', theme.accent, v.from, v.sub, '📦');
    // a parcel tracking line: ordered, shipped, out for delivery
    const steps = [L?.ordered ?? '', L?.shipped ?? '', L?.out ?? ''];
    const x0 = sx + 30, x1 = sx + sw - 30;
    g.strokeStyle = '#cbd5e1'; g.lineWidth = 4; g.beginPath(); g.moveTo(x0, top + 12); g.lineTo(x1, top + 12); g.stroke();
    g.strokeStyle = '#16a34a'; g.beginPath(); g.moveTo(x0, top + 12); g.lineTo((x0 + x1) / 2, top + 12); g.stroke();
    steps.forEach((st, k) => {
      const x = x0 + ((x1 - x0) * k) / 2;
      g.fillStyle = k < 2 ? '#16a34a' : '#f59e0b'; g.beginPath(); g.arc(x, top + 12, 8, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#334155'; g.textAlign = 'center'; fitText(g, st, x, top + 36, (x1 - x0) / 2 - 4, 600, 10, 7);
    });
    g.textAlign = 'left';
    top += 50;
    bubbles(texts, 'card');
  }

  // ---- PRACTICE: a corner ribbon and a dashed red edge on every screen, and the "not real" line
  g.save();
  g.strokeStyle = 'rgba(220,38,38,0.75)'; g.lineWidth = 3; g.setLineDash([10, 6]);
  rounded(g, sx + 2, sy + 2, sw - 4, sh - 4, 20); g.stroke();
  g.setLineDash([]);
  g.translate(sx + sw - 40, sy + 40); g.rotate(Math.PI / 4);
  g.fillStyle = 'rgba(220,38,38,0.92)'; g.fillRect(-70, -12, 140, 24);
  g.fillStyle = '#fff'; g.font = `900 12px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(v.stamp, 0, 1);
  g.restore();
  g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(sx, sy + sh - 30, sw, 30);
  g.fillStyle = '#fecaca'; g.font = `700 12px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(`⚠ ${v.practiceLine}`, sx + sw / 2, sy + sh - 15);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.restore();
}

/** What a caller says, as captions above the call buttons (newest at the bottom). */
/** Writes one line, making the letters smaller until it fits the width (long words in some languages). */
function fitText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, weight: number, size: number, min = 8) {
  let fsz = size;
  g.font = `${weight} ${fsz}px ${FONT}`;
  while (fsz > min && g.measureText(text).width > maxW) { fsz -= 1; g.font = `${weight} ${fsz}px ${FONT}`; }
  g.fillText(text, x, y, maxW);
}

function drawCaption(g: CanvasRenderingContext2D, texts: string[], sx: number, top: number, sw: number, bottom: number, fs: number, lh: number, marks?: string[]) {
  g.textBaseline = 'alphabetic';
  const bw = sw - 32;
  // on a small phone, make the letters smaller until the newest line fits above the buttons
  let laid: string[][] = [], heights: number[] = [];
  for (;;) {
    g.font = `${fs}px ${FONT}`;
    laid = texts.map((b) => wrap(g, b, bw - 24));
    heights = laid.map((ls) => ls.length * lh + 20);
    if (fs <= 11 || heights[heights.length - 1] <= bottom - top) break;
    fs -= 1; lh = Math.round(fs * 1.4);
  }
  let y = Math.max(top, bottom - heights.reduce((a, b) => a + b + 8, 0));
  laid.forEach((lines, i) => {
    const bh = heights[i], last = i === laid.length - 1;
    if (y + bh < top) { y += bh + 8; return; }
    g.fillStyle = last ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.6)'; rounded(g, sx + 16, y, bw, bh, 14); g.fill();
    lines.forEach((ln, j) => drawWords(g, ln, sx + 28, y + 10 + fs + j * lh, '#111827', last ? marks : undefined, fs));
    y += bh + 8;
  });
}

export function drawPhone(c: HTMLCanvasElement, v: PhoneView, theme: World, opts: { big?: boolean; light?: boolean } = {}) {
  const fit = fitCanvas(c, opts.light);
  if (!fit) return;
  const { w, h, g } = fit;
  g.clearRect(0, 0, w, h);
  const pw = Math.min(w - 16, 380), ph = h - 12, px = (w - pw) / 2, py = 6;
  const box = drawPhoneBody(g, px, py, pw, ph, v.caseColor);
  drawScreen(g, box, v, theme, opts);
}
