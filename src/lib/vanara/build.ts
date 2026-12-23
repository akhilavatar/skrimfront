/**
 * Vanara Veer — a small helper for writing levels left to right. Used by the
 * hand-made levels and by the level maker.
 *
 * `x` is where the next piece starts (the end of the last ground or gap).
 * Things placed after `ground(len)` (thorns, creatures, shells, fruit,
 * branches, rocks, checkpoints) are measured from the START of that piece of
 * ground. Hooks and floating logs are measured from `x`: they hang over
 * what comes next.
 */
import type { Cage, Creature, FriendId, Hazard, Hook, Level, Solid } from './engine';
import type { BossDef, BossMove } from './boss';

/** How the creatures of the jungle look and move (kind → size, speed, health, flying). */
export interface CreatureDef { w: number; h: number; speed: number; hp: number; fly?: { amp: number; period: number }; armored?: boolean; flyY?: number }
export const CREATURE_DEFS: Record<string, CreatureDef> = {
  // Aranya, the jungle
  boar: { w: 1.1, h: 0.8, speed: 1.6, hp: 2 },                                   // thorn boar: charges back and forth
  snake: { w: 1.3, h: 0.42, speed: 1.0, hp: 1 },                                 // vine snake: low, jump over it or one hit
  hornet: { w: 0.75, h: 0.6, speed: 2.0, hp: 1, fly: { amp: 0.5, period: 1.6 }, flyY: 1.3 }, // hornet swarm: flies, hit it in the air
  beetle: { w: 1.0, h: 0.75, speed: 0.8, hp: 3, armored: true },                // stone beetle: hard shell in front
  // Gramya, the villages
  bull: { w: 1.25, h: 0.95, speed: 2.0, hp: 2 },                                 // angry bull: fast charger
  rat: { w: 1.0, h: 0.38, speed: 1.6, hp: 1 },                                   // field rat: low and quick
  crow: { w: 0.75, h: 0.55, speed: 2.4, hp: 1, fly: { amp: 0.7, period: 1.3 }, flyY: 1.4 }, // crows: swoop up and down
  tortoise: { w: 1.1, h: 0.7, speed: 0.6, hp: 3, armored: true },              // tortoise: hard shell in front
  // Rajgarh, the forts
  warhorse: { w: 1.35, h: 1.05, speed: 2.3, hp: 2 },                             // war horse: the fastest charger
  monitor: { w: 1.4, h: 0.45, speed: 1.2, hp: 2 },                               // monitor lizard: low, takes two hits
  bat: { w: 0.7, h: 0.5, speed: 2.6, hp: 1, fly: { amp: 0.9, period: 1.1 }, flyY: 1.3 }, // bats: quick, swoop low
  pangolin: { w: 1.0, h: 0.7, speed: 0.9, hp: 3, armored: true },               // pangolin: scaly shell in front
  // Marubhumi, the desert
  camel: { w: 1.4, h: 1.15, speed: 1.4, hp: 3 },                                 // camel: slow but strong (three hits)
  scorpion: { w: 1.1, h: 0.45, speed: 1.5, hp: 1 },                              // scorpion: low, one hit
  vulture: { w: 0.85, h: 0.6, speed: 1.8, hp: 2, fly: { amp: 1.1, period: 2.0 }, flyY: 1.6 }, // vultures: wide slow circles, two hits
  scarab: { w: 0.95, h: 0.7, speed: 1.0, hp: 3, armored: true },                // scarab beetle: shell in front
  // Himadri, the snow mountains
  yak: { w: 1.45, h: 1.1, speed: 1.6, hp: 3 },                                   // yak: big and shaggy, three hits
  marmot: { w: 0.9, h: 0.45, speed: 1.8, hp: 1 },                                // marmot: pops along low
  eagle: { w: 0.95, h: 0.6, speed: 2.4, hp: 2, fly: { amp: 1.2, period: 1.6 }, flyY: 1.7 }, // golden eagles: high swoops, two hits
  iceBeetle: { w: 1.0, h: 0.75, speed: 0.8, hp: 3, armored: true },             // ice beetle: frozen shell in front
  // Sagarika, the coast
  crab: { w: 1.2, h: 0.7, speed: 1.9, hp: 2 },                                   // big crab: scuttles fast, two hits
  eel: { w: 1.4, h: 0.38, speed: 1.7, hp: 1 },                                   // eel on the wet sand: low and slippery
  gull: { w: 0.8, h: 0.5, speed: 2.6, hp: 1, fly: { amp: 1.0, period: 1.2 }, flyY: 1.4 }, // seagulls: quick dives
  seaTurtle: { w: 1.2, h: 0.7, speed: 0.6, hp: 3, armored: true },              // sea turtle: shell in front
  // Devgarh, the old stone hills
  wildGoat: { w: 1.15, h: 0.95, speed: 2.1, hp: 2 },                             // mountain goat: butts fast, two hits
  gecko: { w: 1.0, h: 0.35, speed: 2.0, hp: 1 },                                 // gecko: low and very quick
  mynah: { w: 0.7, h: 0.5, speed: 2.4, hp: 1, fly: { amp: 0.8, period: 1.0 }, flyY: 1.3 }, // mynahs: chatty, quick dips
  stoneTurtle: { w: 1.15, h: 0.75, speed: 0.5, hp: 4, armored: true },          // stone turtle: hard shell in front, four hits
  // Navabharat, the future city: machines gone wrong; a hit reboots them
  patrolBot: { w: 1.2, h: 1.0, speed: 2.2, hp: 2 },                              // patrol bot: rolls fast, two hits
  rover: { w: 1.2, h: 0.42, speed: 1.9, hp: 1 },                                 // little rover: low and quick
  drone: { w: 0.85, h: 0.45, speed: 2.6, hp: 2, fly: { amp: 1.0, period: 1.4 }, flyY: 1.5 }, // drones: hover and dip, two hits
  shieldBot: { w: 1.1, h: 0.85, speed: 0.8, hp: 4, armored: true },             // shield bot: a shield in front, four hits
  // Akashlok, the sky islands
  cloudRam: { w: 1.25, h: 1.0, speed: 2.2, hp: 3 },                              // cloud ram: woolly charger, three hits
  mistEel: { w: 1.4, h: 0.4, speed: 2.0, hp: 1 },                                // mist eel: slides low through the clouds
  stormBird: { w: 0.9, h: 0.55, speed: 2.8, hp: 2, fly: { amp: 1.2, period: 1.2 }, flyY: 1.6 }, // storm birds: fast swoops, two hits
  skyTurtle: { w: 1.2, h: 0.75, speed: 0.7, hp: 4, armored: true },             // sky turtle: cloud shell in front, four hits
  // Mahayudh, the last land: shadow copies of the jungle creatures, quicker and tougher
  shadowBoar: { w: 1.15, h: 0.85, speed: 2.4, hp: 3 },
  shadowSnake: { w: 1.4, h: 0.42, speed: 2.1, hp: 2 },
  shadowHornet: { w: 0.8, h: 0.6, speed: 2.8, hp: 2, fly: { amp: 1.1, period: 1.1 }, flyY: 1.5 },
  shadowBeetle: { w: 1.05, h: 0.8, speed: 1.0, hp: 4, armored: true },
};

export class LevelBuilder {
  x = 0;
  /** where the last piece of ground started */
  seg = 0;
  top = 0;
  solids: Solid[] = [];
  hooks: Hook[] = [];
  hazards: Hazard[] = [];
  creatures: Creature[] = [];
  kaudi: { x: number; y: number }[] = [];
  jamun: { x: number; y: number }[] = [];
  checkpoints: { x: number; y: number }[] = [];
  cages: Cage[] = [];
  boss?: BossDef;
  constructor(public groundSkin = 'jungle', startLen = 6) {
    this.ground(startLen);
  }
  /** Solid ground of length `len` whose top is at `top` (default: same height as before); `skin` for special ground like quicksand or ice. */
  ground(len: number, top = this.top, skin = this.groundSkin): this {
    this.top = top;
    this.seg = this.x;
    this.solids.push({ x: this.x, y: -3, w: len, h: 3 + top, skin });
    this.x += len;
    return this;
  }
  /** A gap (a fall) of length `len`. */
  gap(len: number): this { this.x += len; return this; }
  /** A tree branch you can jump up through and stand on, `dx` from the cursor. Doesn't move the cursor. */
  branch(dx: number, y: number, w: number): this {
    this.solids.push({ x: this.seg + dx, y: y - 0.3, w, h: 0.3, skin: 'branch', oneWay: true });
    return this;
  }
  /** A rock block (or haystack, crate…) standing on the ground. */
  rock(dx: number, w: number, h: number, skin = 'rock'): this {
    this.solids.push({ x: this.seg + dx, y: this.top, w, h, skin });
    return this;
  }
  /** A moving platform (a floating log), measured from `x` like a hook: it floats over what comes next. */
  log(dx: number, y: number, w: number, ax: number, ay: number, period: number, phase = 0, skin = 'log'): this {
    this.solids.push({ x: this.x + dx, y: y - 0.35, w, h: 0.35, skin, oneWay: true, move: { ax, ay, period, phase } });
    return this;
  }
  /** Something the tail can grab, `dx` from the cursor, at height y. */
  hook(dx: number, y: number, skin: Hook['skin'] = 'rope'): this { this.hooks.push({ x: this.x + dx, y, skin }); return this; }
  /** Thorns on the ground. */
  thorns(dx: number, w: number, h = 0.5): this { this.hazards.push({ x: this.seg + dx, y: this.top, w, h, skin: 'thorns' }); return this; }
  /** A creature walking between dx0 and dx1 (from the cursor). */
  creature(kind: string, dx0: number, dx1: number, y = this.top): this {
    const d = CREATURE_DEFS[kind];
    const x0 = this.seg + dx0, x1 = this.seg + dx1;
    this.creatures.push({ kind, x: x1 - d.w, y: y + (d.flyY ?? 0), w: d.w, h: d.h, x0, x1, speed: d.speed, hp: d.hp, fly: d.fly, armored: d.armored });
    return this;
  }
  /** A row of n kaudi shells from dx, `gap` apart, at height y above the ground. */
  shells(dx: number, n: number, y = 0.6, gap = 0.8): this {
    for (let i = 0; i < n; i++) this.kaudi.push({ x: this.seg + dx + i * gap, y: this.top + y });
    return this;
  }
  /** Shells along a jump's curve, from dx over `span`, peaking at `peak` above the ground. */
  arc(dx: number, span: number, peak: number, n = 5): this {
    for (let i = 0; i < n; i++) {
      const f = n === 1 ? 0.5 : i / (n - 1);
      this.kaudi.push({ x: this.seg + dx + f * span, y: this.top + 0.6 + peak * 4 * f * (1 - f) });
    }
    return this;
  }
  shellAt(x: number, y: number): this { this.kaudi.push({ x, y }); return this; }
  /** A jamun fruit (heals one heart). */
  fruit(dx: number, y = 0.7): this { this.jamun.push({ x: this.seg + dx, y: this.top + y }); return this; }
  /** A bamboo cage with an animal friend, on the ground. */
  cage(dx: number, friend: FriendId): this { this.cages.push({ x: this.seg + dx, y: this.top, friend }); return this; }
  /** A cracked stone wall: only Haathi the elephant can smash it. */
  crackWall(dx: number, w: number, h: number): this { this.solids.push({ x: this.seg + dx, y: this.top, w, h, skin: 'crackwall', breakable: true }); return this; }
  /** A boss arena: a flag, flat ground, the boss, and a stone that closes the way on until the boss is calmed. */
  arena(kind: string, name: string, tier: BossDef['tier']): this {
    const size = { mini: { w: 1.8, h: 1.3, hp: 4, speed: 1.4, len: 16 }, guardian: { w: 2.0, h: 1.5, hp: 7, speed: 1.6, len: 18 }, kingdom: { w: 2.4, h: 2.0, hp: 12, speed: 1.8, len: 20 }, final: { w: 3.0, h: 2.6, hp: 20, speed: 2.0, len: 24 } }[tier];
    const moves: BossMove[] = tier === 'mini' ? ['stomp'] : tier === 'guardian' ? ['stomp', 'charge'] : ['stomp', 'charge', 'spit', 'stomp'];
    this.ground(4).checkpoint(1.5);
    this.ground(size.len);
    const x0 = this.seg, lockX = this.seg + size.len - 1.2;
    const lock = this.solids.length;
    this.solids.push({ x: lockX, y: this.top, w: 1.2, h: 7, skin: 'lockstone' });
    this.boss = { kind, name, tier, x: lockX - size.w - 1, y: this.top, w: size.w, h: size.h, hp: size.hp, x0, x1: lockX, moves, speed: size.speed, lock };
    return this;
  }
  checkpoint(dx: number): this { this.checkpoints.push({ x: this.seg + dx, y: this.top }); return this; }
  /** Ends the level: a last stretch of ground with the torana bell gate on it. */
  done(meta: { id: number; kingdom: number; name: string; breather?: boolean }): Level {
    const gateX = this.x + 3;
    this.ground(8);
    return {
      ...meta,
      start: { x: 1, y: this.solids[0].y + this.solids[0].h },
      finish: { x: gateX, y: this.solids[this.solids.length - 1].y + this.solids[this.solids.length - 1].h },
      solids: this.solids, hooks: this.hooks, hazards: this.hazards, creatures: this.creatures,
      kaudi: this.kaudi, jamun: this.jamun, checkpoints: this.checkpoints,
      ...(this.cages.length ? { cages: this.cages } : {}),
      ...(this.boss ? { boss: this.boss } : {}),
    };
  }
}
