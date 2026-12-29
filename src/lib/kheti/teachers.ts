/**
 * Kheti Duniya — the people of the village who teach you. Each stands near a
 * place and teaches their lessons one at a time, in order, as you come back to
 * talk. A lesson the expert has not checked yet is skipped on the live site.
 * The people are made up for the world.
 */
import type { SpotId } from './map';
import { mayShow, type LessonGate } from './lessons';

export type TeacherId = 'dadi' | 'officer' | 'seedKeeper' | 'vet' | 'beekeeper' | 'trader';

export interface Teacher {
  id: TeacherId;
  emoji: string;
  /** the place they stand by */
  spot: SpotId;
  at: { x: number; y: number };
  shirt: string; skin: string; head?: string;
  lessons: string[];
}

export const TEACHERS: Teacher[] = [
  { id: 'dadi', emoji: '👵🏽', spot: 'home', at: { x: 4, y: 3 }, shirt: '#be185d', skin: '#8d5a3b', head: '#f8fafc', lessons: ['seasons', 'watering', 'handTools', 'weeding', 'millets', 'rotation', 'mixedCrop'] },
  { id: 'officer', emoji: '👩🏽‍🔬', spot: 'pathshala', at: { x: 14, y: 3 }, shirt: '#0369a1', skin: '#a0673f', lessons: ['soilHealth', 'mulch', 'compost', 'zeroTill', 'monsoon', 'dryspell', 'bund', 'farmPond', 'drip', 'jeevamrut'] },
  { id: 'seedKeeper', emoji: '🧺', spot: 'seedKeeper', at: { x: 15, y: 7 }, shirt: '#a16207', skin: '#7c4a2d', head: '#facc15', lessons: ['seeds', 'beejamrut', 'pulses', 'trapCrop'] },
  { id: 'vet', emoji: '👨🏽‍⚕️', spot: 'cowshed', at: { x: 6, y: 12 }, shirt: '#f8fafc', skin: '#a0673f', lessons: ['cow', 'bullock', 'goatHen'] },
  { id: 'beekeeper', emoji: '🐝', spot: 'bees', at: { x: 8, y: 13 }, shirt: '#ca8a04', skin: '#8d5a3b', head: '#f8fafc', lessons: ['bees', 'friends', 'perch', 'neem'] },
  { id: 'trader', emoji: '⚖️', spot: 'mandi', at: { x: 15, y: 11 }, shirt: '#7c3aed', skin: '#a0673f', lessons: ['mandi', 'msp', 'drying', 'storage'] },
];

export const teacherOf = (id: TeacherId): Teacher => TEACHERS.find((t) => t.id === id)!;

/** The teacher standing next to you (within one tile, diagonals too), if any. */
export function teacherNear(x: number, y: number): Teacher | null {
  return TEACHERS.find((t) => Math.max(Math.abs(t.at.x - x), Math.abs(t.at.y - y)) <= 1) ?? null;
}

/** The next lesson this teacher has for you: the first one you haven't met that may show. */
export function nextLesson(t: Teacher, met: string[], gate?: LessonGate): string | null {
  return t.lessons.find((id) => !met.includes(id) && mayShow(id, gate)) ?? null;
}

/** Which teacher teaches a lesson. */
export const teacherOfLesson = (lessonId: string): Teacher | undefined => TEACHERS.find((t) => t.lessons.includes(lessonId));
