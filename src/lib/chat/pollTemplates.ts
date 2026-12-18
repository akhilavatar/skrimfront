// Improvements round 4 (CON-I24): ready-made polls and the winner line shown
// when a poll ends.
export interface PollTemplate { label: string; question: string; options: string[] }

export const POLL_TEMPLATES: PollTemplate[] = [
  { label: 'Where to eat?', question: 'Where should we eat?', options: ['Biryani place', 'Pizza', 'Chinese', 'Dosa corner'] },
  { label: 'Movie tonight?', question: 'Movie tonight?', options: ['Yes, I’m in', 'Maybe', 'Not tonight'] },
  { label: 'Cricket at 6?', question: 'Cricket at 6?', options: ['I’m in', 'Will come late', 'Can’t make it'] },
  { label: 'Pick a day', question: 'Which day works for everyone?', options: ['Saturday', 'Sunday', 'Next weekend'] },
  { label: 'Chai or coffee?', question: 'Chai or coffee?', options: ['Chai', 'Coffee', 'Both'] },
];

/** The winning option(s) of a poll; empty when nobody voted. */
export function pollWinners(options: { id: string; text: string; votes: string[] }[]): { text: string; votes: number }[] {
  const top = Math.max(0, ...options.map((o) => o.votes.length));
  if (top === 0) return [];
  return options.filter((o) => o.votes.length === top).map((o) => ({ text: o.text, votes: top }));
}

export function winnerLine(options: { id: string; text: string; votes: string[] }[]): string {
  const w = pollWinners(options);
  if (!w.length) return 'No votes';
  const n = `${w[0].votes} vote${w[0].votes === 1 ? '' : 's'}`;
  if (w.length === 1) return `Winner: ${w[0].text} · ${n}`;
  return `Tie: ${w.map((x) => x.text).join(' and ')} · ${n} each`;
}
