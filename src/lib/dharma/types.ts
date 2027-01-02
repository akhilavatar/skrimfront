/**
 * Sanatana Dharma world (Jan 2027): the shapes of the Yuga Yatra content.
 * All text is written for the app in our own words, with the old text it
 * follows named on each chapter.
 */
export type YugaId = 'satya' | 'treta' | 'dvapara' | 'kali';

/** What a chapter's drawing shows (see components/dharma/StoryScene.tsx). */
export type SceneKind =
  | 'ocean' | 'fish' | 'churning' | 'boar' | 'pillar' | 'star' | 'sage' | 'lotus'
  | 'dwarf' | 'axe' | 'ganga' | 'forest' | 'bow' | 'deer' | 'bridge' | 'lanka' | 'crown' | 'monkey'
  | 'flute' | 'mountain' | 'dice' | 'chariot' | 'battle' | 'farewell' | 'palace'
  | 'kaliage' | 'horse' | 'saint' | 'temple' | 'veena';

export interface QuizQuestion {
  q: string;
  options: [string, string, string, string];
  /** Index of the right option. */
  answer: 0 | 1 | 2 | 3;
}

export interface StoryChapter {
  /** Short slug, unique within its yuga ("matsya"). */
  id: string;
  title: string;
  /** The old text(s) this retelling follows, e.g. "Bhagavata Purana, Book 8". */
  source: string;
  scene: SceneKind;
  paras: string[];
  quiz: QuizQuestion[];
}

export interface Yuga {
  id: YugaId;
  name: string;
  /** The name in Devanagari. */
  sanskrit: string;
  metal: string;
  colors: [string, string];
  /** Length in human years, as the Vishnu Purana counts it. */
  years: number;
  /** How many legs the bull of dharma stands on. */
  legs: 1 | 2 | 3 | 4;
  /** The way to the divine that the Bhagavata names for this age. */
  path: string;
  tagline: string;
  intro: string[];
}
