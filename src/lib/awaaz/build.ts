/**
 * Awaaz Uchhal — a small helper for making levels. Hand-made levels and the
 * level maker both use it, so every level is built the same way.
 * It walks left to right: `x` is where the next piece starts and `top` is the
 * height of the ground there.
 */
import type { ChaseZone, Hazard, Level, Rest, Solid, Zone } from './engine';

export const GROUND_DEPTH = 6;

export class LevelBuilder {
  x = 0;
  top = 0;
  solids: Solid[] = [];
  hazards: Hazard[] = [];
  kaudi: { x: number; y: number }[] = [];
  checkpoints: number[] = [];
  zones: Zone[] = [];
  rests: Rest[] = [];
  chaseZones: ChaseZone[] = [];
  constructor(public groundSkin = 'mud') {}

  /** flat ground of length `len` at the current height (or a new height) */
  ground(len: number, top = this.top, skin = this.groundSkin) {
    this.solids.push({ x: this.x, y: top - GROUND_DEPTH, w: len, h: GROUND_DEPTH, skin });
    this.top = top;
    this.x += len;
    return this;
  }
  /** an open gap (drain, canal, ditch) */
  gap(len: number) { this.x += len; return this; }
  /** a thing to jump over, standing on the ground `at` units back from x (default: middle of the last ground) */
  block(skin: string, w: number, h: number, at: number) {
    this.hazards.push({ x: this.x - at, y: this.top, w, h, skin });
    return this;
  }
  /** something that rolls or runs toward you along this ground */
  mover(skin: string, w: number, h: number, at: number, vx: number, trigger: number, minX: number) {
    this.hazards.push({ x: this.x - at, y: this.top, w, h, skin, mover: { vx, trigger, minX } });
    return this;
  }
  /** a flying thing at head height (duck, or jump high over it) */
  flyer(skin: string, at: number, height = 0.7, vx = 0, trigger = 12, minX = -999) {
    const hz: Hazard = { x: this.x - at, y: this.top + height, w: 0.7, h: 0.45, skin };
    if (vx) hz.mover = { vx, trigger, minX };
    this.hazards.push(hz);
    return this;
  }
  /** a floating plank at height `y` (absolute), length `w`, at x + dx */
  platform(dx: number, y: number, w: number, skin = 'plank', move?: Solid['move']) {
    this.solids.push({ x: this.x + dx, y: y - 0.35, w, h: 0.35, skin, ...(move ? { move } : {}) });
    return this;
  }
  /** a charpai (cot) that throws you up, standing on the ground `at` units back */
  charpai(at: number) {
    this.solids.push({ x: this.x - at, y: this.top, w: 1.6, h: 0.5, skin: 'charpai', bounce: true });
    return this;
  }
  /** slow mud on the ground between x - at and x - at + len */
  mud(at: number, len: number) { this.zones.push({ x0: this.x - at, x1: this.x - at + len, kind: 'mud' }); return this; }
  /** a row of kaudi shells from x - at, `n` of them, `gap` apart, at height above ground */
  shells(at: number, n: number, gap = 0.9, height = 0.5) {
    for (let i = 0; i < n; i++) this.kaudi.push({ x: this.x - at + i * gap, y: this.top + height });
    return this;
  }
  /** an arc of shells over a jump starting at x - at */
  arc(at: number, len: number, height: number, n = 5) {
    for (let i = 0; i < n; i++) {
      const f = n === 1 ? 0.5 : i / (n - 1);
      this.kaudi.push({ x: this.x - at + f * len, y: this.top + 0.5 + Math.sin(Math.PI * f) * height });
    }
    return this;
  }
  /** a shell at an exact point */
  shellAt(x: number, y: number) { this.kaudi.push({ x, y }); return this; }
  /** a rest spot of length `len` (flat ground; the hero walks through it by itself) */
  rest(len: number) {
    this.rests.push({ x0: this.x + 0.5, x1: this.x + len - 0.5 });
    return this.ground(len);
  }
  /** marks from x0 to here as a chase stretch */
  chaseZone(x0: number) { this.chaseZones.push({ x0, x1: this.x }); return this; }
  /** a checkpoint flag `at` units back */
  checkpoint(at: number) { this.checkpoints.push(this.x - at); return this; }

  done(meta: { id: number; world: number; name: string; chase?: { skin: string }; breather?: boolean }, finishPad = 6): Level {
    this.ground(finishPad);
    return {
      id: meta.id, world: meta.world, name: meta.name,
      start: { x: 1, y: this.solids[0] ? this.solids[0].y + this.solids[0].h : 0 },
      finish: this.x - 3,
      solids: this.solids, hazards: this.hazards, kaudi: this.kaudi,
      checkpoints: this.checkpoints, zones: this.zones,
      ...(meta.chase ? { chase: this.chaseZones.length ? { ...meta.chase, zones: this.chaseZones } : meta.chase } : {}),
      ...(meta.breather ? { breather: true } : {}),
      ...(this.rests.length ? { rests: this.rests } : {}),
    };
  }
}
