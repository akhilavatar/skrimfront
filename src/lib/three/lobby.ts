/**
 * 3D round W1 — a World's 3D lobby: a small floating plaza in the World's
 * colours with four places to tap: the voice room (a campfire, a round table
 * or a stage, matching the room's format; glowing with little figures when
 * it is live), the posts board, the members circle and the About stone.
 * Tapping a place reports its id ("voice", "posts", "members", "about").
 * No photos are drawn (so no other people's pictures and no image loading).
 */
import * as THREE from 'three';
import { createStage } from './stage';
import type { SceneHandle, SceneContext } from '../../components/jyotish/Scene3D';

export type LobbyPlace = 'voice' | 'posts' | 'members' | 'about';
export type LobbyTheme = 'plaza' | 'garden' | 'night';
export interface LobbyData {
  name: string;
  colors: [string, string];
  roomFormat: 'campfire' | 'roundtable' | 'stage';
  live: boolean;
  /** People in the voice room now (only a count is drawn). */
  inRoom: number;
  members: number;
  canVoice: boolean;
  /** 3D round W3: the owner's lobby look. */
  theme?: LobbyTheme;
  words: { voice: string; posts: string; members: string; about: string };
}

/** Where each place stands on the plaza (x, z). */
export const LOBBY_SPOTS: Record<LobbyPlace, [number, number]> = {
  voice: [0, -0.4],
  posts: [-1.9, 0.6],
  members: [1.9, 0.6],
  about: [0, 1.7],
};

/** How many little figures to draw for people in the room (at most 8). */
export function figureCount(n: number): number {
  return Math.max(0, Math.min(8, Math.floor(Number.isFinite(n) ? n : 0)));
}

export function create(canvas: HTMLCanvasElement, first: LobbyData, ctx: SceneContext): SceneHandle<LobbyData> {
  const night = first.theme === 'night';
  const st = createStage(canvas, { camera: [0, 4.2, 6.6], look: [0, 0.2, 0.3], bg: night ? '#03020c' : '#0b0a1c' });
  const { scene, keep } = st;
  st.onPick((id) => ctx.pick(id));

  const world = new THREE.Group();
  scene.add(world);
  st.turntable(world);
  const owned: Array<{ dispose(): void }> = [];
  const mat = (color: THREE.ColorRepresentation, o: { emissive?: THREE.ColorRepresentation; ei?: number; rough?: number; metal?: number } = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.7, metalness: o.metal ?? 0.05, emissive: o.emissive ?? 0x000000, emissiveIntensity: o.ei ?? 0 });
    owned.push(m);
    return m;
  };
  const geo = <T extends THREE.BufferGeometry>(g: T) => { owned.push(g); return g; };
  let content = new THREE.Group();
  world.add(content);
  let fire: THREE.Mesh | null = null;
  let fireLight: THREE.PointLight | null = null;

  const build = (d: LobbyData) => {
    world.remove(content);
    owned.splice(0).forEach((x) => x.dispose());
    content = new THREE.Group();
    world.add(content);
    fire = null; fireLight = null;
    const [c1, c2] = d.colors;
    const seg = st.lowEnd ? 24 : 48;
    const theme = d.theme ?? 'plaza';

    // The floating plaza: a top in the World's colour, rock underneath.
    const top = new THREE.Mesh(geo(new THREE.CylinderGeometry(3.3, 3.3, 0.25, seg)), mat(theme === 'garden' ? '#2f7d4f' : c1, { rough: 0.9 }));
    content.add(top);
    const rock = new THREE.Mesh(geo(new THREE.ConeGeometry(3.25, 1.8, seg)), mat('#2a2238', { rough: 1 }));
    rock.rotation.x = Math.PI;
    rock.position.y = -1.02;
    content.add(rock);
    const rim = new THREE.Mesh(geo(new THREE.TorusGeometry(3.3, 0.05, 8, seg * 2)), mat(c2, { emissive: c2, ei: 0.7 }));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.13;
    content.add(rim);
    if (theme === 'garden') {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + 0.3;
        const bush = new THREE.Mesh(geo(new THREE.IcosahedronGeometry(0.22, 0)), mat(i % 3 === 0 ? '#ff9f1a' : '#3fa86a'));
        bush.position.set(Math.cos(a) * 2.9, 0.25, Math.sin(a) * 2.9);
        content.add(bush);
      }
    }

    const place = (id: LobbyPlace, obj: THREE.Object3D, text: string, labelY: number) => {
      const [x, z] = LOBBY_SPOTS[id];
      const g = new THREE.Group();
      g.position.set(x, 0.12, z);
      g.add(obj);
      const l = st.label(text, { size: 0.38, color: '#ffffff', bg: 'rgba(0,0,0,0.45)' });
      owned.push(l.material, (l.material as THREE.SpriteMaterial).map!);
      l.position.set(0, labelY, 0);
      g.add(l);
      content.add(g);
      st.pickable(g, id);
      return g;
    };

    // Voice room, shaped by its format.
    const room = new THREE.Group();
    const glow = d.live ? 0.9 : 0;
    if (d.roomFormat === 'stage') {
      room.add(new THREE.Mesh(geo(new THREE.BoxGeometry(1.6, 0.25, 1)), mat('#3a2f55', { emissive: c2, ei: glow * 0.4 })));
      const mic = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 8)), mat('#bbbbbb', { metal: 0.8 }));
      mic.position.set(0, 0.42, 0);
      room.add(mic);
      const head = new THREE.Mesh(geo(new THREE.SphereGeometry(0.08, 12, 8)), mat('#222222', { emissive: c2, ei: glow }));
      head.position.set(0, 0.75, 0);
      room.add(head);
    } else if (d.roomFormat === 'roundtable') {
      const table = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.6, 0.6, 0.08, seg)), mat('#7a4a2a', { emissive: c2, ei: glow * 0.3 }));
      table.position.y = 0.42;
      room.add(table);
      const leg = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.06, 0.08, 0.42, 10)), mat('#4a2c18'));
      leg.position.y = 0.21;
      room.add(leg);
    } else {
      for (let i = 0; i < 3; i++) {
        const log = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 8)), mat('#6b3e1f'));
        log.rotation.z = Math.PI / 2;
        log.rotation.y = (i / 3) * Math.PI;
        log.position.y = 0.08;
        room.add(log);
      }
      fire = new THREE.Mesh(geo(new THREE.ConeGeometry(0.22, 0.6, 12)), mat('#ffb547', { emissive: '#ff7a00', ei: d.live ? 1.2 : 0.25 }));
      fire.position.y = 0.4;
      room.add(fire);
    }
    if (d.live) {
      fireLight = new THREE.PointLight(d.roomFormat === 'campfire' ? 0xff9a3c : new THREE.Color(c2).getHex(), 2.4, 5);
      fireLight.position.set(0, 0.9, 0);
      room.add(fireLight);
    }
    const n = figureCount(d.inRoom);
    for (let i = 0; i < n; i++) {
      const a = (i / Math.max(1, n)) * Math.PI * 2;
      const fig = new THREE.Group();
      const body = new THREE.Mesh(geo(new THREE.CapsuleGeometry(0.09, 0.22, 4, 8)), mat(i % 2 ? c1 : c2, { emissive: c2, ei: 0.3 }));
      body.position.y = 0.24;
      fig.add(body);
      fig.position.set(Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95);
      room.add(fig);
    }
    place('voice', room, d.live ? `${d.words.voice} · ${d.inRoom}` : d.words.voice, 1.25);

    // Posts board.
    const board = new THREE.Group();
    const panel = new THREE.Mesh(geo(new THREE.BoxGeometry(0.9, 0.65, 0.06)), mat('#efe7d6'));
    panel.position.y = 0.75;
    board.add(panel);
    for (let i = 0; i < 3; i++) {
      const line = new THREE.Mesh(geo(new THREE.BoxGeometry(0.6, 0.05, 0.02)), mat(i === 0 ? c1 : '#8f8a99'));
      line.position.set(0, 0.92 - i * 0.16, 0.04);
      board.add(line);
    }
    for (const x of [-0.4, 0.4]) {
      const post = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 8)), mat('#5b3a22'));
      post.position.set(x, 0.4, 0);
      board.add(post);
    }
    board.rotation.y = 0.5;
    place('posts', board, d.words.posts, 1.4);

    // Members circle.
    const circle = new THREE.Group();
    const stones = Math.max(3, Math.min(10, Math.round(Math.log2(Math.max(1, d.members)) + 3)));
    for (let i = 0; i < stones; i++) {
      const a = (i / stones) * Math.PI * 2;
      const s = new THREE.Mesh(geo(new THREE.DodecahedronGeometry(0.12, 0)), mat(i % 2 ? c2 : '#cfc8dc', { emissive: c2, ei: 0.15 }));
      s.position.set(Math.cos(a) * 0.45, 0.1, Math.sin(a) * 0.45);
      circle.add(s);
    }
    place('members', circle, `${d.words.members} · ${d.members.toLocaleString()}`, 0.75);

    // About stone.
    const stone = new THREE.Mesh(geo(new THREE.DodecahedronGeometry(0.32, 0)), mat('#9b93ad', { rough: 1 }));
    stone.scale.set(0.8, 1.4, 0.8);
    stone.position.y = 0.42;
    place('about', stone, d.words.about, 1.15);

    const name = st.label(d.name, { size: 0.55, color: '#ffffff' });
    owned.push(name.material, (name.material as THREE.SpriteMaterial).map!);
    name.position.set(0, 2.5, -1.2);
    content.add(name);
    st.invalidate();
  };
  build(first);

  // Turn once when opened; afterwards only a live fire flickers (for a few seconds per change).
  let t0: number | null = null;
  let liveUntil = 4;
  let lastTime = 0;
  st.onFrame((t) => {
    if (t0 === null) t0 = t;
    const time = t - t0;
    lastTime = time;
    let busy = false;
    if (time < 5) { world.rotation.y += 0.003 * (1 - time / 5) * 4; busy = true; }
    if (fire && fireLight && time < liveUntil) {
      fire.scale.y = 1 + Math.sin(time * 14) * 0.08;
      fireLight.intensity = 2.2 + Math.sin(time * 11) * 0.4;
      busy = true;
    }
    return busy;
  });

  return {
    update: (d) => { build(d); liveUntil = lastTime + 4; },
    reset: () => st.resetView(),
    dispose: () => { owned.forEach((x) => x.dispose()); st.dispose(); },
  };
}
