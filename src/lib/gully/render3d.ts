/**
 * Gully Cricket Super Over in 3D (Three.js / WebGL): a tilted view from
 * behind the batter, down a lane between houses to the end house. Downloaded
 * only when the game opens. It only DRAWS: every rule is in sim.ts.
 *
 * Lane points (x across, y along the lane, h up) become world points
 * (x, h, -y).
 */
import * as THREE from 'three';
import { endHOf, LANE, sideHOf, type OverDef } from './sim';
import { gullyTheme } from './theme';
import { anyBowler } from './maker';
import { BALL_COLOUR, KID_COLOURS, type Renderer, type RenderOptions, type View } from './view';
import { CATCH_REACH, ONE_BOUNCE_REACH } from './sim';
import { isCut, shotCam, type CamKey, type LanePt } from './cam';
import { armsUp, crouch, fingerUp, lookFor, makeDog, makePerson, myLook, reach, ready, rest, stride, sulk, trot, waveFour, type MatFn } from './people';

const lambert = (c: string) => new THREE.MeshLambertMaterial({ color: c });
const P = (x: number, y: number, h = 0) => new THREE.Vector3(x, h, -y);

export function create3D(canvas: HTMLCanvasElement, over: OverDef, opts: RenderOptions): Renderer {
  // one material per colour and kind of part, shared by everyone in the lane
  const mats = new Map<string, THREE.Material>();
  const mat: MatFn = (c, part) => {
    const k = `${part}-${c}`;
    let m = mats.get(k);
    if (!m) { m = part === 'eye' ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshLambertMaterial({ color: c }); mats.set(k, m); }
    return m;
  };
  const th = gullyTheme(over.gully);
  const low = opts.quality === 'low';
  const half = over.lane.width / 2, end = over.lane.end;
  const SH = sideHOf(over), EH = endHOf(over);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : opts.quality === 'medium' ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(th.sky[0]);
  scene.fog = new THREE.Fog(th.sky[1], 30, 60);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 160);
  // a left-hander: the whole lane is drawn the other way round (three.js copes with the mirror)
  const mirror = opts.lefty ? -1 : 1;
  if (opts.lefty) scene.scale.x = -1;
  // the camera moves with the play (cam.ts says where); it eases between shots and cuts for the big moments
  const cam = { key: '' as CamKey | '', pos: { x: 0, y: 0, h: 0 } as LanePt, look: { x: 0, y: 0, h: 0 } as LanePt, fov: 0 };
  let baseFov = 50;
  const camLook = new THREE.Vector3();
  scene.add(new THREE.HemisphereLight('#ffffff', th.ground, 1.05 - th.night * 0.7));
  const sun = new THREE.DirectionalLight('#fff7e0', 1.1 - th.night * 0.6); sun.position.set(-4, 10, 4); scene.add(sun);

  // the lane floor, with a worn strip down the middle where the pitch is
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(over.lane.width + 0.02, end + 8), lambert(th.ground));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -(end - 8) / 2 - 2); scene.add(floor);
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(1.6, LANE.pitch + 1), lambert('#c2b8a3'));
  pitch.rotation.x = -Math.PI / 2; pitch.position.set(0, 0.005, -LANE.pitch / 2); scene.add(pitch);
  // a chalk crease at each end
  for (const y of [0.6, LANE.pitch - 0.6]) {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.05), new THREE.MeshBasicMaterial({ color: '#f8fafc' }));
    c.rotation.x = -Math.PI / 2; c.position.copy(P(0, y, 0.01)); scene.add(c);
  }
  // a drain along each side
  for (const s of [-1, 1]) {
    const drain = new THREE.Mesh(new THREE.PlaneGeometry(0.25, end + 6), lambert('#57534e'));
    drain.rotation.x = -Math.PI / 2; drain.position.set(s * (half - 0.13), 0.004, -(end - 6) / 2 - 3); scene.add(drain);
  }

  // houses along both sides: one front every 5 m, with doors, and the windows that are out if hit
  const houseLen = 5;
  for (const side of [-1, 1] as const) {
    let k = side === -1 ? 0 : 3;
    for (let y = -4; y < end; y += houseLen, k++) {
      const len = Math.min(houseLen, end - y);
      const box = new THREE.Mesh(new THREE.BoxGeometry(2, SH, len - 0.04), lambert(th.houses[k % th.houses.length]));
      box.position.copy(P(side * (half + 1), y + len / 2, SH / 2)); scene.add(box);
      // a parapet on the top
      const lip = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, len), lambert('#e7e5e4'));
      lip.position.copy(P(side * (half + 1), y + len / 2, SH + 0.07)); scene.add(lip);
      if (k % 2 === 0 && y > 0) {
        const door = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.9), lambert('#7c2d12'));
        door.position.copy(P(side * (half - 0.005), y + 1.4, 0.95)); door.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2; scene.add(door);
      }
    }
  }
  const glassMat = new THREE.MeshLambertMaterial({ color: '#7dd3fc', emissive: '#0c4a6e', emissiveIntensity: 0.25 });
  const brokenMat = new THREE.MeshLambertMaterial({ color: '#0f172a' });
  const windows: THREE.Mesh[] = over.windows.map((w) => {
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(w.to - w.from + 0.16, w.high - w.low + 0.16), lambert('#f5f5f4'));
    frame.position.copy(P(w.side * (half - 0.01), (w.from + w.to) / 2, (w.low + w.high) / 2));
    frame.rotation.y = w.side === -1 ? Math.PI / 2 : -Math.PI / 2; scene.add(frame);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w.to - w.from, w.high - w.low), glassMat);
    pane.position.copy(P(w.side * (half - 0.02), (w.from + w.to) / 2, (w.low + w.high) / 2));
    pane.rotation.y = frame.rotation.y; scene.add(pane);
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.05, w.high - w.low), lambert('#f5f5f4'));
    bar.position.copy(P(w.side * (half - 0.025), (w.from + w.to) / 2, (w.low + w.high) / 2)); bar.rotation.y = frame.rotation.y; scene.add(bar);
    return pane;
  });

  // the end house: its wall is the FOUR, its roof the SIX
  const endWall = new THREE.Mesh(new THREE.BoxGeometry(over.lane.width + 4, EH, LANE.roof), lambert(th.houses[2 % th.houses.length]));
  endWall.position.copy(P(0, end + LANE.roof / 2, EH / 2)); scene.add(endWall);
  const roofGeo = new THREE.BoxGeometry(over.lane.width + 4.4, 0.18, LANE.roof * 1.15);
  const roof = new THREE.Mesh(roofGeo, lambert(th.roof));
  roof.position.copy(P(0, end + LANE.roof / 2, EH + 0.75)); roof.rotation.x = 0.38; scene.add(roof);
  const endDoor = new THREE.Mesh(new THREE.PlaneGeometry(1, 2), lambert('#78350f'));
  endDoor.position.copy(P(1.6, end - 0.01, 1)); scene.add(endDoor);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.5), new THREE.MeshBasicMaterial({ color: th.accent }));
  sign.position.copy(P(-1.2, end - 0.01, 2.3)); scene.add(sign);
  // a water tank on the roof, and a far skyline
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.9, 12), lambert('#1f2937'));
  tank.position.copy(P(-2.6, end + 2.5, EH + 1.4)); scene.add(tank);
  for (let i = 0; i < 7; i++) {
    const hgt = 4 + ((i * 37) % 5);
    const b = new THREE.Mesh(new THREE.BoxGeometry(3, hgt, 3), lambert(th.houses[(i + 1) % th.houses.length]));
    b.position.copy(P(-9 + i * 3, end + 9 + (i % 2) * 2, hgt / 2)); scene.add(b);
  }
  // flower pots by the walls (just for looks)
  for (const [x, y] of [[-half + 0.35, 4], [half - 0.35, 10], [-half + 0.35, 22]]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.32, 10), lambert('#b45309'));
    pot.position.copy(P(x, y, 0.16)); scene.add(pot);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), lambert('#15803d'));
    leaf.position.copy(P(x, y, 0.45)); scene.add(leaf);
  }

  // things in the lane: a parked scooter, a resting cow, the tea stall, the well, a washing line
  for (const ob of over.objects ?? []) {
    const g = new THREE.Group(); g.position.copy(P(ob.x, ob.y)); scene.add(g);
    if (ob.kind === 'scooter') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 1.5), lambert('#dc2626')); body.position.y = 0.55; g.add(body);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.6), lambert('#111827')); seat.position.set(0, 0.88, 0.2); g.add(seat);
      for (const z of [-0.6, 0.6]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 14), lambert('#111827')); w.rotation.z = Math.PI / 2; w.position.set(0, 0.24, z); g.add(w); }
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.06), lambert('#9ca3af')); bar.position.set(0, 1.05, -0.65); g.add(bar);
    } else if (ob.kind === 'cow') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.7, 0.8), lambert('#f5f5f4')); body.position.y = 0.45; g.add(body);
      const spot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.71, 0.5), lambert('#57534e')); spot.position.set(0.3, 0.45, 0.05); g.add(spot);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.4, 0.4), lambert('#f5f5f4')); head.position.set(-1.0, 0.75, 0); g.add(head);
      for (const z of [-0.15, 0.15]) { const horn = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 6), lambert('#d6d3d1')); horn.position.set(-1.05, 1.02, z); g.add(horn); }
    } else if (ob.kind === 'stall') {
      const counter = new THREE.Mesh(new THREE.BoxGeometry(ob.w, ob.h, ob.d), lambert('#92400e')); counter.position.y = ob.h / 2; g.add(counter);
      const top = new THREE.Mesh(new THREE.BoxGeometry(ob.w + 0.4, 0.06, ob.d + 0.3), lambert(th.accent)); top.position.y = 2.1; g.add(top);
      for (const z of [-ob.d / 2, ob.d / 2]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6), lambert('#78716c')); pole.position.set(0, 1.55, z); g.add(pole); }
      const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), lambert('#a8a29e')); kettle.position.set(0, ob.h + 0.14, 0); g.add(kettle);
    } else if (ob.kind === 'well') {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(ob.w / 2, ob.w / 2, ob.h, 20, 1, true), new THREE.MeshLambertMaterial({ color: '#78716c', side: THREE.DoubleSide }));
      ring.position.y = ob.h / 2; g.add(ring);
      const water = new THREE.Mesh(new THREE.CircleGeometry(ob.w / 2 - 0.05, 20), lambert('#0c4a6e')); water.rotation.x = -Math.PI / 2; water.position.y = 0.3; g.add(water);
    } else if (ob.kind === 'puddle') {
      const pud = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), new THREE.MeshLambertMaterial({ color: '#1e3a5f', emissive: '#38bdf8', emissiveIntensity: 0.15, transparent: true, opacity: 0.85 }));
      pud.rotation.x = -Math.PI / 2; pud.scale.set(ob.w, ob.d, 1); pud.position.y = 0.012; g.add(pud);
    } else if (ob.kind === 'line') {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, ob.w, 6), lambert('#e7e5e4')); rope.rotation.z = Math.PI / 2; rope.position.y = ob.h; g.add(rope);
      const cloth = ['#f472b6', '#60a5fa', '#facc15', '#4ade80', '#f97316'];
      for (let i = 0; i < 5; i++) {
        const c = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.6), new THREE.MeshLambertMaterial({ color: cloth[i], side: THREE.DoubleSide }));
        c.position.set(-ob.w / 2 + 0.8 + i * (ob.w - 1.6) / 4, ob.h - 0.3, 0); g.add(c);
      }
    }
  }

  // what makes each gully look like itself
  if (over.gully === 3) {
    // thatch on the mud huts, fields beyond, and a haystack for a roof
    for (const side of [-1, 1]) for (let y = 0; y < end; y += 5) {
      const th3 = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.2, 4), lambert('#ca8a04')); th3.position.copy(P(side * (half + 1), y + 2.5, SH + 0.6)); th3.rotation.y = Math.PI / 4; scene.add(th3);
    }
    const hay = new THREE.Mesh(new THREE.SphereGeometry(2.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), lambert('#eab308')); hay.position.copy(P(0, end + 2, EH - 0.2)); scene.add(hay);
    const field = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), lambert('#65a30d')); field.rotation.x = -Math.PI / 2; field.position.set(0, -0.02, -(end + 15)); scene.add(field);
  } else if (over.gully === 4) {
    // a terrace: water tanks and the city far below the edges
    for (const [x, y] of [[-half - 1.5, 6], [half + 1.5, 15]]) { const t4 = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.4, 14), lambert('#1f2937')); t4.position.copy(P(x, y, 0.7)); scene.add(t4); }
    const city = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), lambert('#94a3b8')); city.rotation.x = -Math.PI / 2; city.position.set(0, -12, -20); scene.add(city);
  } else if (over.gully === 6) {
    // railway colony: a train line runs past the end of the ground
    for (const dx of [-0.7, 0.7]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(80, 0.08, 0.08), lambert('#6b7280')); rail.position.copy(P(0, end + 8 + dx, 0.05)); scene.add(rail); }
    const train = new THREE.Mesh(new THREE.BoxGeometry(14, 2.6, 2.6), lambert('#1d4ed8')); train.position.copy(P(-10, end + 8, 1.4)); scene.add(train);
  } else if (over.gully === 7 && !opts.light) {
    // monsoon: grey sky, and rain streaks
    const drops = new THREE.Group();
    const dropMat = new THREE.MeshBasicMaterial({ color: '#cbd5e1', transparent: true, opacity: 0.5 });
    for (let i = 0; i < (low ? 60 : 160); i++) { const dr = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.35, 0.01), dropMat); dr.position.set(((i * 37) % 100) / 100 * 12 - 6, ((i * 53) % 100) / 100 * 8, -((i * 71) % 100) / 100 * (end + 4)); drops.add(dr); }
    scene.add(drops);
    (scene.userData as { rain?: THREE.Group }).rain = drops;
  } else if (over.gully === 8) {
    // hills behind the town
    for (let i = 0; i < 5; i++) { const hill = new THREE.Mesh(new THREE.ConeGeometry(9, 10 + (i % 3) * 3, 6), lambert(i % 2 ? '#166534' : '#15803d')); hill.position.copy(P(-20 + i * 10, end + 25, 4)); scene.add(hill); }
  } else if (over.gully === 9) {
    // the school building, with a clock
    const school = new THREE.Mesh(new THREE.BoxGeometry(over.lane.width + 6, 2.4, 3), lambert('#fde68a')); school.position.copy(P(0, end + 2, EH + 1.2)); scene.add(school);
    const clock = new THREE.Mesh(new THREE.CircleGeometry(0.45, 20), new THREE.MeshBasicMaterial({ color: '#f8fafc' })); clock.position.copy(P(0, end + 0.45, EH + 1.6)); scene.add(clock);
  } else if (over.gully === 10) {
    // festival night: strings of little lights along the walls, and lamps
    const bulb = ['#f0abfc', '#fde047', '#67e8f9', '#fca5a5', '#86efac'];
    for (const side of [-1, 1]) for (let y = 0; y < end; y += 0.8) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshBasicMaterial({ color: bulb[Math.round(y / 0.8) % bulb.length] }));
      b.position.copy(P(side * (half - 0.03), y, SH - 0.15 - Math.abs(Math.sin(y * 0.8)) * 0.3)); scene.add(b);
    }
    for (const [x, y] of [[-half + 0.4, 3], [half - 0.4, 14]]) { const lamp = new THREE.PointLight('#fde68a', low ? 0 : 1.2, 12); lamp.position.copy(P(x, y, 3)); scene.add(lamp); }
  } else if (over.gully === 5) {
    // the sea behind the boat
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), new THREE.MeshLambertMaterial({ color: '#0369a1', emissive: '#0c4a6e', emissiveIntensity: 0.2 }));
    sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.05, -(end + 32)); scene.add(sea);
    const sail = new THREE.Mesh(new THREE.ConeGeometry(1.2, 3, 3), lambert('#fef3c7')); sail.position.copy(P(1, end + 2, EH + 1.6)); scene.add(sail);
  }

  // the season event: flags of bunting across the lane
  if (opts.season) {
    const flagCols = ['#f97316', '#facc15', '#22c55e', '#3b82f6', '#ec4899'];
    for (const y of [5, 12, 19]) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, over.lane.width, 4), lambert('#e7e5e4')); rope.rotation.z = Math.PI / 2; rope.position.copy(P(0, y, SH + 0.4)); scene.add(rope);
      for (let i = 0; i < 9; i++) {
        const f = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 3), lambert(flagCols[i % flagCols.length])); f.rotation.x = Math.PI;
        f.position.copy(P(-half + 0.4 + i * (over.lane.width - 0.8) / 8, y, SH + 0.25)); scene.add(f);
      }
    }
  }

  // stumps: a wooden crate with three sticks, behind the batter
  const stumps = new THREE.Group();
  const sticks: THREE.Mesh[] = [];
  for (const x of [-0.11, 0, 0.11]) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.7, 6), lambert('#fbbf24'));
    st.position.set(x, 0.35, 0); stumps.add(st); sticks.push(st);
  }
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.3), lambert('#a16207')); crate.position.set(0, 0.1, -0.12); stumps.add(crate);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.03, 0.32), lambert('#854d0e')); lid.position.set(0, 0.215, -0.12); stumps.add(lid);
  stumps.position.copy(P(0, -0.7)); scene.add(stumps);
  // when you're bowled, the sticks, the lid and the crate fly back: each piece has a start, a throw and a spin
  const pieces = [
    ...sticks.map((m, i) => ({ m, from: m.position.clone(), v: new THREE.Vector3((i - 1) * 1.3, 2.4 + i * 0.5, 2.0 + i * 0.35), spin: 9 + i * 3, lie: Math.PI / 2 })),
    { m: lid, from: lid.position.clone(), v: new THREE.Vector3(-0.5, 2.8, 1.4), spin: 7, lie: 0 },
    { m: crate, from: crate.position.clone(), v: new THREE.Vector3(0.2, 0.9, 1.1), spin: 2.5, lie: 0.6 },
  ];
  const flyPieces = (tau: number) => {
    for (const p of pieces) {
      // up and back until it lands, then it lies where it fell
      const h0 = p.from.y, land = (p.v.y + Math.sqrt(p.v.y * p.v.y + 19.6 * Math.max(0, h0 - 0.03))) / 9.8;
      const t = Math.min(tau, land);
      p.m.position.set(p.from.x + p.v.x * t, Math.max(0.03, h0 + p.v.y * t - 4.9 * t * t), p.from.z + p.v.z * t);
      p.m.rotation.set(tau >= land ? p.lie : p.spin * t, 0, tau >= land ? 0 : p.spin * t * 0.4);
    }
  };
  // pigeons on the roofs, who take off when the ball sails over
  const birds: { g: THREE.Group; wl: THREE.Mesh; wr: THREE.Mesh; home: THREE.Vector3; dir: number; delay: number }[] = [];
  const birdMat = lambert('#64748b'), wingMat = lambert('#94a3b8');
  for (let i = 0; i < (low ? 5 : 9); i++) {
    const side = i % 2 ? 1 : -1, y = 5 + ((i * 7) % 17);
    if (y > end - 1) continue;
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), birdMat); body.scale.set(1, 0.8, 1.6); g.add(body);
    const wl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.01, 0.07), wingMat); wl.position.x = 0.09; wl.geometry.translate(0.06, 0, 0); g.add(wl);
    const wr = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.01, 0.07), wingMat); wr.position.x = -0.09; wr.geometry.translate(-0.06, 0, 0); g.add(wr);
    const home = P(side * (half + 0.2 + (i % 3) * 0.3), y, SH + 0.22);
    g.position.copy(home); g.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2; scene.add(g);
    birds.push({ g, wl, wr, home, dir: side, delay: (i % 4) * 0.05 });
  }
  // a second set (a few bricks) at the bowler's end
  const bricks = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.45, 0.16), lambert('#b45309')); bricks.position.copy(P(0, LANE.pitch + 0.4, 0.22)); scene.add(bricks);

  // ---- the people. You bat side-on, chest to the off side (+x), the bowler on your left.
  const detail: 0 | 1 = low ? 0 : 1;
  const kit = opts.kit ?? { bat: '#c8a165' };
  const me = makePerson(myLook(kit.me, kit.cap), mat, 1);
  const ME_X = -0.42;
  me.root.rotation.y = Math.PI / 2; scene.add(me.root);
  // the bat: a pivot at your hands (0 hanging down, minus lifts it behind you, plus swings it towards the bowler)
  const batPivot = new THREE.Group(); scene.add(batPivot);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.3, 8), lambert('#111827')); handle.position.y = -0.13; batPivot.add(handle);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 0.045), lambert(kit.bat)); blade.position.y = -0.56; batPivot.add(blade);
  if (kit.tape) for (const y of [-0.38, -0.56, -0.74]) { const tp = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.045, 0.05), lambert(kit.tape)); tp.position.y = y; batPivot.add(tp); }
  const gripTop = new THREE.Vector3(0, -0.03, 0), gripLow = new THREE.Vector3(0, -0.15, 0), handW = new THREE.Vector3();
  // your team-mate: the non-striker at the bowler's end, who runs your runs with you
  const buddy = makePerson(lookFor(kit.buddyName ?? 'Raju', kit.buddy ?? '#0891b2'), mat, detail);
  const BUDDY = { x: 1.0, y: LANE.pitch - 0.6 };
  scene.add(buddy.root);
  // the bowler, who runs in from far back for a quick one and a few steps for a spinner
  const bowler = makePerson(lookFor(over.bowler), mat, detail);
  const style = anyBowler(over.bowler).style;
  const runLen = style === 'fast' ? 7 : style === 'spin' || style === 'slow' ? 3 : 5;
  scene.add(bowler.root);
  // the fielders, each with their home spot
  const fielders = over.fielders.map((f, i) => {
    const p = makePerson(lookFor(f.name, KID_COLOURS[(over.id + i + 1) % KID_COLOURS.length]), mat, detail);
    scene.add(p.root);
    return { p, home: { x: f.x, y: f.y }, at: { x: f.x, y: f.y }, face: Math.atan2(-f.x, f.y) };
  });
  // rings on the ground where each fielder can catch, shown before the ball so you can aim for the gaps
  const ringMat = new THREE.MeshBasicMaterial({ color: '#fef3c7', transparent: true, opacity: 0.35, depthWrite: false });
  const rings = over.fielders.map((f) => {
    const g = new THREE.Group();
    const r = new THREE.Mesh(new THREE.RingGeometry(CATCH_REACH - 0.08, CATCH_REACH, 40), ringMat); r.rotation.x = -Math.PI / 2; g.add(r);
    if (over.moment === 'oneBounce') { const r2 = new THREE.Mesh(new THREE.RingGeometry(ONE_BOUNCE_REACH - 0.05, ONE_BOUNCE_REACH, 40), ringMat); r2.rotation.x = -Math.PI / 2; g.add(r2); }
    g.position.copy(P(f.x, f.y, 0.015)); scene.add(g); return g;
  });
  // the wicketkeeper, standing back and wide on the off side (so they never block your view of the ball)
  const keeper = makePerson(lookFor(`keeper-${over.id % 7}`), mat, detail);
  keeper.root.position.copy(P(2.0, -1.0)); keeper.root.rotation.y = Math.PI + 0.5; scene.add(keeper.root);
  // the umpire: an uncle of the lane with his chai, behind the bowler's bricks
  const umpire = makePerson({ ...lookFor('Chakri Chacha'), topKind: 'kurta', top: '#f5f5f4', bottom: '#f5f5f4', glasses: true, hairStyle: 'grey', hair: '#9ca3af' }, mat, detail);
  umpire.root.position.copy(P(-1.1, LANE.pitch + 1.2)); scene.add(umpire.root);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.07, 8), lambert('#f8fafc')); cup.position.set(0, -0.05, 0.03); umpire.handR.add(cup);
  // neighbours on the roofs, who cheer the big hits
  const watchers: { p: ReturnType<typeof makePerson>; seed: number }[] = [];
  if (SH < 4.5) for (const [side, y, name] of [[-1, 7, 'Sonu'], [1, 12, 'Dolly'], [-1, 18, 'Gattu'], [1, 21, 'Meenu']] as const) {
    if (y > end - 2) continue;
    const p = makePerson(lookFor(name), mat, 0);
    p.root.position.copy(P(side * (half + 0.9), y, SH)); p.root.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2; p.root.scale.multiplyScalar(0.95);
    scene.add(p.root); watchers.push({ p, seed: y });
  }
  // the aunty who comes to her window when the glass breaks
  const aunty = makePerson({ ...lookFor('Bijli Bua'), topKind: 'kurta', top: '#be185d', hairStyle: 'bun', dupatta: '#facc15' }, mat, detail);
  aunty.root.visible = false; scene.add(aunty.root);
  // a street dog dozing by the wall, who chases balls along the ground
  const dog = makeDog(mat, ['#b45309', '#78716c', '#e7e5e4', '#451a03'][over.id % 4]);
  const DOG_HOME = { x: -half + 0.5, y: 3.2 };
  const dogAt = { x: DOG_HOME.x, y: DOG_HOME.y };
  dog.root.position.copy(P(DOG_HOME.x, DOG_HOME.y)); dog.root.rotation.y = Math.PI * 0.9; scene.add(dog.root);
  let lastT = 0;
  const towards = (from: { x: number; y: number }, to: { x: number; y: number }, step: number) => {
    const dx = to.x - from.x, dy = to.y - from.y, d = Math.hypot(dx, dy);
    if (d <= step) { from.x = to.x; from.y = to.y; return 0; }
    from.x += (dx / d) * step; from.y += (dy / d) * step; return d;
  };

  // the ball and its shadow on the ground
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), lambert(BALL_COLOUR[over.ball] ?? '#ef4444'));
  scene.add(ball);
  const shadowMat = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.35, depthWrite: false });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.11, 16), shadowMat);
  shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
  // bits of glass, shown when a window breaks
  const shards = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Mesh(new THREE.TetrahedronGeometry(0.06), glassMat); s.position.set((i % 3) * 0.15, -(i % 4) * 0.2, (i % 2) * 0.1); shards.add(s);
  }
  shards.visible = false; scene.add(shards);

  const resize = () => {
    const w = opts.size?.w ?? (canvas.clientWidth || 1), h = opts.size?.h ?? (canvas.clientHeight || 1);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // narrow phones: step back so the whole lane fits
    baseFov = w / h < 0.7 ? 62 : 50;
    camera.fov = baseFov + cam.fov;
    camera.updateProjectionMatrix();
  };
  resize();

  return {
    render(v: View) {
      const dt = Math.min(0.1, Math.max(0, v.t - lastT)); lastT = v.t;
      const h = v.hit;
      const runs = h && !h.out && h.runs > 0 && h.runs < 4 && h.how !== 'blocked' ? h.runs : 0;
      // ---- you
      rest(me);
      let meY = 0;
      if (runs && h) {
        // running your runs: to the other end and (for 2) back
        const legT = 1.15, done = h.t / legT;
        meY = runs === 1 ? Math.min(1, done) * (LANE.pitch - 1.4) : (done <= 1 ? done : Math.max(0, 2 - done)) * (LANE.pitch - 1.4);
        stride(me, h.t * 11, 1);
        me.root.rotation.y = runs === 2 && done > 1 ? 0 : Math.PI;
      } else {
        me.root.rotation.y = Math.PI / 2;
        // the stance: feet apart, knees soft, leaning over the bat, eyes on the bowler
        me.hipL.rotation.z = 0.2; me.hipR.rotation.z = -0.16;
        me.knL.rotation.x = 0.3; me.knR.rotation.x = 0.3; me.hipL.rotation.x = -0.15; me.hipR.rotation.x = -0.15;
        me.hips.position.y = 0.89;
        me.spine.rotation.x = 0.28;
        me.neck.rotation.y = 0.5; me.head.rotation.y = 0.65; me.head.rotation.x = -0.15;
        // the swing turns your shoulders through, and a big hit steps the front foot towards the bowler
        me.spine.rotation.y = -0.25 + v.swing * 1.05 + (v.loading ? -0.15 : 0);
        me.hipL.rotation.z = 0.2 + v.swing * 0.22;
        if (h?.out && h.t > 0.5) sulk(me, Math.min(1, (h.t - 0.5) * 2));
        if (h && !h.out && h.runs >= 4 && h.t > 0.6) { me.spine.rotation.x = 0.05; me.neck.rotation.x = -0.2; }
      }
      // stepped out down the lane towards a spinner
      const stepY = !runs ? (v.step ?? 0) * 0.9 : 0;
      meY += stepY;
      me.root.position.copy(P(ME_X, meY));
      // the bat: held back, swings through; a lofted shot swings up
      const back = v.loading ? -2.4 : -1.5;
      const idle = v.swing > 0 ? 0 : Math.sin(v.t * 2.5) * 0.06;
      if (runs) {
        batPivot.position.copy(P(ME_X + 0.2, meY + 0.1, 0.95)); batPivot.rotation.set(-0.6, 0, 0.3);
      } else if (h && !h.out && h.runs >= 4 && h.t > 0.6) {
        // a big hit: the bat goes up in the air
        batPivot.position.copy(P(ME_X + 0.2, 0, 1.25)); batPivot.rotation.set(Math.PI - 0.2, 0, Math.sin(v.t * 8) * 0.2);
      } else if ((v.defend && !h) || h?.how === 'defended') {
        // a dead bat: straight down in front of you, face to the bowler
        batPivot.position.copy(P(ME_X + 0.3, stepY + 0.25, 0.9));
        batPivot.rotation.set(0.25, 0, 0.1);
      } else {
        batPivot.position.copy(P(ME_X + 0.27, stepY + 0.05, 0.93));
        batPivot.rotation.set(back + v.swing * (v.loading ? 4.4 : 3.0) + idle, 0, 0.35 - v.swing * 0.5);
      }
      // both hands on the handle
      batPivot.updateMatrixWorld(true); me.root.updateMatrixWorld(true);
      reach(me.shL, me.elL, batPivot.localToWorld(handW.copy(gripTop)));
      reach(me.shR, me.elR, batPivot.localToWorld(handW.copy(gripLow)));

      // ---- the bowler: runs in, lets go at 1, follows through
      rest(bowler); bowler.handR.rotation.set(0, 0, 0);
      const run = Math.min(1, v.bowler);
      // the tell: a quick one comes off a longer run-up
      const len = runLen * (v.tell ? 0.75 + v.tell.pace * 0.6 : 1);
      const by = LANE.pitch + len * (1 - run) - (v.bowler > 1 ? Math.min(1, v.bowler - 1) * 1.2 : 0);
      bowler.root.position.copy(P(0.35, by)); bowler.root.rotation.y = 0;
      if (v.bowler > 0 && v.bowler < 0.82) stride(bowler, v.bowler * runLen * 5.5, style === 'fast' ? 1 : style === 'medium' ? 0.75 : 0.45);
      else if (v.bowler >= 0.82 && v.bowler < 1.3) {
        // the delivery: front arm up, bowling arm over the top
        const u = Math.min(1, (v.bowler - 0.82) / 0.4);
        bowler.shL.rotation.x = -2.6 + u * 2.4; bowler.shR.rotation.x = 0.6 - u * 4.4;
        bowler.hipL.rotation.x = -0.5; bowler.knL.rotation.x = 0.2; bowler.hipR.rotation.x = 0.4 * u; bowler.knR.rotation.x = 0.6 * u;
        bowler.spine.rotation.x = 0.1 + u * 0.5;
        // the tell for spin: the wrist turned the way the ball will go
        if (v.tell && Math.abs(v.tell.turn) >= 0.25) bowler.handR.rotation.z = Math.sign(v.tell.turn) * 1.3;
      } else if (v.bowler >= 1.3) { bowler.spine.rotation.x = 0.3; bowler.shR.rotation.x = 0.3; }
      bowler.neck.rotation.x = -0.1;

      // ---- the non-striker backs up as the bowler runs in, runs with you, cheers the big hits
      rest(buddy);
      let byy = BUDDY.y - Math.min(1, v.bowler) * 1.2;
      buddy.root.rotation.y = 0;
      if (runs && h) {
        const legT = 1.15, done = h.t / legT;
        const along = runs === 1 ? Math.min(1, done) : done <= 1 ? done : Math.max(0, 2 - done);
        byy = (BUDDY.y - 1.2) - along * (LANE.pitch - 2);
        stride(buddy, h.t * 11 + 1, 1);
        buddy.root.rotation.y = runs === 2 && done > 1 ? 0 : Math.PI;
      } else if (v.cheer) { armsUp(buddy, 1, Math.sin(v.t * 12) * 0.3); buddy.hips.position.y = 0.93 + Math.abs(Math.sin(v.t * 8)) * 0.15; }
      else if (v.bowler > 0.4 && v.bowler < 1.3) ready(buddy, 0.4);
      buddy.root.position.copy(P(BUDDY.x, byy));

      // ---- fielders: ready as the ball is bowled, then after the ball; the catcher's arms go up
      fielders.forEach((f, i) => {
        rest(f.p);
        const up = v.catcher === i;
        let moving = 0;
        if (h && v.ball && !up && h.how !== 'six') {
          // chase it a little, never far from their spot
          const target = { x: Math.max(f.home.x - 2.5, Math.min(f.home.x + 2.5, v.ball.x)), y: Math.max(f.home.y - 3, Math.min(f.home.y + 3, v.ball.y)) };
          moving = towards(f.at, target, dt * 4.2);
        } else if (!h) moving = towards(f.at, f.home, dt * 2.5);
        f.p.root.position.copy(P(f.at.x, f.at.y));
        if (up) { armsUp(f.p, 1); f.p.hips.position.y = 1.05; f.p.root.rotation.y = f.face; }
        else if (moving > 0.05) { stride(f.p, v.t * 12 + i, 0.8); if (v.ball) f.p.root.rotation.y = Math.atan2(v.ball.x - f.at.x, -(v.ball.y - f.at.y)) + Math.PI; }
        else { f.p.root.rotation.y = f.face + Math.sin(v.t * 1.3 + i) * 0.1; if (v.bowler > 0.5 && v.bowler < 1.6) ready(f.p, 0.8); }
      });

      // ---- the wicketkeeper: crouched; up with the gloves when the ball comes through, an appeal when bowled
      rest(keeper);
      if ((h?.how === 'bowled' || h?.how === 'stumped') && h.t > 0.3) { armsUp(keeper, 1); keeper.hips.position.y = 0.93; }
      else if (h && (h.how === 'miss') && h.t > 0.2) { crouch(keeper, 0.5); keeper.shL.rotation.x = -1.5; keeper.shR.rotation.x = -1.5; }
      else crouch(keeper, v.bowler > 0.3 ? 1 : 0.6);

      // ---- the umpire: chai in hand, then the signal
      rest(umpire);
      umpire.elR.rotation.x = -1.6; umpire.shR.rotation.x = -0.25;
      if (h && h.t > 0.7) {
        if (h.how === 'six') armsUp(umpire, 1);
        else if (h.runs === 4 && !h.out) waveFour(umpire, v.t);
        else if (h.out) fingerUp(umpire, 1);
      }

      // ---- the neighbours on the roofs
      watchers.forEach((w, i) => {
        rest(w.p);
        if (v.cheer || (h && h.runs >= 4 && h.t > 0.5)) { armsUp(w.p, 1, Math.sin(v.t * 10 + i) * 0.3); w.p.hips.position.y = 0.93 + Math.abs(Math.sin(v.t * 7 + i)) * 0.12; }
        else { w.p.shL.rotation.x = -0.8; w.p.shR.rotation.x = -0.8; w.p.elL.rotation.x = -1.4; w.p.elR.rotation.x = -1.4; w.p.spine.rotation.x = 0.15; }
      });

      // ---- the aunty: out of her window, both arms going, when her glass breaks
      if (v.glass) {
        aunty.root.visible = true; rest(aunty);
        // she stands just inside her house and leans out of the broken window into the lane
        aunty.root.position.copy(P(v.glass.side * (half + 0.12), v.glass.y, Math.max(0, v.glass.h - 1.5)));
        aunty.root.rotation.y = v.glass.side === -1 ? Math.PI / 2 : -Math.PI / 2;
        armsUp(aunty, 0.7, Math.sin(v.t * 11) * 0.5); aunty.spine.rotation.x = 0.9; aunty.neck.rotation.x = -0.7;
      } else aunty.root.visible = false;

      // ---- the dog: up and after any ball along the ground, then back to its spot
      const chase = h && v.ball && !h.out && (h.how === 'four' || h.how === 'side' || h.how === 'ground' || h.how === 'blocked' || h.how === 'short') && h.t > 0.25;
      const dogTo = chase && v.ball ? { x: v.ball.x, y: v.ball.y - 0.6 } : DOG_HOME;
      const dd = towards(dogAt, dogTo, dt * (chase ? 6.5 : 2.2));
      dog.root.position.copy(P(dogAt.x, dogAt.y));
      if (dd > 0.05) dog.root.rotation.y = Math.atan2(dogTo.x - dogAt.x, -(dogTo.y - dogAt.y));
      trot(dog, v.t * 16, dd > 0.05 ? 1 : 0, v.t);
      // asleep with its head down when nothing is happening
      dog.head.rotation.x = dd > 0.05 || h ? 0 : 0.5;

      // stumps: standing, or flying apart when you're bowled
      flyPieces(v.stumpsDown ? (h?.how === 'bowled' || h?.how === 'stumped' ? Math.max(0, h.t - h.dur * 0.6) : 9) : 0);
      // the catching rings fade out once the ball is bowled
      ringMat.opacity = h || v.cam ? 0 : 0.35 * Math.max(0, Math.min(1, 1.6 - v.bowler));
      rings.forEach((g) => { g.visible = ringMat.opacity > 0.01; });
      // pigeons: off the roofs and away when a six goes over
      for (const bd of birds) {
        const tau = h?.how === 'six' ? h.t - 0.1 - bd.delay : -1;
        if (tau <= 0) { bd.g.visible = true; bd.g.position.copy(bd.home); bd.wl.rotation.z = 0; bd.wr.rotation.z = 0; continue; }
        bd.g.visible = tau < 4;
        bd.g.position.set(bd.home.x + bd.dir * tau * 2.2, bd.home.y + tau * 1.6 + tau * tau * 0.4, bd.home.z - tau * 2.5);
        const flap = Math.sin(tau * 32) * 0.9;
        bd.wl.rotation.z = flap; bd.wr.rotation.z = -flap;
      }
      // windows: a broken one goes dark and drops glass
      windows.forEach((w, i) => {
        const win = over.windows[i];
        const broken = !!v.glass && v.glass.side === win.side && v.glass.y >= win.from - 0.01 && v.glass.y <= win.to + 0.01;
        w.material = broken ? brokenMat : glassMat;
      });
      if (v.glass) { shards.visible = true; shards.position.copy(P(v.glass.side * (half - 0.2), v.glass.y, Math.max(0.2, v.glass.h - (v.t % 1) * 0.5))); }
      else shards.visible = false;
      // ball and shadow
      if (v.ball) {
        ball.visible = shadow.visible = true;
        ball.position.copy(P(v.ball.x, v.ball.y, v.ball.h));
        shadow.position.copy(P(v.ball.x, v.ball.y, 0.01));
        shadowMat.opacity = Math.max(0.08, 0.38 - v.ball.h * 0.04);
        shadow.scale.setScalar(1 + v.ball.h * 0.15);
      } else ball.visible = shadow.visible = false;
      const rain = (scene.userData as { rain?: THREE.Group }).rain;
      if (rain) rain.children.forEach((dr) => { dr.position.y -= 0.25; if (dr.position.y < 0) dr.position.y = 8; });
      // ---- the camera
      const shot = shotCam(v, { half, end, sideH: SH });
      const cut = cam.key === '' || (shot.key !== cam.key && (isCut(shot.key) || isCut(cam.key)));
      const k = cut ? 1 : 1 - Math.exp(-dt * (shot.key === cam.key ? 6 : 4));
      const ease = (a: LanePt, b: LanePt) => { a.x += (b.x - a.x) * k; a.y += (b.y - a.y) * k; a.h += (b.h - a.h) * k; };
      ease(cam.pos, shot.pos); ease(cam.look, shot.look);
      cam.fov += (shot.fovAdd - cam.fov) * k;
      cam.key = shot.key;
      const sx = shot.shake ? Math.sin(v.t * 53) * shot.shake : 0, sy = shot.shake ? Math.cos(v.t * 47) * shot.shake : 0;
      camera.position.set(mirror * (cam.pos.x + sx), cam.pos.h + sy, -cam.pos.y);
      camera.lookAt(camLook.set(mirror * cam.look.x, cam.look.h, -cam.look.y));
      if (Math.abs(camera.fov - (baseFov + cam.fov)) > 0.01) { camera.fov = baseFov + cam.fov; camera.updateProjectionMatrix(); }
      renderer.render(scene, camera);
    },
    resize,
    dispose() {
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
      });
      renderer.dispose();
    },
  };
}
