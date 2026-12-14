/** Tiny answer helpers, kept apart from the puzzle bank so screens can use them without downloading it. */
export const MAX_ANSWER = 24;
/** Letters only, no spaces — how answers are compared. */
export const squash = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
