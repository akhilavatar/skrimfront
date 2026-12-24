/**
 * Vanik — sharing: a "My trading house" map card, a time-lapse clip of your
 * routes growing season by season, and "beat my score" links that open the
 * same scenario for a friend.
 *
 * The clip is not a screen recording: a scenario is the same every time and
 * the rivals always choose the same way, so the game is played again from the
 * list of moves (yours and theirs) and drawn into a hidden canvas. Nothing is
 * uploaded unless the player shares it. All money shown is play ₹.
 */
import { act, newGame, pratishtha, starsFor, scoreFor, townOf, type Action, type ScenarioDef, type State } from './sim';
export { saveFile, shareFile } from '../awaaz/clip';
import { clipMimeType, canMakeClips } from '../vanara/clip';
export { canMakeClips };

/** You are saffron; rivals are blue, green and purple (as on the map; kept here so sharing doesn't load three.js). */
const OWNER_COLOURS = ['#f97316', '#2563eb', '#16a34a', '#a21caf'];

/** Every move made in a game, in order (yours and the rivals'), enough to play it again. */
export interface GameLog { helpers: string[]; moves: Action[] }

/** Plays a game again from its log. onMove is called after each move with the state then. */
export function replay(def: ScenarioDef, log: GameLog, onMove?: (s: State, i: number) => void): State {
  let s = newGame(def, { helpers: log.helpers });
  onMove?.(s, -1);
  for (let i = 0; i < log.moves.length && !s.over; i++) {
    s = act(s, log.moves[i]);
    onMove?.(s, i);
  }
  return s;
}

/** One picture of the map: each town, the roads and rivers, and whose routes and workshops are where. */
export function drawMap(g: CanvasRenderingContext2D, s: State, box: { x: number; y: number; w: number; h: number }, o: { flag?: string; names?: (key: string) => string } = {}): void {
  const def = s.def;
  const colours = [o.flag ?? OWNER_COLOURS[0], ...OWNER_COLOURS.slice(1)];
  const xs = def.towns.map((t) => t.x), ys = def.towns.map((t) => t.y);
  const minX = Math.min(...xs) - 0.8, maxX = Math.max(...xs) + 0.8, minY = Math.min(...ys) - 0.8, maxY = Math.max(...ys) + 0.8;
  const k = Math.min(box.w / (maxX - minX), box.h / (maxY - minY));
  const ox = box.x + (box.w - (maxX - minX) * k) / 2, oy = box.y + (box.h - (maxY - minY) * k) / 2;
  const P = (id: number) => { const t = townOf(def, id); return [ox + (t.x - minX) * k, oy + (t.y - minY) * k] as const; };
  // every link, faint
  for (const l of def.links) {
    const [ax, ay] = P(l.a), [bx, by] = P(l.b);
    g.setLineDash(l.kind === 'boat' ? [] : [k * 0.12, k * 0.12]);
    g.strokeStyle = l.kind === 'boat' ? 'rgba(56,189,248,0.45)' : 'rgba(255,237,213,0.22)';
    g.lineWidth = l.kind === 'boat' ? k * 0.14 : k * 0.04;
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
  }
  g.setLineDash([]);
  // routes, the rivals' first and yours on top; railways drawn thicker
  for (const p of [...s.players].reverse()) {
    for (const id of p.routes) {
      const l = def.links.find((x) => x.id === id); if (!l) continue;
      const [ax, ay] = P(l.a), [bx, by] = P(l.b);
      const off = (p.id - 1.5) * k * 0.05;
      g.strokeStyle = colours[p.id % colours.length];
      g.lineWidth = k * (p.rails.includes(id) ? 0.16 : 0.09);
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(ax + off, ay + off); g.lineTo(bx + off, by + off); g.stroke();
    }
  }
  // towns, with a small square for each workshop in its owner's colour
  for (const t of def.towns) {
    const [x, y] = P(t.id);
    g.fillStyle = s.players[0].served.includes(t.id) ? '#fde68a' : 'rgba(254,243,199,0.55)';
    g.beginPath(); g.arc(x, y, k * 0.2, 0, Math.PI * 2); g.fill();
    const ws = s.workshops.filter((w) => w.town === t.id);
    ws.forEach((w, i) => { g.fillStyle = colours[w.owner % colours.length]; const sz = k * (w.mill ? 0.2 : 0.15); g.fillRect(x - sz - k * 0.02 + i * (sz + k * 0.04), y - k * 0.48, sz, sz); });
    if (o.names) {
      g.fillStyle = 'rgba(255,251,235,0.85)'; g.font = `bold ${Math.round(k * 0.24)}px system-ui, sans-serif`; g.textAlign = 'center';
      g.fillText(o.names(t.name).slice(0, 16), x, y + k * 0.52);
    }
  }
}

/** What the card and the clip say about you. */
export function houseLine(s: State): { towns: number; workshops: number; routes: number; pratishtha: number; stars: 0 | 1 | 2 | 3; score: number } {
  const me = s.players[0];
  return { towns: me.served.length, workshops: s.workshops.filter((w) => w.owner === 0).length, routes: me.routes.length, pratishtha: pratishtha(s, 0).total, stars: starsFor(s), score: scoreFor(s) };
}

const inr = (n: number) => Math.round(n).toLocaleString('en-IN');

/** "My trading house": a square picture of your map at the end of a scenario, for chats, Vibes and status. */
export async function houseCard(o: { s: State; title: string; house: string; flag?: string; names?: (key: string) => string; words: { towns: string; workshops: string; pratishtha: string } }): Promise<Blob> {
  const S = 1080;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, S); bg.addColorStop(0, '#3b2414'); bg.addColorStop(1, '#1c130b');
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  g.textAlign = 'center';
  g.fillStyle = '#fbbf24'; g.font = '900 76px system-ui, sans-serif'; g.fillText(`${o.house.slice(0, 26)} 🐂`, S / 2, 100);
  g.fillStyle = '#fef3c7'; g.font = 'bold 40px system-ui, sans-serif'; g.fillText(o.title.slice(0, 40), S / 2, 158);
  g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(60, 190, S - 120, 600);
  drawMap(g, o.s, { x: 80, y: 205, w: S - 160, h: 570 }, { flag: o.flag, names: o.names });
  const h = houseLine(o.s);
  g.fillStyle = '#fde047'; g.font = '96px system-ui, sans-serif'; if (h.stars > 0) g.fillText('★'.repeat(h.stars) + '☆'.repeat(3 - h.stars), S / 2, 890);
  g.fillStyle = '#fef3c7'; g.font = 'bold 42px system-ui, sans-serif';
  g.fillText(`🏘️ ${h.towns} ${o.words.towns}   🏭 ${h.workshops} ${o.words.workshops}   ✨ ${inr(h.pratishtha)} ${o.words.pratishtha}`.slice(0, 70), S / 2, 960);
  g.font = 'bold 34px system-ui, sans-serif'; g.fillStyle = 'rgba(254,243,199,0.7)'; g.fillText('Vanik · Play on SkrimChat', S / 2, 1040);
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('No picture'))), 'image/png'));
}

/** The frames of a time-lapse: the map after each of your own turns and after each season ends. */
export function framesOf(def: ScenarioDef, log: GameLog): State[] {
  const frames: State[] = [];
  let lastTurn = 0, lastCurrent = 0;
  replay(def, log, (s) => {
    // a frame each time a season starts, each time your turn ends, and at the very end
    if (s.turn !== lastTurn || (lastCurrent === 0 && s.current !== 0) || s.over) frames.push(s);
    lastTurn = s.turn; lastCurrent = s.current;
  });
  return frames;
}

export interface ClipOptions { def: ScenarioDef; log: GameLog; title: string; flag?: string; names?: (key: string) => string; seasonWord: (n: number) => string; perFrame?: number; onProgress?: (f: number) => void }

/** A time-lapse of your trading house growing, upright for Vibes and reels (about 10 to 20 seconds). */
export async function makeClip(o: ClipOptions): Promise<Blob> {
  const mime = clipMimeType();
  if (!mime) throw new Error('Clips are not possible in this browser.');
  const frames = framesOf(o.def, o.log);
  if (!frames.length) throw new Error('Nothing to show.');
  const W = 720, H = 1280;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const ctx = out.getContext('2d')!;
  const stream = (out as HTMLCanvasElement & { captureStream(fps?: number): MediaStream }).captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_500_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise<void>((res) => { rec.onstop = () => res(); });
  rec.start(250);
  // a short clip either way: about half a second a frame, a little longer at the end
  const perFrame = o.perFrame ?? Math.max(0.25, Math.min(0.6, 14 / frames.length));
  const total = frames.length * perFrame + 1.5;
  await new Promise<void>((resolve) => {
    let start = 0;
    const frame = (now: number) => {
      if (!start) start = now;
      const t = (now - start) / 1000;
      const f = frames[Math.min(frames.length - 1, Math.floor(t / perFrame))];
      ctx.fillStyle = '#1c130b'; ctx.fillRect(0, 0, W, H);
      try { drawMap(ctx, f, { x: 30, y: 200, w: W - 60, h: H - 420 }, { flag: o.flag, names: o.names }); } catch { /* keep going */ }
      ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 48px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText('Vanik 🐂', 32, 80);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 28px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.fillText(o.title.slice(0, 30), W - 32, 78);
      ctx.fillStyle = '#fef3c7'; ctx.textAlign = 'center'; ctx.font = 'bold 40px system-ui, sans-serif';
      ctx.fillText(o.seasonWord(f.turn), W / 2, 150);
      const h = houseLine(f);
      ctx.font = 'bold 42px system-ui, sans-serif';
      ctx.fillText(`🏘️ ${h.towns}   🏭 ${h.workshops}   ✨ ${inr(h.pratishtha)}`, W / 2, H - 120);
      if (f.over && h.stars > 0) { ctx.fillStyle = '#fde047'; ctx.font = '72px system-ui, sans-serif'; ctx.fillText('★'.repeat(h.stars) + '☆'.repeat(3 - h.stars), W / 2, H - 40); }
      o.onProgress?.(Math.min(1, t / total));
      if (t > total) { resolve(); return; }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  rec.stop();
  await done;
  stream.getTracks().forEach((tr) => tr.stop());
  return new Blob(chunks, { type: mime.split(';')[0] });
}

// ------------------------------------------------------------------ "beat my score"

/** Scores run from 0 to 10,000 (the server's ceiling for Vanik). */
export const SCORE_MAX = 10_000;
const ORIGIN = () => (typeof window !== 'undefined' ? window.location.origin : '');

/** A link to a scenario (or today's / this week's), with the score to beat. */
export function beatLink(level: number | 'daily' | 'weekly', score: number, origin = ORIGIN()): string {
  return `${origin}/games/vanik?level=${level}&beat=${Math.max(0, Math.min(SCORE_MAX, Math.round(score)))}`;
}
export function readBeat(v: string | null): number | null {
  if (v === null || !/^\d{1,5}$/.test(v)) return null;
  const n = Number(v);
  return n <= SCORE_MAX ? n : null;
}
