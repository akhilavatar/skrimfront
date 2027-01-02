/** Sanatana Dharma round 4: one verse of the Bhagavad Gita. */
export type GitaSpeaker = 'D' | 'S' | 'A' | 'K';

export interface GitaVerse {
  /** Verse number within its chapter (chapter 13 counts Arjuna's opening question as verse 1). */
  n: number;
  /** Who speaks: Dhritarashtra, Sanjaya, Arjuna or Krishna. */
  sp: GitaSpeaker;
  /** True when the Sanskrit opens with "... said" (uvacha). */
  h: boolean;
  /** Sanskrit half-lines in Devanagari, without dandas. */
  sa: string[];
  /** Plain-English meaning, in our own words. */
  en: string;
}

export interface GitaChapter {
  n: number;
  name: string;
  sanskrit: string;
  verses: number;
  summary: string;
}

export const SPEAKER_NAME: Record<GitaSpeaker, string> = {
  D: 'Dhritarashtra',
  S: 'Sanjaya',
  A: 'Arjuna',
  K: 'Krishna',
};
