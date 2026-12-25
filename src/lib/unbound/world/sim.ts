/**
 * India Unbound — moving around the city: the officer on foot (walk or run),
 * and people on the pavements who keep the streets alive. Plain functions on
 * a small state, so they can be tested. Vehicles join in round 4.
 */
import { blocked, nearBuildings, onRoad, type CityMap } from '../city/gen';
import { rng, type Rand } from '../rng';

export const WALK = 3.4, RUN = 6.5;
export const OFFICER_R = 0.45;
/** How close to a doorstep counts as being there. */
export const ARRIVE_R = 7;

export interface Body { x: number; z: number; rot: number; speed: number }
export interface Walker extends Body { id: number; tx: number; tz: number; tint: number; wait: number }
export interface World {
  officer: Body & { anim: number };
  people: Walker[];
  t: number;
  seed: number;
}
/** What the controls ask for: a direction on the map (length 0 to 1) and whether to run. */
export interface Move { mx: number; mz: number; run: boolean }

export function newWorld(m: CityMap, x: number, z: number, seed: number): World {
  const w: World = { officer: { x, z, rot: 0, speed: 0, anim: 0 }, people: [], t: 0, seed };
  fillPeople(m, w, rng(seed));
  return w;
}

/** Moves a body by (dx, dz), sliding along walls instead of stopping dead. */
export function slide(m: CityMap, b: Body, dx: number, dz: number, r = OFFICER_R) {
  if (!blocked(m, b.x + dx, b.z + dz, r)) { b.x += dx; b.z += dz; return; }
  if (!blocked(m, b.x + dx, b.z, r)) { b.x += dx; return; }
  if (!blocked(m, b.x, b.z + dz, r)) { b.z += dz; }
}

export function stepOfficer(m: CityMap, w: World, mv: Move, dt: number) {
  const o = w.officer;
  const len = Math.min(1, Math.hypot(mv.mx, mv.mz));
  const speed = len < 0.05 ? 0 : (mv.run || len > 0.92 ? RUN : WALK) * Math.max(0.35, len);
  if (speed > 0) {
    const dx = mv.mx / (Math.hypot(mv.mx, mv.mz) || 1), dz = mv.mz / (Math.hypot(mv.mx, mv.mz) || 1);
    // turn smoothly towards where we're going
    const want = Math.atan2(dx, dz);
    let d = want - o.rot; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    o.rot += d * Math.min(1, dt * 12);
    // small steps so fast movement never jumps through a thin wall
    const steps = Math.max(1, Math.ceil((speed * dt) / 0.3));
    for (let i = 0; i < steps; i++) slide(m, o, (dx * speed * dt) / steps, (dz * speed * dt) / steps);
    o.anim += speed * dt * 1.6;
  }
  o.speed = speed;
}

// ---------------------------------------------------------------- people on the pavements

const PEOPLE = 34, NEAR = 130;

/** A point on a pavement near (x, z): the edge of a road, clear of buildings. */
function pavementNear(m: CityMap, r: Rand, x: number, z: number, minD: number, maxD: number): { x: number; z: number } | null {
  for (let k = 0; k < 20; k++) {
    const a = r() * Math.PI * 2, d = minD + r() * (maxD - minD);
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    const rd = m.roads[Math.floor(r() * m.roads.length)];
    // snap to the nearest road's edge
    const vert = rd.x1 === rd.x2;
    const sx = vert ? rd.x1 + (r() < 0.5 ? -1 : 1) * (rd.w / 2 - 0.8) : Math.min(Math.max(px, Math.min(rd.x1, rd.x2)), Math.max(rd.x1, rd.x2));
    const sz = vert ? Math.min(Math.max(pz, Math.min(rd.z1, rd.z2)), Math.max(rd.z1, rd.z2)) : rd.z1 + (r() < 0.5 ? -1 : 1) * (rd.w / 2 - 0.8);
    if (Math.hypot(sx - x, sz - z) > maxD || Math.hypot(sx - x, sz - z) < minD * 0.5) continue;
    if (!blocked(m, sx, sz, 0.4) && onRoad(m, sx, sz)) return { x: sx, z: sz };
  }
  return null;
}

function fillPeople(m: CityMap, w: World, r: Rand) {
  let id = w.people.reduce((a, p) => Math.max(a, p.id), 0) + 1;
  const o = w.officer;
  let tries = 0;
  while (w.people.length < PEOPLE && tries++ < PEOPLE * 3) {
    const p = pavementNear(m, r, o.x, o.z, w.people.length < PEOPLE / 2 ? 15 : 40, NEAR);
    if (!p) continue;
    const t = pavementNear(m, r, p.x, p.z, 20, 60) ?? p;
    w.people.push({ id: id++, x: p.x, z: p.z, rot: 0, speed: 0, tx: t.x, tz: t.z, tint: Math.floor(r() * 12), wait: r() * 3 });
  }
}

export function stepPeople(m: CityMap, w: World, dt: number) {
  const r = rng(w.seed ^ Math.floor(w.t * 10));
  const o = w.officer;
  w.people = w.people.filter((p) => Math.hypot(p.x - o.x, p.z - o.z) < NEAR + 30);
  for (const p of w.people) {
    if (p.wait > 0) { p.wait -= dt; p.speed = 0; continue; }
    const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz);
    if (d < 1.2) {
      const t = pavementNear(m, r, p.x, p.z, 15, 60);
      if (t) { p.tx = t.x; p.tz = t.z; }
      p.wait = r() * 4;
      continue;
    }
    // step aside from the officer
    let ax = dx / d, az = dz / d;
    const ox = p.x - o.x, oz = p.z - o.z, od = Math.hypot(ox, oz);
    if (od < 2.5) { ax += (ox / od) * 1.5; az += (oz / od) * 1.5; }
    const al = Math.hypot(ax, az) || 1;
    const sp = 1.3;
    const bx = p.x, bz = p.z;
    slide(m, p, (ax / al) * sp * dt, (az / al) * sp * dt, 0.35);
    if (Math.hypot(p.x - bx, p.z - bz) < 0.001) { p.wait = 1; p.tx = p.x; p.tz = p.z; }
    p.rot = Math.atan2(ax, az); p.speed = sp;
  }
  fillPeople(m, w, r);
}

export function step(m: CityMap, w: World, mv: Move, dt: number) {
  w.t += dt;
  stepOfficer(m, w, mv, dt);
  stepPeople(m, w, dt);
}

/** The place whose doorstep the officer is standing at, if any. */
export function arrivedAt(w: World, spots: Record<string, { x: number; z: number }>, ids: string[]): string | null {
  let best: string | null = null, bd = ARRIVE_R;
  for (const id of ids) { const s = spots[id]; if (!s) continue; const d = Math.hypot(s.x - w.officer.x, s.z - w.officer.z); if (d < bd) { bd = d; best = id; } }
  return best;
}

/** Straight-line distance to a place (for the arrow on screen). */
export const distTo = (w: World, s: { x: number; z: number }) => Math.hypot(s.x - w.officer.x, s.z - w.officer.z);

// keep the import used for older bundlers
void nearBuildings;
