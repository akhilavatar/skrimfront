/**
 * Kheti Duniya — trips by bus to farms in other parts of India. Each region has
 * a farmer who shows you round their farm and teaches two lessons about how
 * farming works there, its old water system and its harvest festival. The
 * first visit gives you seed of two of the region's crops to try at home.
 * After a visit you can make that region your home: its rain and crops then
 * shape your village. The farmers are made up for the world.
 */
import { REGION_CROPS } from './calendar';
import { mayShow, type LessonGate } from './lessons';

export interface Trip {
  region: number;
  host: { emoji: string; shirt: string; skin: string; head?: string };
  /** two lessons the host teaches */
  lessons: [string, string];
  /** seed given on the first visit */
  gift: [string, string];
}

export const TRIPS: Trip[] = [
  { region: 1, host: { emoji: '👨🏽‍🌾', shirt: '#f8fafc', skin: '#7c4a2d', head: '#f8fafc' }, lessons: ['tanks', 'redSoil'], gift: ['ragi', 'tur'] },
  { region: 2, host: { emoji: '👩🏽‍🌾', shirt: '#16a34a', skin: '#7c4a2d' }, lessons: ['paddyNursery', 'cyclone'], gift: ['rice', 'urad'] },
  { region: 3, host: { emoji: '👨🏽‍🌾', shirt: '#eab308', skin: '#a0673f', head: '#dc2626' }, lessons: ['wheatTiming', 'relayPulses'], gift: ['mustard', 'masoor'] },
  { region: 4, host: { emoji: '👩🏽‍🌾', shirt: '#f8fafc', skin: '#7c4a2d' }, lessons: ['homeGarden', 'heavyRain'], gift: ['cowpea', 'tapioca'] },
  { region: 5, host: { emoji: '👩🏽‍🌾', shirt: '#dc2626', skin: '#a0673f', head: '#f97316' }, lessons: ['khejri', 'tanka'], gift: ['moth', 'guar'] },
  // round 9
  { region: 6, host: { emoji: '👩🏽‍🌾', shirt: '#7c3aed', skin: '#c08457', head: '#be185d' }, lessons: ['terraces', 'baraNaja'], gift: ['rajma', 'jhangora'] },
  { region: 7, host: { emoji: '👩🏽‍🌾', shirt: '#b91c1c', skin: '#c08457' }, lessons: ['zabo', 'bambooDrip'], gift: ['ginger', 'turmeric'] },
  { region: 8, host: { emoji: '👨🏽‍🌾', shirt: '#0f766e', skin: '#7c4a2d', head: '#f8fafc' }, lessons: ['contour', 'rab'], gift: ['vaal', 'ragi'] },
  { region: 9, host: { emoji: '👩🏽‍🌾', shirt: '#15803d', skin: '#7c4a2d' }, lessons: ['forestFarm', 'smallMillets'], gift: ['kodo', 'kutki'] },
  { region: 10, host: { emoji: '👨🏽‍🌾', shirt: '#2563eb', skin: '#a0673f', head: '#f97316' }, lessons: ['stubble', 'waterTable'], gift: ['moong', 'maize'] },
];

export const tripOf = (region: number): Trip | undefined => TRIPS.find((t) => t.region === region);
export const tripOfLesson = (lessonId: string): Trip | undefined => TRIPS.find((t) => t.lessons.includes(lessonId));

/** The next lesson a host has for you. */
export const tripLesson = (t: Trip, met: string[], gate?: LessonGate): string | null => t.lessons.find((id) => !met.includes(id) && mayShow(id, gate)) ?? null;

/** Where the host stands on their farm: by the plot. */
export const HOST_AT = { x: 4, y: 4 };

/** How the farm you visit looks: its crops growing across the beds at different stages. */
export function demoBeds(region: number): { crop: string; growth: number; mulch: boolean; tilled: boolean }[] {
  const crops = REGION_CROPS[region] ?? REGION_CROPS[1];
  return Array.from({ length: 24 }, (_, i) => {
    const row = Math.floor(i / 6);
    return { crop: crops[(row * 2 + Math.floor((i % 6) / 3)) % crops.length], growth: 0.25 + ((i * 37) % 70) / 100, mulch: row % 2 === 1, tilled: true };
  });
}
