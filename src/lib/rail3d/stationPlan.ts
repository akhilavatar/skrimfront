/**
 * Skrim Rail live-map round 3 — how each 3D station is laid out. Our own
 * designs, not copies of the real buildings: five larger stations have a look
 * of their own, and every other station uses one shared design with colours
 * picked from its code. Pure data (no three.js), tested.
 */
import { seeded } from './track';

export type StationLook = 'leaf' | 'river' | 'gate' | 'clock' | 'pearl' | 'plain';

export interface StationPlan {
  code: string;
  name: string;
  /** Lines for the name board: other scripts first, then English. */
  boards: string[];
  look: StationLook;
  /** Tracks, metres right (+) or left (-) of the one our train uses. */
  tracks: number[];
  /** Platforms: inner and outer edge, metres right (+) or left (-), and their numbers. */
  platforms: Array<{ from: number; to: number; label: string }>;
  lengthM: number;
  footbridge: boolean;
  wall: string;
  roof: string;
  accent: string;
}

const BIG: Record<string, { look: StationLook; wall: string; roof: string; accent: string }> = {
  SKNLR: { look: 'leaf', wall: '#F3E9D2', roof: '#1F8A5B', accent: '#F7B733' },
  SKBZA: { look: 'river', wall: '#E6EEF7', roof: '#1C6DD0', accent: '#00F0FF' },
  SKWL: { look: 'gate', wall: '#C9A27A', roof: '#7A4B2A', accent: '#FFB454' },
  SKSC: { look: 'clock', wall: '#B5533C', roof: '#2B2F4A', accent: '#FFE08A' },
  SKHYB: { look: 'pearl', wall: '#F4EDE4', roof: '#6D3BD1', accent: '#B026FF' },
};
const PLAIN: Array<[string, string, string]> = [
  ['#F6E3C5', '#B4472E', '#FFD166'],
  ['#DDEBE3', '#25786A', '#7BF1C8'],
  ['#E9E1F5', '#5A3E9E', '#C9A6FF'],
  ['#F9DDE0', '#A33757', '#FF9FB6'],
  ['#DFE9F3', '#2F5D8C', '#8CC7FF'],
];

/** Half the gap between a track's middle and the platform edge. */
export const EDGE = 1.95;
const PLATFORM_W = 7;
/** The two lines every route has: ours, and the one the other way. */
export const SECOND_TRACK = -5;

export function stationPlan(s: { code: string; name: string; altNames?: string[] }): StationPlan {
  const big = BIG[s.code];
  const [wall, roof, accent] = PLAIN[Math.floor(seeded(s.code)() * PLAIN.length)];
  const tracks = [0, SECOND_TRACK];
  const platforms = [
    { from: EDGE, to: EDGE + PLATFORM_W, label: '1' },
    { from: SECOND_TRACK - EDGE - PLATFORM_W, to: SECOND_TRACK - EDGE, label: big ? '2 · 3' : '2' },
  ];
  if (big) {
    // the other side of platform 2, one through track, then another platform
    const third = SECOND_TRACK - EDGE * 2 - PLATFORM_W;
    tracks.push(third, third - 5);
    platforms.push({ from: third - 5 - EDGE - PLATFORM_W, to: third - 5 - EDGE, label: '4 · 5' });
  }
  const others = (s.altNames ?? []).filter((x) => x && x !== s.name).slice(0, 2);
  return {
    code: s.code,
    name: s.name,
    boards: [...others, s.name.toUpperCase()],
    look: big?.look ?? 'plain',
    tracks,
    platforms,
    lengthM: big ? 380 : 270,
    footbridge: true,
    wall: big?.wall ?? wall,
    roof: big?.roof ?? roof,
    accent: big?.accent ?? accent,
  };
}
