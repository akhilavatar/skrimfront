/**
 * Vanik — the story. Your grandmother traded across the Deccan with one
 * bullock cart. Long ago a trader in a far town helped her when her cart
 * broke in the rains, and she never got to repay him. She gives you the old
 * cart, and the promise: build a trading house with a good name, and one
 * day repay that kindness. The story is told in a few short pages before the
 * first game, and a line at each region's trade fair.
 */
export const STORY_PAGES = ['s1', 's2', 's3'];
const KEY = 'vanik_story_seen';
const OFF = 'vanik_story_off';
export function storySeen(): boolean { try { return !!localStorage.getItem(KEY); } catch { return true; } }
export function markStorySeen() { try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ } }
export function storyOn(): boolean { try { return localStorage.getItem(OFF) !== '1'; } catch { return true; } }
export function setStoryOn(on: boolean) { try { localStorage.setItem(OFF, on ? '0' : '1'); } catch { /* ignore */ } }
/** The line at the end of a region's great trade fair. */
export const fairLine = (region: number) => `fairStory_${region}`;
