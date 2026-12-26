/**
 * 3D round O1 — the 3D Orbit view: you as a glowing core in the middle, an
 * inner ring for "same area" and an outer ring for "nearby", and each person
 * as a glowing ball in their mood colour with their first letter.
 *
 * No photos are drawn into 3D (other people's pictures stay in the cards
 * below), and nothing here knows anyone's location: see orbitMath.ts.
 * Taps report the person's opaque publicId.
 */
import * as THREE from 'three';
import { createStage } from './stage';
import type { SceneHandle, SceneContext } from '../../components/jyotish/Scene3D';
import { layoutOrbit, RING_RADIUS, type OrbitPerson } from './orbitMath';

/** 3D round O2: 'received' = they waved or sent you an icebreaker; 'sent' = yours is waiting. */
export type OrbitBallStatus = 'none' | 'received' | 'sent';
export interface OrbitBall extends OrbitPerson { letter: string; color: string; status?: OrbitBallStatus }
export interface OrbitData { me: string; people: OrbitBall[]; seed: number }

export function create(canvas: HTMLCanvasElement, first: OrbitData, ctx: SceneContext): SceneHandle<OrbitData> {
  const st = createStage(canvas, { camera: [0, 3.6, 6.4], look: [0, 0, 0], bg: '#07061a' });
  const { scene, keep } = st;
  st.onPick((id) => ctx.pick(id));

  const world = new THREE.Group();
  world.rotation.x = 0.12;
  scene.add(world);
  st.turntable(world, { tilt: true });

  // You, in the middle.
  const coreMat = keep(new THREE.MeshStandardMaterial({ color: first.me, emissive: first.me, emissiveIntensity: 0.9, roughness: 0.4 }));
  const core = new THREE.Mesh(keep(new THREE.SphereGeometry(0.42, st.lowEnd ? 20 : 32, st.lowEnd ? 14 : 24)), coreMat);
  world.add(core);
  const halo = new THREE.Mesh(keep(new THREE.SphereGeometry(0.7, 20, 14)), keep(new THREE.MeshBasicMaterial({ color: first.me, transparent: true, opacity: 0.12, depthWrite: false })));
  world.add(halo);
  const you = st.label('You', { size: 0.42, color: '#ffffff' });
  you.position.set(0, -0.78, 0);
  world.add(you);

  // The two soft rings.
  const ringMat = keep(new THREE.MeshBasicMaterial({ color: 0x8b5cf6, transparent: true, opacity: 0.35, depthWrite: false }));
  RING_RADIUS.forEach((r) => {
    const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(r, 0.015, 8, st.lowEnd ? 64 : 128)), ringMat);
    ring.rotation.x = Math.PI / 2;
    world.add(ring);
  });

  const ballGeo = keep(new THREE.SphereGeometry(1, st.lowEnd ? 16 : 24, st.lowEnd ? 12 : 18));
  let balls = new THREE.Group();
  world.add(balls);
  const owned: Array<{ dispose(): void }> = [];
  // 3D round O2: halos for people who reached out (pulse for a few seconds when new, then glow steadily).
  const haloGeo = keep(new THREE.TorusGeometry(1.45, 0.08, 8, 40));
  const sentMat = keep(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }));
  let halos: THREE.Mesh[] = [];
  let pulseUntil = -1;
  let clock = 0;
  let seenReceived = new Set<string>();

  const build = (d: OrbitData) => {
    world.remove(balls);
    owned.splice(0).forEach((x) => x.dispose());
    balls = new THREE.Group();
    world.add(balls);
    halos = [];
    const nowReceived = new Set(d.people.filter((p) => p.status === 'received').map((p) => p.id));
    if ([...nowReceived].some((id) => !seenReceived.has(id))) pulseUntil = clock + 3;
    seenReceived = nowReceived;
    const spots = layoutOrbit(d.people, d.seed);
    const byId = new Map(d.people.map((p) => [p.id, p]));
    for (const s of spots) {
      const p = byId.get(s.id);
      if (!p) continue;
      const tex = new THREE.CanvasTexture((() => {
        const c = document.createElement('canvas');
        c.width = 128; c.height = 128;
        const g = c.getContext('2d')!;
        g.fillStyle = p.color; g.fillRect(0, 0, 128, 128);
        g.fillStyle = 'rgba(255,255,255,0.92)';
        g.font = 'bold 64px "Noto Sans","Nirmala UI",sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(p.letter, 64, 70);
        return c;
      })());
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: new THREE.Color(p.color), emissiveIntensity: 0.35, roughness: 0.5 });
      owned.push(tex, mat);
      const ball = new THREE.Mesh(ballGeo, mat);
      ball.scale.setScalar(s.size);
      ball.position.set(Math.cos(s.angle) * s.radius, s.y, Math.sin(s.angle) * s.radius);
      ball.userData.baseY = s.y;
      // The texture's middle sits on the sphere's +x side; turn it to face the camera (+z).
      ball.rotation.y = -Math.PI / 2;
      balls.add(ball);
      st.pickable(ball, p.id);
      if (p.status === 'received' || p.status === 'sent') {
        const mat = p.status === 'received'
          ? new THREE.MeshBasicMaterial({ color: new THREE.Color(p.color).lerp(new THREE.Color('#ffffff'), 0.4), transparent: true, opacity: 0.85, depthWrite: false })
          : sentMat;
        if (p.status === 'received') owned.push(mat);
        const halo = new THREE.Mesh(haloGeo, mat);
        halo.scale.setScalar(s.size);
        halo.position.copy(ball.position);
        halo.rotation.x = Math.PI / 2;
        halo.userData.received = p.status === 'received';
        balls.add(halo);
        halos.push(halo);
      }
    }
    st.invalidate();
  };
  build(first);

  // One slow turn when the view opens, then it rests (drag to turn).
  let t0: number | null = null;
  st.onFrame((t) => {
    if (t0 === null) t0 = t;
    const time = t - t0;
    clock = time;
    let busy = false;
    if (time < 6) { world.rotation.y += 0.004 * (1 - time / 6) * 4; busy = true; }
    const pulsing = time < pulseUntil;
    for (const h of halos) {
      if (!h.userData.received) continue;
      const k = pulsing ? 1 + 0.25 * Math.sin(time * 8) : 1.1;
      h.scale.setScalar((h.userData.base ?? (h.userData.base = h.scale.x)) * k);
    }
    if (pulsing) busy = true;
    return busy;
  });

  return {
    update: build,
    reset: () => st.resetView(),
    dispose: () => { owned.forEach((x) => x.dispose()); st.dispose(); },
  };
}
