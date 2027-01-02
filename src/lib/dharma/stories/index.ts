/**
 * Sanatana Dharma world: the story chapters of each yuga, in reading order.
 * Rounds 2 and 3 fill these lists.
 */
import type { StoryChapter, YugaId } from '../types';

export const STORIES: Record<YugaId, StoryChapter[]> = {
  satya: [],
  treta: [],
  dvapara: [],
  kali: [],
};

export const storyItemId = (yuga: YugaId, chapter: string) => `story:${yuga}.${chapter}`;
export const quizItemId = (yuga: YugaId, chapter: string) => `quiz:${yuga}.${chapter}`;
