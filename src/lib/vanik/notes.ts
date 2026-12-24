/**
 * Vanik — "Did you know" notes on India's trade history, written in our own
 * words. They are shown marked as a draft until a history reader has checked
 * them: add a note's id to NOTES_CHECKED once it has been checked.
 *
 * The notes keep to trade and technology; they leave out who ruled and any
 * politics.
 */
/** region: a note about one region, shown only after its scenarios */
export interface Note { id: string; emoji: string; region?: number }

export const NOTES: Note[] = [
  { id: 'haat', emoji: '🛒' },
  { id: 'hundi', emoji: '📜' },
  { id: 'shreni', emoji: '🤝' },
  { id: 'bahi', emoji: '📒' },
  { id: 'ghat', emoji: '⛵' },
  { id: 'cart', emoji: '🐂' },
  { id: 'rail', emoji: '🚂' },
  { id: 'monsoon', emoji: '🌧️' },
  { id: 'blacksoil', emoji: '☁️' },
  { id: 'handloom', emoji: '🧵' },
  { id: 'stepwell', emoji: '🪜' },
  { id: 'ghani', emoji: '🫙' },
  // one note for each later region
  { id: 'saltpan', emoji: '🧂', region: 2 },
  { id: 'mela', emoji: '🎪', region: 3 },
  { id: 'spice', emoji: '🌶️', region: 4 },
  { id: 'caravan', emoji: '🐪', region: 5 },
  { id: 'jute', emoji: '🌿', region: 6 },
  { id: 'muga', emoji: '🧣', region: 7 },
  { id: 'gharat', emoji: '💧', region: 8 },
  { id: 'anicut', emoji: '🌊', region: 9 },
  { id: 'lac', emoji: '🟤', region: 10 },
];

/** Note ids a history reader has checked (none yet). */
export const NOTES_CHECKED: string[] = [];
export const isChecked = (id: string) => NOTES_CHECKED.includes(id);

/** The note shown after a scenario: a different one each time, by scenario number. */
export function noteFor(level: number): Note {
  const region = Math.max(1, Math.ceil(Math.abs(level) / 1_000));
  const pool = NOTES.filter((n) => !n.region || n.region === region);
  return pool[Math.abs(level) % pool.length];
}
