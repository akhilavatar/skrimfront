/**
 * Sanatana Dharma world: the story chapters of each yuga, in reading order.
 * Rounds 2 and 3 fill these lists.
 */
import type { StoryChapter, YugaId } from '../types';
import { SATYA } from './satya';
import { TRETA } from './treta';
import { DVAPARA } from './dvapara';
import { KALI } from './kali';

export const STORIES: Record<YugaId, StoryChapter[]> = {
  satya: SATYA,
  treta: TRETA,
  dvapara: DVAPARA,
  kali: KALI,
};

export const storyItemId = (yuga: YugaId, chapter: string) => `story:${yuga}.${chapter}`;
export const quizItemId = (yuga: YugaId, chapter: string) => `quiz:${yuga}.${chapter}`;
