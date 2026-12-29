/**
 * Gully Cricket Super Over — every rule of an over, in one place. The screen,
 * the 3D and 2D pictures and the over checker all use this code, so what you
 * see is what is scored.
 *
 * The lane: you bat at y = 0 and look down a lane between houses to the end
 * house at y = end. x runs across the lane (leg side is negative for our
 * right-handed batter seen from behind). Distances are in metres, times in
 * seconds, heights in metres.
 *
 * One ball: the bowler runs in for RUNUP seconds, lets go, and the ball
 * reaches you `flight` seconds later. You swing (a tap, or a hold for a
 * lofted shot) at some moment; `err` is how early (minus) or late (plus) the
 * swing was. Early sends the ball to the leg side, late to the off side, and
 * the further from perfect, the weaker the shot. Gully rules then decide:
 * - ball along the ground to the end wall: FOUR
 * - lofted onto the end house roof (or over it): SIX
 * - lofted over a side wall into the neighbour's house: OUT
 * - lofted into a window: OUT (broken window)
 * - lofted off a side wall and caught by a kid nearby: OUT (one tip, one hand)
 * - lofted and caught before it lands: OUT
 * - missed and the ball hits the stumps: OUT (bowled)
 * Two wickets and the over ends.
 */

export type BallKind = 'tape' | 'rubber' | 'tennis' | 'plastic';
export interface Delivery {
  /** metres a second (a gully pitch is short; 14 is gentle, 26 is quick) */
  speed: number;
  /** where it passes the batter: -1 leg side … 0 straight … 1 off side */
  line: number;
  /** where along its flight it bounces, 0.35 (short) to 0.85 (full) */
  bounce: number;
  /** a miss on this ball hits the stumps */
  onStumps: boolean;
  /** how far it turns or seams after the bounce, -1 (to leg) … 1 (to off); adds to the line */
  turn?: number;
  /** its speed after the bounce, as a share of the speed before (a spinner's ball slows, a tape ball skids on) */
  after?: number;
  /** a no-ball: one run extra, you can't be out, and the next ball is a free hit */
  noBall?: boolean;
  /** a free hit (after a no-ball): you can't be out */
  freeHit?: boolean;
}
export interface LaneWindow { side: -1 | 1; from: number; to: number; low: number; high: number }
export interface Fielder { x: number; y: number; name: string }
export type OverKind = 'normal' | 'challenge' | 'boss' | 'finale';
/**
 * Things in the lane. Low ones (a parked scooter, a resting cow, the tea
 * stall's bench, the well's wall) stop a ball along the ground: 1 run. A
 * washing line across the lane catches a lofted ball at its height: out. A
 * lofted ball that drops into the well: out.
 */
export type ObjectKind = 'scooter' | 'cow' | 'stall' | 'line' | 'well' | 'puddle';
export interface LaneObject { kind: ObjectKind; x: number; y: number; w: number; d: number; h: number }
/**
 * Special rules for an over:
 * - lastMan: only one wicket
 * - boundaries: no running, only 4s and 6s count
 * - onlySixes: only sixes count
 * - auntyWindow: aunty's big window is out too (the maker adds it)
 */
export type Rule = 'lastMan' | 'boundaries' | 'onlySixes' | 'auntyWindow';
/**
 * A gully moment on some overs (set by the maker without changing anything
 * else about the over):
 * - oneBounce: "one bounce one hand" — a lofted ball that lands near a fielder is caught off the bounce: out
 * - drain: a ball along the ground that runs into the side drain close to you is lost in it: fetch it, a dot ball
 * - freeHit: one ball is a no-ball (a run extra) and the next is a free hit
 */
export type Moment = 'oneBounce' | 'drain' | 'freeHit';
export interface OverDef {
  id: number;
  gully: number;
  seed: number;
  bowler: string;
  ball: BallKind;
  deliveries: Delivery[];
  target: number;
  /** timing: how far from perfect (seconds, either way) a swing still connects */
  window: number;
  /**
   * The lane: its width and length, and (where a gully differs) how high the
   * side walls and the end wall are, and how far a ball rolls on its ground
   * (sand slows it).
   */
  lane: { width: number; end: number; sideH?: number; endH?: number; ground?: number };
  windows: LaneWindow[];
  fielders: Fielder[];
  kind: OverKind;
  objects?: LaneObject[];
  rule?: Rule;
  /** a gully moment (one bounce one hand, the drain, a no-ball and free hit) */
  moment?: Moment;
}

/** Fixed parts of every lane. */
export const LANE = { pitch: 14, roof: 4, sideH: 3.2, endH: 3 };
export const RUNUP = 1.3;
export const BALLS = 6;
export const WICKETS = 2;
export const sideHOf = (o: OverDef) => o.lane.sideH ?? LANE.sideH;
export const endHOf = (o: OverDef) => o.lane.endH ?? LANE.endH;
/** How far a timing miss can turn the shot (degrees, at the edge of the window). */
export const SPAN = 45;
/** How much the line of the ball turns the shot (degrees, at line ±1). */
export const LINE_DEG = 6;
/** Hold at least this long before letting go for a lofted shot. */
export const LOFT_HOLD = 0.18;
/** A kid catches a lofted ball that comes down this close. */
export const CATCH_REACH = 1.8;
/** Below this shot quality the ball only takes an edge. */
export const EDGE_Q = 0.12;

/** What each kind of ball does: how it comes off the pitch, how high it bounces, how far it can be hit, and how much it wobbles in the air. */
export const BALL_FEEL: Record<BallKind, { bounceH: number; power: number; wobble: number }> = {
  tape: { bounceH: 0.65, power: 1.04, wobble: 0 },
  rubber: { bounceH: 1.15, power: 1, wobble: 0 },
  tennis: { bounceH: 1.0, power: 0.96, wobble: 0 },
  plastic: { bounceH: 0.85, power: 0.9, wobble: 1 },
};
const RUN = LANE.pitch - 1;
/** Seconds from the bowler letting go to the ball reaching the bat (it may slow or skid after the bounce). */
export const flightOf = (d: Delivery) => (RUN * d.bounce) / d.speed + (RUN * (1 - d.bounce)) / (d.speed * (d.after ?? 1));
/** The share of the time in the air before the ball bounces. */
export const bounceShare = (d: Delivery) => (d.bounce / d.speed) / (d.bounce / d.speed + (1 - d.bounce) / (d.speed * (d.after ?? 1)));
/** Where the ball passes the batter, counting the turn after the bounce. */
export const lineOf = (d: Delivery) => Math.max(-1.5, Math.min(1.5, d.line + (d.turn ?? 0)));
/** Seconds from the start of the ball until it reaches the bat. */
export const arrivalOf = (d: Delivery) => RUNUP + flightOf(d);

/**
 * One go at a ball. Plain one-tap play is { at, loft }; the rest are extras
 * that never make an over harder to win:
 * - aim: you dragged left (-1) or right (+1) before letting go: the shot goes that way
 * - step: you stepped out (tapped twice): a spinner's ball is met before it turns, with more time and power; a quick one gives you less; miss and you're stumped
 * - defend: you held still through the ball: you can't be out, and you score nothing
 */
export interface Shot { at: number | null; loft: boolean; aim?: number; step?: boolean; defend?: boolean }
/** How far a full drag turns your shot, in degrees. */
export const AIM_DEG = 14;
/** A spinner's or slow bowler's ball: it turns, or slows after the bounce. */
export const spinny = (d: Delivery) => Math.abs(d.turn ?? 0) >= 0.08 || (d.after ?? 1) < 0.92;
/** How near a fielder a lofted ball must land to be taken one bounce, one hand. */
export const ONE_BOUNCE_REACH = 2.6;
/** A ball along the ground that reaches the side wall closer to you than this goes in the drain. */
export const DRAIN_DEPTH = 5;
export type How = 'miss' | 'bowled' | 'edge' | 'ground' | 'side' | 'four' | 'six' | 'wallFull' | 'overWall' | 'window' | 'oneTip' | 'caught' | 'short' | 'blocked' | 'washing' | 'well' | 'stumped' | 'defended' | 'oneBounce' | 'drain';
export interface Outcome {
  how: How;
  runs: number;
  out: boolean;
  /** how early (-) or late (+) the swing was; null when there was no swing */
  err: number | null;
  /** shot quality, 0 to 1 */
  q: number;
  loft: boolean;
  /** direction in degrees, minus to the leg side */
  angle: number;
  /** how far the ball travels along its direction before it stops, hits something or is caught */
  stop: number;
  /** for lofted shots: how far it would carry and how high it goes */
  carry: number;
  top: number;
  /** a lofted SIX flies on to land here (along its direction) */
  landAt: number;
  /** the kid who caught it */
  catcher?: number;
  /** a no-ball (a run extra), or a free hit that saved you */
  noBall?: boolean;
  saved?: boolean;
  /** where a window broke */
  glass?: { side: -1 | 1; y: number; h: number };
  /** the lane object that stopped or caught the ball */
  object?: number;
  /** runs the shot was worth before the over's special rule (only sixes, no running) */
  rawRuns?: number;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rad = (d: number) => (d * Math.PI) / 180;
const heightAt = (s: number, carry: number, top: number) => (s <= 0 || s >= carry ? 0 : (4 * top * s * (carry - s)) / (carry * carry));

/** How hard a ball can be hit along the ground and in the air (a faster ball goes further). */
export const groundMax = (d: Delivery, ball: BallKind = 'tape') => (30 + (d.speed - 14) * 0.5) * BALL_FEEL[ball].power;
export const loftMax = (d: Delivery, ball: BallKind = 'tape') => (34 + (d.speed - 14) * 0.3) * BALL_FEEL[ball].power;

/** Where a ray from the batter along `angle` first enters a box (x, y centre; w across, d along), or Infinity. */
function rayBox(angle: number, o: LaneObject): number {
  const sx = Math.sin(rad(angle)), cy = Math.cos(rad(angle));
  let t0 = 0, t1 = Infinity;
  for (const [p, dir, lo, hi] of [[0, sx, o.x - o.w / 2, o.x + o.w / 2], [0, cy, o.y - o.d / 2, o.y + o.d / 2]] as const) {
    if (Math.abs(dir) < 1e-9) { if (p < lo || p > hi) return Infinity; continue; }
    let a = (lo - p) / dir, b = (hi - p) / dir;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    if (t0 > t1) return Infinity;
  }
  return t0 > 0 ? t0 : Infinity;
}
/** Things that stop a ball along the ground (a monsoon puddle stops it dead with a splash). */
const LOW: ObjectKind[] = ['scooter', 'cow', 'stall', 'well', 'puddle'];

/**
 * What the bat in your hands changes: a little more time to connect
 * (seconds added to the over's timing window) and how far the ball goes.
 * The first bat changes nothing, and the over checker always uses it.
 */
export interface BatFeel { window: number; power: number }
export const NO_BAT: BatFeel = { window: 0, power: 1 };

/** The result of one swing at one ball, after the over's special rule. */
export function resolve(over: OverDef, d: Delivery, shot: Shot, bat: BatFeel = NO_BAT): Outcome {
  let o = resolveShot(over, d, shot, bat);
  if (over.rule === 'boundaries' && !o.out && o.runs > 0 && o.runs < 4) o = { ...o, rawRuns: o.runs, runs: 0 };
  if (over.rule === 'onlySixes' && !o.out && o.runs > 0 && o.runs < 6) o = { ...o, rawRuns: o.runs, runs: 0 };
  // a no-ball or a free hit: you can't be out (a catch or a broken window scores nothing), and a no-ball is a run extra
  if ((d.noBall || d.freeHit) && o.out) o = { ...o, out: false, runs: 0, saved: true };
  if (d.noBall) o = { ...o, runs: o.runs + 1, noBall: true };
  return o;
}

function resolveShot(over: OverDef, d: Delivery, shot: Shot, bat: BatFeel): Outcome {
  // stepping out: more time and power against a spinner, less against a quick one
  const spin = spinny(d);
  const stepW = shot.step ? (spin ? 1.25 : 0.75) : 1, stepP = shot.step && spin ? 1.12 : 1;
  const W = Math.max(0.05, over.window + bat.window) * stepW;
  const half = over.lane.width / 2, end = over.lane.end;
  const base = { err: null as number | null, q: 0, loft: shot.loft, angle: 0, stop: 0, carry: 0, top: 0, landAt: 0 };
  const err = shot.at === null ? null : shot.at - arrivalOf(d);
  // held still through the ball: a defence, it can't get you out
  if (shot.defend && shot.at === null) return { ...base, loft: false, how: 'defended', runs: 0, out: false, stop: 1.6 };
  if (err === null || Math.abs(err) > W) {
    if (shot.step) return { ...base, err, how: 'stumped', runs: 0, out: true };
    return d.onStumps ? { ...base, err, how: 'bowled', runs: 0, out: true } : { ...base, err, how: 'miss', runs: 0, out: false };
  }
  const q = 1 - Math.abs(err) / W;
  // out of the crease you meet it before it turns
  const line = shot.step && spin ? clamp(d.line, -1.5, 1.5) : lineOf(d);
  const angle = clamp(err / W, -1, 1) * SPAN + line * LINE_DEG + clamp(shot.aim ?? 0, -1, 1) * AIM_DEG;
  const o = { ...base, err, q, angle };
  if (q < EDGE_Q) return { ...o, how: 'edge', runs: 0, out: false };
  const sin = Math.abs(Math.sin(rad(angle))), cos = Math.cos(rad(angle));
  const sideS = sin < 1e-6 ? Infinity : half / sin;
  const endS = end / cos;
  const depth = (s: number) => s * cos;
  const across = (s: number) => s * Math.sin(rad(angle));

  const objects = over.objects ?? [];
  if (!shot.loft) {
    const D = (0.45 + 0.55 * q) * groundMax(d, over.ball) * bat.power * stepP * (over.lane.ground ?? 1);
    // a low object in the way stops the ball first
    let block = -1, blockS = Infinity;
    objects.forEach((ob, i) => { if (LOW.includes(ob.kind)) { const s = rayBox(angle, ob); if (s < blockS) { blockS = s; block = i; } } });
    if (block >= 0 && blockS <= D && blockS < Math.min(sideS, endS)) return { ...o, how: 'blocked', runs: 1, out: false, stop: blockS, object: block };
    if (endS <= sideS && D >= endS) return { ...o, how: 'four', runs: 4, out: false, stop: endS };
    if (sideS < endS && D >= sideS) {
      // the drain: square and close to you, the ball drops in and someone has to fish it out
      if (over.moment === 'drain' && depth(sideS) < DRAIN_DEPTH) return { ...o, how: 'drain', runs: 0, out: false, stop: sideS };
      return { ...o, how: 'side', runs: depth(sideS) < 12 ? 1 : 2, out: false, stop: sideS };
    }
    const y = depth(D);
    return { ...o, how: 'ground', runs: y < 6 ? 0 : y < 14 ? 1 : 2, out: false, stop: D };
  }

  const carry = (0.35 + 0.65 * q) * loftMax(d, over.ball) * bat.power * stepP, top = 0.3 * carry;
  const l = { ...o, carry, top };
  const first = Math.min(sideS, endS, carry);
  // a washing line across the lane catches a lofted ball that reaches it at its height
  for (let i = 0; i < objects.length; i++) {
    const ob = objects[i];
    if (ob.kind !== 'line') continue;
    const s = ob.y / cos;
    if (s < first && Math.abs(across(s) - ob.x) <= ob.w / 2) {
      const h = heightAt(s, carry, top);
      if (h >= ob.h - 0.4 && h <= ob.h + 0.25) return { ...l, how: 'washing', runs: 0, out: true, stop: s, object: i };
    }
  }
  if (first === endS && endS < carry) {
    if (heightAt(endS, carry, top) >= endHOf(over)) return { ...l, how: 'six', runs: 6, out: false, stop: endS, landAt: carry };
    return { ...l, how: 'wallFull', runs: 4, out: false, stop: endS };
  }
  if (first === sideS && sideS < carry) {
    const h = heightAt(sideS, carry, top), y = depth(sideS);
    if (h > sideHOf(over)) return { ...l, how: 'overWall', runs: 0, out: true, stop: carry };
    const side: -1 | 1 = angle < 0 ? -1 : 1;
    const win = over.windows.find((w) => w.side === side && y >= w.from && y <= w.to && h >= w.low && h <= w.high);
    if (win) return { ...l, how: 'window', runs: 0, out: true, stop: sideS, glass: { side, y, h } };
    // one tip, one hand: off the wall and into a kid's hand
    const hitX = across(sideS);
    const k = over.fielders.findIndex((f) => Math.hypot(f.x - hitX, f.y - y) <= CATCH_REACH + 1);
    if (k >= 0) return { ...l, how: 'oneTip', runs: 0, out: true, stop: sideS, catcher: k };
    return { ...l, how: 'side', runs: 1, out: false, stop: sideS };
  }
  // comes down inside the lane
  const lx = across(carry), ly = depth(carry);
  const wi = objects.findIndex((ob) => ob.kind === 'well' && Math.hypot(ob.x - lx, ob.y - ly) <= ob.w / 2);
  if (wi >= 0) return { ...l, how: 'well', runs: 0, out: true, stop: carry, object: wi };
  const k = over.fielders.findIndex((f) => Math.hypot(f.x - lx, f.y - ly) <= CATCH_REACH);
  if (k >= 0) return { ...l, how: 'caught', runs: 0, out: true, stop: carry, catcher: k };
  // one bounce, one hand: taken off the bounce by a fielder close by
  const kb = over.moment === 'oneBounce' ? over.fielders.findIndex((f) => Math.hypot(f.x - lx, f.y - ly) <= ONE_BOUNCE_REACH) : -1;
  if (kb >= 0) return { ...l, how: 'oneBounce', runs: 0, out: true, stop: carry, catcher: kb };
  return { ...l, how: 'short', runs: ly < 8 ? 1 : 2, out: false, stop: carry };
}

export interface OverState { runs: number; wickets: number; balls: number; results: Outcome[]; done: boolean; won: boolean }
export const newOver = (): OverState => ({ runs: 0, wickets: 0, balls: 0, results: [], done: false, won: false });
/** Adds one ball's outcome to the over. */
/** How many wickets end this over (one for "last man batting"). */
export const wicketsOf = (over: OverDef) => (over.rule === 'lastMan' ? 1 : WICKETS);
export function addBall(over: OverDef, s: OverState, o: Outcome): OverState {
  if (s.done) return s;
  const runs = s.runs + o.runs, wickets = s.wickets + (o.out ? 1 : 0), balls = s.balls + 1;
  const won = runs >= over.target;
  const done = won || wickets >= wicketsOf(over) || balls >= BALLS;
  return { runs, wickets, balls, results: [...s.results, o], done, won };
}
/** Plays a whole over from a list of swings (the checker and the tests use this). */
export function playOver(over: OverDef, shots: Shot[]): OverState {
  let s = newOver();
  for (let i = 0; i < BALLS && !s.done; i++) s = addBall(over, s, resolve(over, over.deliveries[i], shots[i] ?? { at: null, loft: false }));
  return s;
}

export const spareBalls = (s: OverState) => (s.won ? BALLS - s.balls : 0);
export function starsFor(s: OverState): 0 | 1 | 2 | 3 {
  if (!s.won) return 0;
  return (1 + (spareBalls(s) > 0 ? 1 : 0) + (s.wickets === 0 ? 1 : 0)) as 1 | 2 | 3;
}
/** 10 a run; a win adds 100, 30 for each ball to spare and 60 for no wicket lost. At most 1,000. */
export function scoreFor(s: OverState): number {
  const base = s.runs * 10;
  if (!s.won) return base;
  return Math.min(1000, base + 100 + spareBalls(s) * 30 + (s.wickets === 0 ? 60 : 0));
}

// ---------------------------------------------------------------------------
// Where the ball is, for the pictures

export interface BallPos { x: number; y: number; h: number }
/**
 * The ball on its way to the bat, u from 0 (the bowler lets go) to 1 (it
 * reaches the bat), as a share of the TIME in the air. A ball that slows
 * after the bounce covers the last stretch more slowly.
 */
export function incoming(d: Delivery, u: number, ball: BallKind = 'tape'): BallPos {
  const b = d.bounce;
  // time share of the part before the bounce
  const tb = bounceShare(d);
  const dist = u <= tb ? (u / tb) * b : b + ((u - tb) / (1 - tb)) * (1 - b);
  const y = RUN * (1 - dist) + 0.2;
  const after = dist <= b ? 0 : (dist - b) / (1 - b);
  const feel = BALL_FEEL[ball];
  const wobble = feel.wobble * Math.sin(dist * 22) * 0.07 * (1 - dist);
  const x = 0.55 * (d.line * dist + (d.turn ?? 0) * after) + wobble;
  const h = dist < b ? 2.1 * (1 - (dist / b) ** 2) : feel.bounceH * Math.sin(after * Math.PI * 0.55);
  return { x, y, h: Math.max(0.05, h) };
}
/** How long the ball moves after a shot. */
export const hitTime = (o: Outcome) => (o.how === 'six' ? 2.2 : o.loft ? 1.6 : o.how === 'miss' || o.how === 'bowled' || o.how === 'edge' || o.how === 'stumped' ? 0.5 : o.how === 'blocked' || o.how === 'defended' ? 1.0 : 1.3);
/** The ball after a shot, t seconds after the swing. */
export function afterHit(o: Outcome, d: Delivery, t: number): BallPos {
  const T = hitTime(o);
  const u = Math.min(1, t / T);
  const dir = rad(o.angle);
  if (o.how === 'miss' || o.how === 'bowled' || o.how === 'stumped') {
    // carries on past the bat to the stumps (or behind)
    const y = 0.2 - u * 1.6;
    return { x: lineOf(d) * 0.55 * (1 - u * 0.5), y, h: Math.max(0.05, 0.85 - u * 0.7) };
  }
  if (o.how === 'edge') return { x: Math.sin(dir) * u * 3, y: -u * 2, h: 0.6 * (1 - u) + 0.05 };
  if (!o.loft) {
    const s = o.stop * (1 - (1 - u) ** 2);
    return { x: Math.sin(dir) * s, y: Math.cos(dir) * s, h: 0.06 };
  }
  const total = o.how === 'six' ? o.landAt : o.how === 'overWall' || o.how === 'well' ? o.carry : o.stop;
  const s = total * u;
  return { x: Math.sin(dir) * s, y: Math.cos(dir) * s, h: Math.max(0.06, heightAt(s, o.carry, o.top)) };
}
