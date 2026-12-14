/**
 * One mood set for the whole app — Pulse posts, Sparks and Vibes.
 * Matches the server's src/moods.ts. Choosing a mood is optional; content
 * without one still shows under "All".
 */
export const MOODS = [
  { id: 'funny',   label: 'Funny',   emoji: '😂', color: '#FFC83D', hint: 'Jokes, memes, laughs' },
  { id: 'chill',   label: 'Chill',   emoji: '😌', color: '#5EEAD4', hint: 'Calm, cosy, easy' },
  { id: 'inspire', label: 'Inspire', emoji: '🚀', color: '#60A5FA', hint: 'Goals, growth, motivation' },
  { id: 'deep',    label: 'Deep',    emoji: '💭', color: '#A78BFA', hint: 'Feelings, thoughts, real talk' },
  { id: 'hype',    label: 'Hype',    emoji: '🔥', color: '#FF6B00', hint: 'Wins, celebrations, excitement' },
  { id: 'wild',    label: 'Wild',    emoji: '🌀', color: '#F472B6', hint: 'Chaotic, random, unfiltered fun' },
] as const;

export type MoodId = (typeof MOODS)[number]['id'];

const ALIASES: Record<string, MoodId | null> = {
  unhinged: 'wild', trending: null,
  '😂': 'funny', '💀': 'funny', lol: 'funny', dead: 'funny',
  '😊': 'chill', '🌊': 'chill', '✨': 'chill', '🥺': 'chill', '💫': 'chill', '💜': 'chill', '😌': 'chill',
  happy: 'chill', vibes: 'chill', aesthetic: 'chill', soft: 'chill',
  '😤': 'inspire', '💪': 'inspire', '🚀': 'inspire', motivated: 'inspire', grind: 'inspire',
  '🔥': 'hype', '🤩': 'hype', '😍': 'hype', fire: 'hype', hyped: 'hype', obsessed: 'hype',
  '🌀': 'wild', '💭': 'deep',
};

/** Any mood value (current id, older name, or a Spark's old emoji) → current id, or null. */
export function normalizeMood(value: string | null | undefined): MoodId | null {
  if (value == null) return null;
  const v = String(value).trim().toLowerCase();
  if (!v) return null;
  if (MOODS.some(m => m.id === v)) return v as MoodId;
  if (v in ALIASES) return ALIASES[v];
  // The old default label "🔥 Trending" meant "no mood", not Hype.
  if (/\btrending\b/.test(v)) return null;
  const [first, ...rest] = v.split(/\s+/);
  if (first in ALIASES) return ALIASES[first];
  const word = rest.join(' ');
  if (word in ALIASES) return ALIASES[word];
  return MOODS.some(m => m.id === word) ? (word as MoodId) : null;
}

/** Display info for a mood value, or null if it has no (known) mood. */
export function moodInfo(value: string | null | undefined) {
  const id = normalizeMood(value);
  return id ? MOODS.find(m => m.id === id)! : null;
}
