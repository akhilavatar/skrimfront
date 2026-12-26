/**
 * 3D round W2 — a World voice room in 3D. Speakers sit round the campfire or
 * table (or stand on the stage); listeners stand further out. Whoever is
 * talking glows, muted speakers get a small red dot, and raised hands show a
 * hand. Sound is untouched (LiveKit as before).
 *
 * Battery: voice rooms can run for hours, so the room is redrawn only when
 * someone starts or stops talking, mutes, raises a hand or joins; between
 * those moments nothing is drawn.
 */
import * as THREE from 'three';
import { createStage } from './stage';
import type { SceneHandle, SceneContext } from '../../components/jyotish/Scene3D';
import { seatSpots, MAX_LISTENERS_3D, type RoomShape } from './voiceRoomMath';

export interface RoomPerson { id: string; initial: string; host?: boolean; speaking?: boolean; muted?: boolean; handRaised?: boolean }
export interface VoiceRoom3DData { shape: RoomShape; color: string; speakers: RoomPerson[]; listeners: RoomPerson[] }

export function create(canvas: HTMLCanvasElement, first: VoiceRoom3DData, ctx: SceneContext): SceneHandle<VoiceRoom3DData> {
  const st = createStage(canvas, { camera: [0, 4.6, 6.2], look: [0, 0.3, 0], bg: '#08061a' });
  const { scene, keep } = st;
  st.onPick((id) => ctx.pick(id));
  const room = new THREE.Group();
  scene.add(room);
  st.turntable(room);

  const seg = st.lowEnd ? 16 : 24;
  const headGeo = keep(new THREE.SphereGeometry(0.28, seg, seg * 0.75));
  const smallGeo = keep(new THREE.SphereGeometry(0.17, seg, seg * 0.75));
  const glowGeo = keep(new THREE.SphereGeometry(0.42, 16, 12));
  const dotGeo = keep(new THREE.SphereGeometry(0.07, 8, 6));
  const glowMat = keep(new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.35, depthWrite: false }));
  const redMat = keep(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  const goldMat = keep(new THREE.MeshStandardMaterial({ color: 0xffc93c, metalness: 0.8, roughness: 0.3 }));
  const crownGeo = keep(new THREE.TorusGeometry(0.2, 0.04, 6, 16));
  // One raised-hand picture, shared by every listener.
  const handProto = st.label('✋', { size: 0.4 });

  // The middle: fire, table or stage.
  const middle = new THREE.Group();
  room.add(middle);
  const floor = new THREE.Mesh(keep(new THREE.CylinderGeometry(3.4, 3.4, 0.1, seg * 2)), keep(new THREE.MeshStandardMaterial({ color: 0x17132c, roughness: 1 })));
  floor.position.y = -0.05;
  room.add(floor);
  let flame: THREE.Mesh | null = null;
  const buildMiddle = (shape: RoomShape, color: string) => {
    middle.clear();
    flame = null;
    if (shape === 'stage') {
      const stage = new THREE.Mesh(keep(new THREE.BoxGeometry(4, 0.3, 1.4)), keep(new THREE.MeshStandardMaterial({ color: 0x2c2448, emissive: new THREE.Color(color), emissiveIntensity: 0.15 })));
      stage.position.set(0, 0.15, -0.9);
      middle.add(stage);
    } else if (shape === 'roundtable') {
      const t = new THREE.Mesh(keep(new THREE.CylinderGeometry(1.1, 1.1, 0.1, seg * 2)), keep(new THREE.MeshStandardMaterial({ color: 0x6b4226 })));
      t.position.y = 0.45;
      middle.add(t);
    } else {
      flame = new THREE.Mesh(keep(new THREE.ConeGeometry(0.3, 0.8, 12)), keep(new THREE.MeshStandardMaterial({ color: 0xffb547, emissive: 0xff7a00, emissiveIntensity: 1.1 })));
      flame.position.y = 0.4;
      middle.add(flame);
      const light = new THREE.PointLight(0xff9a3c, 2, 6);
      light.position.y = 1;
      middle.add(light);
    }
  };

  const people = new THREE.Group();
  room.add(people);
  const owned: Array<{ dispose(): void }> = [];
  const byId = new Map<string, { glow: THREE.Mesh; mute: THREE.Mesh | null; hand: THREE.Sprite | null }>();
  let shapeKey = '';

  const face = (p: RoomPerson, color: string) => {
    const tex = new THREE.CanvasTexture((() => {
      const c = document.createElement('canvas'); c.width = 128; c.height = 128;
      const g = c.getContext('2d')!;
      g.fillStyle = color; g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#ffffff'; g.font = 'bold 64px "Noto Sans","Nirmala UI",sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((p.initial || '?').slice(0, 2), 64, 70);
      return c;
    })());
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 });
    owned.push(tex, m);
    return m;
  };

  const rebuild = (d: VoiceRoom3DData) => {
    people.clear();
    owned.splice(0).forEach((x) => x.dispose());
    byId.clear();
    const speakers = seatSpots(d.speakers.length, 1.8, d.shape, true);
    const listeners = d.listeners.slice(0, MAX_LISTENERS_3D);
    const lSpots = seatSpots(listeners.length, 2.9, d.shape, false);
    const add = (p: RoomPerson, [x, z]: [number, number], speaker: boolean) => {
      const g = new THREE.Group();
      g.position.set(x, speaker ? (d.shape === 'stage' ? 0.6 : 0.45) : 0.25, z);
      const head = new THREE.Mesh(speaker ? headGeo : smallGeo, face(p, speaker ? d.color : '#4b4370'));
      head.rotation.y = -Math.PI / 2;
      g.add(head);
      const glow = new THREE.Mesh(glowGeo, glowMat);
      glow.visible = false;
      if (!speaker) glow.scale.setScalar(0.6);
      g.add(glow);
      if (p.host) {
        const crown = new THREE.Mesh(crownGeo, goldMat);
        crown.rotation.x = Math.PI / 2;
        crown.position.y = 0.32;
        g.add(crown);
      }
      let mute: THREE.Mesh | null = null;
      if (speaker) {
        mute = new THREE.Mesh(dotGeo, redMat);
        mute.position.set(0.22, -0.2, 0.15);
        g.add(mute);
      }
      let hand: THREE.Sprite | null = null;
      if (!speaker) {
        hand = new THREE.Sprite(handProto.material);
        hand.scale.copy(handProto.scale);
        hand.position.y = 0.42;
        g.add(hand);
      }
      people.add(g);
      st.pickable(g, p.id);
      byId.set(p.id, { glow, mute, hand });
    };
    d.speakers.forEach((p, i) => add(p, speakers[i], true));
    listeners.forEach((p, i) => add(p, lSpots[i], false));
  };

  const apply = (d: VoiceRoom3DData) => {
    const key = `${d.shape}|${d.color}|${d.speakers.map((p) => p.id + (p.host ? '*' : '')).join(',')}|${d.listeners.slice(0, MAX_LISTENERS_3D).map((p) => p.id).join(',')}`;
    if (key !== shapeKey) {
      if (!shapeKey || shapeKey.split('|')[0] !== d.shape || shapeKey.split('|')[1] !== d.color) buildMiddle(d.shape, d.color);
      rebuild(d);
      shapeKey = key;
    }
    for (const p of [...d.speakers, ...d.listeners]) {
      const r = byId.get(p.id);
      if (!r) continue;
      r.glow.visible = !!p.speaking && !p.muted;
      if (r.mute) r.mute.visible = !!p.muted;
      if (r.hand) r.hand.visible = !!p.handRaised;
    }
    st.invalidate();
  };
  apply(first);

  // A short flicker of the fire when something changes, then rest.
  let t0: number | null = null;
  let last = 0;
  let calmAt = 2;
  st.onFrame((t) => {
    if (t0 === null) t0 = t;
    last = t - t0;
    if (flame && last < calmAt) { flame.scale.y = 1 + Math.sin(last * 12) * 0.1; return true; }
    return false;
  });

  return {
    update: (d) => { apply(d); calmAt = last + 1.5; },
    reset: () => st.resetView(),
    dispose: () => { owned.forEach((x) => x.dispose()); st.dispose(); },
  };
}
