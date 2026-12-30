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

const lambert = (c: string) => new THREE.MeshLambertMaterial({ color: c });
const P = (x: number, y: number, h = 0) => new THREE.Vector3(x, h, -y);

interface Kid { g: THREE.Group; armL: THREE.Object3D; armR: THREE.Object3D }
function makeKid(shirt: string, skin = '#c68642'): Kid {
  const g = new THREE.Group();
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.62, 8), lambert('#1f2937'));
  legs.position.y = 0.31; g.add(legs);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.5, 10), lambert(shirt));
  body.position.y = 0.86; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), lambert(skin));
  head.position.y = 1.24; g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), lambert('#111827'));
  hair.position.y = 1.26; g.add(hair);
  const arm = () => {
    const pivot = new THREE.Group(); pivot.position.y = 1.05;
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.45, 6), lambert(skin));
    a.position.y = -0.22; pivot.add(a); return pivot;
  };
  const armL = arm(); armL.position.x = -0.21; g.add(armL);
  const armR = arm(); armR.position.x = 0.21; g.add(armR);
  return { g, armL, armR };
}

export function create3D(canvas: HTMLCanvasElement, over: OverDef, opts: RenderOptions): Renderer {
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

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 120);
  camera.position.set(0.8, 2.5, 4.3);
  camera.lookAt(0, 0.9, -12);
  // a left-hander: the whole lane is drawn the other way round (three.js copes with the mirror)
  if (opts.lefty) { scene.scale.x = -1; camera.position.x = -0.8; camera.lookAt(0, 0.9, -12); }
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
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.7, 6), lambert('#fbbf24'));
    s.position.set(x, 0.35, 0); stumps.add(s); sticks.push(s);
  }
  stumps.position.copy(P(0, -0.7)); scene.add(stumps);

  // the batter (side on) with a bat
  const batter = makeKid('#f8fafc', '#a16207');
  batter.g.position.copy(P(-0.45, 0)); batter.g.rotation.y = -Math.PI / 2; scene.add(batter.g);
  const batPivot = new THREE.Group(); batPivot.position.copy(P(-0.3, 0.05, 0.95)); scene.add(batPivot);
  const kit = opts.kit ?? { bat: '#c8a165' };
  const bat = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.85, 0.05), lambert(kit.bat));
  bat.position.y = -0.45; batPivot.add(bat);
  if (kit.tape) for (const y of [-0.25, -0.5, -0.75]) { const tp = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.05, 0.055), lambert(kit.tape)); tp.position.y = y; batPivot.add(tp); }
  if (kit.cap) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), lambert(kit.cap));
    cap.position.y = 1.28; batter.g.add(cap);
    const peak = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.14), lambert(kit.cap)); peak.position.set(0, 1.29, 0.14); batter.g.add(peak);
  }
  // your team-mate waits by the wall and cheers the big hits
  const buddy = makeKid(kit.buddy ?? '#0891b2');
  buddy.g.position.copy(P(half - 0.7, -1.6)); buddy.g.rotation.y = Math.PI * 0.8; scene.add(buddy.g);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 6), lambert('#111827'));
  grip.position.y = 0.05; batPivot.add(grip);

  // the bowler, and the kids fielding
  const bowler = makeKid(KID_COLOURS[over.id % KID_COLOURS.length]);
  // a fast bowler runs in from far back; a spinner takes a few steps
  const style = anyBowler(over.bowler).style;
  const runLen = style === 'fast' ? 7 : style === 'spin' || style === 'slow' ? 3 : 5;
  scene.add(bowler.g);
  const fielders = over.fielders.map((f, i) => {
    const k = makeKid(KID_COLOURS[(over.id + i + 1) % KID_COLOURS.length]);
    k.g.position.copy(P(f.x, f.y)); scene.add(k.g); return k;
  });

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
    camera.fov = w / h < 0.7 ? 62 : 50;
    camera.updateProjectionMatrix();
  };
  resize();

  return {
    render(v: View) {
      // bowler: runs in from 6 m behind the far crease, lets go at 1, follows through
      const run = Math.min(1, v.bowler);
      const by = LANE.pitch + runLen * (1 - run) - (v.bowler > 1 ? Math.min(1, v.bowler - 1) * 1.2 : 0);
      bowler.g.position.copy(P(0.35, by)); bowler.g.rotation.y = Math.PI;
      const bob = v.bowler < 1 ? Math.abs(Math.sin(v.bowler * 18)) * 0.08 : 0;
      bowler.g.position.y = bob;
      bowler.armR.rotation.x = v.bowler < 0.8 ? Math.sin(v.bowler * 18) * 0.6 : v.bowler < 1.15 ? -Math.PI * ((v.bowler - 0.8) / 0.35) * 1.4 : -0.3;
      bowler.armL.rotation.x = v.bowler < 1 ? -Math.sin(v.bowler * 18) * 0.6 : 0.2;
      // fielders sway; a catcher puts their arms up
      fielders.forEach((k, i) => {
        const up = v.catcher === i;
        k.g.rotation.y = Math.PI + Math.sin(v.t * 1.3 + i) * 0.15;
        k.armL.rotation.z = up ? -2.6 : -0.15; k.armR.rotation.z = up ? 2.6 : 0.15;
        k.g.position.y = up ? 0.15 : 0;
      });
      // bat: held back, swings through; a lofted shot swings up
      // 0 = hanging down; minus lifts it behind the batter, plus swings it towards the bowler
      const back = v.loading ? -2.4 : -1.5;
      const idle = v.swing > 0 ? 0 : Math.sin(v.t * 2.5) * 0.06;
      batPivot.rotation.set(back + v.swing * (v.loading ? 4.4 : 3.0) + idle, 0, 0.35 - v.swing * 0.5);
      batter.armR.rotation.x = -0.6 - v.swing * 0.8; batter.armL.rotation.x = -0.6 - v.swing * 0.8;
      buddy.armL.rotation.z = v.cheer ? -2.6 + Math.sin(v.t * 12) * 0.3 : -0.15;
      buddy.armR.rotation.z = v.cheer ? 2.6 - Math.sin(v.t * 12) * 0.3 : 0.15;
      buddy.g.position.y = v.cheer ? Math.abs(Math.sin(v.t * 8)) * 0.2 : 0;
      // stumps
      sticks.forEach((s, i) => { s.rotation.x = v.stumpsDown ? -0.9 - i * 0.2 : 0; s.rotation.z = v.stumpsDown ? (i - 1) * 0.5 : 0; });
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
