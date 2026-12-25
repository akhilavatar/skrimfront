/**
 * Soft, wobbly physics for the pictures, shared by Shaadi Plate Stack (food
 * that squashes and sways) and Local Train Rush (bouncy commuters). These
 * only change how things LOOK: the rules of each game stay in its own sim,
 * so the server's replays never depend on them.
 */

/** A damped spring: kick it and it wobbles back to 0. */
export class Spring {
  x = 0;
  v = 0;
  constructor(public k = 220, public damp = 14) {}
  kick(v: number) { this.v += v; }
  set(x: number) { this.x = x; }
  step(dt: number): number {
    // two half steps keep stiff springs steady at 30 frames a second
    for (let i = 0; i < 2; i++) {
      const h = dt / 2;
      const a = -this.k * this.x - this.damp * this.v;
      this.v += a * h;
      this.x += this.v * h;
    }
    if (Math.abs(this.x) < 1e-5 && Math.abs(this.v) < 1e-4) { this.x = 0; this.v = 0; }
    return this.x;
  }
}

/**
 * Squash and stretch for one soft thing: `squash` > 0 is flattened (wider,
 * lower), < 0 is stretched. Keeps the volume about the same.
 */
export class Jiggle {
  squash: Spring;
  sway: Spring;
  constructor(public softness = 1) {
    this.squash = new Spring(260 / Math.max(0.3, softness), 10);
    this.sway = new Spring(140 / Math.max(0.3, softness), 7);
  }
  /** a landing or a bump: how hard (0 … 1) and which way (-1 … 1) */
  hit(strength: number, side = 0) {
    this.squash.kick(strength * 6 * this.softness);
    if (side) this.sway.kick(side * strength * 4 * this.softness);
  }
  step(dt: number) { this.squash.step(dt); this.sway.step(dt); }
  /** scale x, scale y (multiply the object's own size) */
  scale(): [number, number] {
    const s = Math.max(-0.45, Math.min(0.45, this.squash.x));
    return [1 + s * 0.5, 1 - s];
  }
  /** a little sideways lean (radians) */
  lean(): number { return Math.max(-0.5, Math.min(0.5, this.sway.x)); }
}

/**
 * A tall soft stack bends like a reed: the higher a part, the more it
 * follows the lean. `part` is 0 at the bottom … 1 at the top; returns the
 * extra sideways shift (same units as `height`).
 */
export function bend(part: number, lean: number, height: number, flex = 0.35): number {
  return Math.sin(lean) * height * flex * part * part;
}

/**
 * Slow motion for the funny moments (a collapse, a just-made-it). The game
 * steps its rules at this speed for a short while; the rules themselves
 * don't change, only how fast real time feeds them.
 */
export class SlowMo {
  private until = 0;
  private scale = 1;
  start(now: number, seconds: number, scale = 0.3) { this.until = now + seconds; this.scale = scale; }
  /** how fast time runs at `now` (1 = normal); eases back at the end */
  rate(now: number): number {
    if (now >= this.until) return 1;
    const left = this.until - now;
    return left < 0.25 ? this.scale + (1 - this.scale) * (1 - left / 0.25) : this.scale;
  }
  active(now: number) { return now < this.until; }
}
