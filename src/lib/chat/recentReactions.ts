// Improvements round 4 (CON-I10): the emoji you react with most recently come
// first in the full reaction picker.
const KEY = 'skrim_recent_reactions';
export const QUICK_REACTIONS = ['❤️', '😂', '😮', '😢', '😤', '👑', '⚡'] as const;

export function readRecentReactions(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list.filter((e) => typeof e === 'string').slice(0, 16) : [];
  } catch { return []; }
}

export function noteRecentReaction(emoji: string): string[] {
  const next = [emoji, ...readRecentReactions().filter((e) => e !== emoji)].slice(0, 16);
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* full */ }
  return next;
}

/** The full picker's order: recent first, then the rest, no repeats. */
export function reactionPickerOrder(all: readonly string[], recent: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const e of [...recent, ...all]) if (!seen.has(e)) { seen.add(e); out.push(e); }
  return out;
}
