/**
 * India Unbound — moving around the city: the officer on foot (walk or run)
 * or riding a bike, an auto or a car, people on the pavements who step aside,
 * and traffic on the roads. Plain functions on a small state, so they can be
 * tested.
 *
 * Nobody can be run over: people jump out of the way. Driving into people or
 * crashing hard raises the officer's review score instead (a near miss), and
 * too many in one day takes the driving licence away until tomorrow.
 */
import { blocked, nearBuildings, onRoad, type CityMap } from '../city/gen';
import { rng, type Rand } from '../rng';

export const WALK = 3.4, RUN = 6.5;
export const OFFICER_R = 0.45;
/** How close to a doorstep counts as being there. */
export const ARRIVE_R = 7;

export interface Body { x: number; z: number; rot: number; speed: number }
export interface Walker extends Body { id: number; tx: number; tz: number; tint: number; wait: number }
export type VehicleKind = 'bike' | 'auto' | 'car';
export interface Vehicle extends Body { id: number; kind: VehicleKind; tint: number; police?: boolean }
/** A car in traffic, driving from crossing to crossing. */
export interface Traffic extends Body { id: number; from: number; to: number; tint: number; kind: VehicleKind }
export type WorldEvent = { t: 'nearMiss'; x: number; z: number } | { t: 'crash'; hard: boolean } | { t: 'ride'; kind: VehicleKind } | { t: 'getOff' };
export interface World {
  officer: Body & { anim: number };
  people: Walker[];
  vehicles: Vehicle[];
  traffic: Traffic[];
  /** the vehicle the officer is riding */
  ride: number | null;
  events: WorldEvent[];
  t: number;
  seed: number;
}
/** What the controls ask for: a direction on the map (length 0 to 1) and whether to run. */
export interface Move { mx: number; mz: number; run: boolean }

export function newWorld(m: CityMap, x: number, z: number, seed: number): World {
  const w: World = { officer: { x, z, rot: 0, speed: 0, anim: 0 }, people: [], vehicles: [], traffic: [], ride: null, events: [], t: 0, seed };
  const r = rng(seed);
  parkVehicles(m, w, r);
  fillPeople(m, w, r);
  fillTraffic(m, w, r);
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
  const fast = w.ride !== null && o.speed > 3;
  for (const p of w.people) {
    const ox = p.x - o.x, oz = p.z - o.z, od = Math.hypot(ox, oz) || 0.01;
    if (fast && od < 1.8) {
      // nobody is ever run over: they jump clear to the side, and it counts against the officer
      const sx = Math.cos(o.rot), sz = -Math.sin(o.rot);
      const side = ox * sx + oz * sz >= 0 ? 1 : -1;
      for (const k of [side, -side]) {
        const jx = p.x + sx * k * 2.6, jz = p.z + sz * k * 2.6;
        if (!blocked(m, jx, jz, 0.35)) { p.x = jx; p.z = jz; break; }
      }
      p.wait = 1.5;
      w.events.push({ t: 'nearMiss', x: p.x, z: p.z });
      continue;
    }
    if (p.wait > 0) { p.wait -= dt; p.speed = 0; continue; }
    const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz);
    if (d < 1.2) {
      const t = pavementNear(m, r, p.x, p.z, 15, 60);
      if (t) { p.tx = t.x; p.tz = t.z; }
      p.wait = r() * 4;
      continue;
    }
    // step aside from the officer, and well aside from a moving vehicle
    let ax = dx / d, az = dz / d;
    if (od < (fast ? 7 : 2.5)) { ax += (ox / od) * (fast ? 4 : 1.5); az += (oz / od) * (fast ? 4 : 1.5); }
    const al = Math.hypot(ax, az) || 1;
    const sp = fast && od < 7 ? 3.2 : 1.3;
    const bx = p.x, bz = p.z;
    slide(m, p, (ax / al) * sp * dt, (az / al) * sp * dt, 0.35);
    if (Math.hypot(p.x - bx, p.z - bz) < 0.001) { p.wait = 1; p.tx = p.x; p.tz = p.z; }
    p.rot = Math.atan2(ax, az); p.speed = sp;
  }
  fillPeople(m, w, r);
}

export function step(m: CityMap, w: World, mv: Move, dt: number) {
  w.t += dt;
  if (w.ride !== null) drive(m, w, mv, dt);
  else stepOfficer(m, w, mv, dt);
  stepPeople(m, w, dt);
  stepTraffic(m, w, dt);
}

// ---------------------------------------------------------------- vehicles

export const VEHICLES: Record<VehicleKind, { top: number; accel: number; turn: number; r: number }> = {
  bike: { top: 17, accel: 9, turn: 3.2, r: 0.7 },
  auto: { top: 12, accel: 6, turn: 2.6, r: 1.0 },
  car: { top: 22, accel: 8, turn: 2.2, r: 1.3 },
};
/** How close the officer must be to get on a vehicle. */
export const RIDE_R = 3.5;

/** The Crime Branch bike and car outside the office, and autos and bikes parked around the district. */
function parkVehicles(m: CityMap, w: World, r: Rand) {
  let id = 1;
  const hq = m.hq;
  const near = (x: number, z: number, kind: VehicleKind, police: boolean) => {
    for (let k = 0; k < 30; k++) {
      const spread = 2 + k * 0.6;
      const px = x + (r() - 0.5) * spread * 2, pz = z + (r() - 0.5) * spread;
      if (!blocked(m, px, pz, VEHICLES[kind].r + 0.3)) { w.vehicles.push({ id: id++, kind, x: px, z: pz, rot: Math.PI / 2, speed: 0, tint: Math.floor(r() * 6), police }); return; }
    }
  };
  near(hq.x - 3, hq.z + 1, 'bike', true);
  near(hq.x + 4, hq.z + 1, 'car', true);
  // an auto stand or a parked bike at one doorstep in twelve
  m.spots.forEach((sp, i) => { if (i % 12 === 5) near(sp.x, sp.z, i % 24 === 5 ? 'auto' : 'bike', false); });
}

/** The vehicle the officer can get on from here, if any. */
export function vehicleNear(w: World): Vehicle | null {
  let best: Vehicle | null = null, bd = RIDE_R;
  for (const v of w.vehicles) { const d = Math.hypot(v.x - w.officer.x, v.z - w.officer.z); if (d < bd) { bd = d; best = v; } }
  return best;
}

export function getOn(w: World, id: number): boolean {
  const v = w.vehicles.find((x) => x.id === id);
  if (!v || w.ride !== null || Math.hypot(v.x - w.officer.x, v.z - w.officer.z) > RIDE_R) return false;
  w.ride = id; w.officer.x = v.x; w.officer.z = v.z; w.officer.rot = v.rot; w.officer.speed = 0;
  w.events.push({ t: 'ride', kind: v.kind });
  return true;
}

/** Gets off beside the vehicle, on open ground. */
export function getOff(m: CityMap, w: World): boolean {
  const v = w.vehicles.find((x) => x.id === w.ride);
  if (!v) { w.ride = null; return false; }
  if (Math.abs(v.speed) > 3) return false;
  v.speed = 0;
  const side = v.rot + Math.PI / 2;
  for (const d of [2.2, -2.2, 3.5, -3.5]) {
    const x = v.x + Math.sin(side) * d, z = v.z + Math.cos(side) * d;
    if (!blocked(m, x, z, OFFICER_R)) { w.officer.x = x; w.officer.z = z; w.ride = null; w.events.push({ t: 'getOff' }); return true; }
  }
  return false;
}

export const riding = (w: World): Vehicle | null => (w.ride === null ? null : w.vehicles.find((x) => x.id === w.ride) ?? null);

/** Arcade driving: the stick points where to go; push further to go faster, pull back to brake and reverse. */
function drive(m: CityMap, w: World, mv: Move, dt: number) {
  const v = riding(w);
  if (!v) { w.ride = null; return; }
  const spec = VEHICLES[v.kind];
  const len = Math.min(1, Math.hypot(mv.mx, mv.mz));
  let wantSpeed = 0;
  if (len > 0.08) {
    const want = Math.atan2(mv.mx, mv.mz);
    let d = want - v.rot; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    if (Math.abs(d) > 2.4 && v.speed < 4) { wantSpeed = -spec.top * 0.3 * len; }
    else {
      const turnRate = spec.turn * Math.min(1, 0.35 + Math.abs(v.speed) / 6);
      v.rot += Math.max(-turnRate * dt, Math.min(turnRate * dt, d));
      wantSpeed = spec.top * len * (Math.abs(d) > 1.2 ? 0.4 : 1);
    }
  }
  const acc = wantSpeed > v.speed ? spec.accel : spec.accel * 1.6;
  v.speed += Math.max(-acc * dt, Math.min(acc * dt, wantSpeed - v.speed));
  const steps = Math.max(1, Math.ceil((Math.abs(v.speed) * dt) / 0.3));
  for (let i = 0; i < steps; i++) {
    const dx = (Math.sin(v.rot) * v.speed * dt) / steps, dz = (Math.cos(v.rot) * v.speed * dt) / steps;
    if (blocked(m, v.x + dx, v.z + dz, spec.r)) {
      const hard = Math.abs(v.speed) > 10;
      w.events.push({ t: 'crash', hard });
      slide(m, v, dx, dz, spec.r);
      v.speed *= 0.3;
      break;
    }
    v.x += dx; v.z += dz;
  }
  // traffic: bump and slow down
  for (const c of w.traffic) {
    if (Math.hypot(c.x - v.x, c.z - v.z) < spec.r + VEHICLES[c.kind].r) {
      if (Math.abs(v.speed) > 8) w.events.push({ t: 'crash', hard: Math.abs(v.speed) > 14 });
      v.speed *= 0.2; c.speed = 0;
      v.x -= Math.sin(v.rot) * 0.5; v.z -= Math.cos(v.rot) * 0.5;
    }
  }
  w.officer.x = v.x; w.officer.z = v.z; w.officer.rot = v.rot; w.officer.speed = Math.abs(v.speed);
}

// ---------------------------------------------------------------- traffic

const TRAFFIC = 12;
function fillTraffic(m: CityMap, w: World, r: Rand) {
  let id = w.traffic.reduce((a, c) => Math.max(a, c.id), 0) + 1;
  const o = w.officer;
  let tries = 0;
  while (w.traffic.length < TRAFFIC && tries++ < 60) {
    const n = m.nodes[Math.floor(r() * m.nodes.length)];
    const d = Math.hypot(n.x - o.x, n.z - o.z);
    if (d < 40 || d > 200) continue;
    const to = n.links[Math.floor(r() * n.links.length)];
    w.traffic.push({ id: id++, from: n.id, to, x: n.x, z: n.z, rot: 0, speed: 8, tint: Math.floor(r() * 8), kind: r() < 0.25 ? 'auto' : r() < 0.3 ? 'bike' : 'car' });
  }
}

/** Cars drive on the left (as in India), from crossing to crossing, and stop for the officer and for people. */
function stepTraffic(m: CityMap, w: World, dt: number) {
  const r = rng((w.seed * 7) ^ Math.floor(w.t * 3));
  const o = w.officer;
  w.traffic = w.traffic.filter((c) => Math.hypot(c.x - o.x, c.z - o.z) < 240);
  for (const c of w.traffic) {
    const a = m.nodes[c.from], b = m.nodes[c.to];
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
    const ux = dx / len, uz = dz / len;
    // keep left: offset to the left of the direction of travel
    const lx = uz * 2.6, lz = -ux * 2.6;
    const tx = b.x + lx, tz = b.z + lz;
    const ahead = (x: number, z: number, rad: number) => { const px = x - c.x, pz = z - c.z; const along = px * ux + pz * uz; return along > 0 && along < 9 && Math.abs(px * uz - pz * ux) < rad; };
    const blockedAhead = ahead(o.x, o.z, 2.2) || w.people.some((p) => ahead(p.x, p.z, 1.6)) || w.traffic.some((q) => q !== c && ahead(q.x, q.z, 1.8));
    const top = c.kind === 'auto' ? 9 : c.kind === 'bike' ? 12 : 13;
    c.speed += Math.max(-14 * dt, Math.min(5 * dt, (blockedAhead ? 0 : top) - c.speed));
    const rem = Math.hypot(tx - c.x, tz - c.z);
    if (rem < 1.5) {
      const node = m.nodes[c.to];
      const options = node.links.filter((x) => x !== c.from);
      c.from = c.to; c.to = (options.length ? options : node.links)[Math.floor(r() * (options.length || node.links.length))];
      continue;
    }
    const step = Math.min(rem, c.speed * dt);
    c.x += ((tx - c.x) / rem) * step; c.z += ((tz - c.z) / rem) * step;
    c.rot = Math.atan2(ux, uz);
  }
  fillTraffic(m, w, r);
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

// ---------------------------------------------------------------- auto-drive

/** Follows a way: returns the move towards the next point, and drops points once reached. */
export function autoMove(w: World, way: { x: number; z: number }[]): Move {
  const o = w.officer;
  const v = riding(w);
  const reach = v ? 7 : 2.5;
  while (way.length && Math.hypot(way[0].x - o.x, way[0].z - o.z) < reach) way.shift();
  if (!way.length) return { mx: 0, mz: 0, run: false };
  const p = way[0], dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz) || 1;
  // slow down for the last stretch and before a turn
  const slow = way.length === 1 ? Math.min(1, d / 25) : 1;
  const f = v ? Math.max(0.35, slow) : 1;
  return { mx: (dx / d) * f, mz: (dz / d) * f, run: !v };
}

/** Puts the officer on the platform of another halt (getting off any vehicle first). */
export function takeTrain(w: World, to: { x: number; z: number }) {
  if (w.ride !== null) { const v = riding(w); if (v) v.speed = 0; w.ride = null; }
  w.officer.x = to.x; w.officer.z = to.z; w.officer.speed = 0;
  w.people = []; w.traffic = [];
}
