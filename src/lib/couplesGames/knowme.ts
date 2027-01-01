/**
 * Couples round 3: "How Well Do You Know Me?" — pure rules, no screens.
 *
 * Each of you answers five questions about yourself, then guesses how your
 * partner answered the same five. You score a point for each guess that
 * matches. Questions are sweet and everyday, never explicit.
 */
export interface KnowMeQuestion { q: string; options: [string, string, string, string] }

export const KNOWME_QUESTIONS: KnowMeQuestion[] = [
  { q: 'My perfect Sunday is…', options: ['Sleeping in', 'A long drive', 'Family lunch', 'Binge-watching a show'] },
  { q: 'My go-to comfort food is…', options: ['Maggi', 'Biryani', 'Ice cream', 'Dal chawal'] },
  { q: 'On a holiday I would pick…', options: ['Beach', 'Mountains', 'A big city', 'Staying home'] },
  { q: 'My morning drink is…', options: ['Chai', 'Coffee', 'Juice', 'Just water'] },
  { q: 'When I am upset, I want…', options: ['A hug', 'Some space', 'To talk it out', 'Snacks'] },
  { q: 'My dream date is…', options: ['Candlelight dinner', 'Street food walk', 'Movie night at home', 'An adventure trip'] },
  { q: 'The movie genre I love most is…', options: ['Romance', 'Comedy', 'Thriller', 'Action'] },
  { q: 'I am more of a…', options: ['Morning person', 'Night owl', 'Afternoon napper', 'Depends on the day'] },
  { q: 'My favourite season is…', options: ['Summer', 'Monsoon', 'Winter', 'Spring'] },
  { q: 'The gift I would love most is…', options: ['Something handmade', 'A surprise trip', 'Gadgets', 'Flowers and a letter'] },
  { q: 'At a party I am usually…', options: ['On the dance floor', 'At the food table', 'Chatting in a corner', 'Ready to leave early'] },
  { q: 'My love language is…', options: ['Kind words', 'Time together', 'Gifts', 'Helping out'] },
  { q: 'If I won a lottery, first I would…', options: ['Travel the world', 'Buy a house', 'Help my family', 'Save it all'] },
  { q: 'My biggest pet peeve is…', options: ['People being late', 'Loud chewing', 'Messy rooms', 'Slow replies'] },
  { q: 'The pet I would choose is…', options: ['Dog', 'Cat', 'Fish', 'No pets, thanks'] },
  { q: 'My favourite sweet is…', options: ['Gulab jamun', 'Rasgulla', 'Jalebi', 'Chocolate'] },
  { q: 'I relax best by…', options: ['Listening to music', 'Going for a walk', 'Scrolling my phone', 'Cooking'] },
  { q: 'In an argument, I am the one who…', options: ['Says sorry first', 'Needs time to cool off', 'Wants to win', 'Makes a joke'] },
  { q: 'My ideal weekend trip is…', options: ['Goa', 'A hill station', 'A heritage city', 'A quiet village'] },
  { q: 'The superpower I would pick is…', options: ['Flying', 'Reading minds', 'Being invisible', 'Stopping time'] },
  { q: 'My music on repeat is…', options: ['Bollywood', 'Old classics', 'English pop', 'Devotional or calm'] },
  { q: 'I would rather…', options: ['Cook together', 'Order in', 'Go out to eat', 'Skip the meal and sleep'] },
  { q: 'What makes me laugh most is…', options: ['Silly memes', 'Your jokes', 'Comedy shows', 'Kids and pets'] },
  { q: 'My shopping style is…', options: ['Planned list', 'Impulse buys', 'Window shopping only', 'Online at midnight'] },
  { q: 'On a rainy day I want…', options: ['Pakoras and chai', 'A long nap', 'To dance in the rain', 'A movie marathon'] },
  { q: 'The thing I could not live without is…', options: ['My phone', 'Music', 'Good food', 'My people'] },
  { q: 'My favourite way to say sorry is…', options: ['Saying it directly', 'Cooking something', 'A sweet message', 'A small gift'] },
  { q: 'The sport I enjoy watching is…', options: ['Cricket', 'Football', 'Kabaddi', 'None really'] },
  { q: 'If we had a free evening, I would want to…', options: ['Go for a walk', 'Play a game', 'Watch something', 'Just talk'] },
  { q: 'The trait I value most in a partner is…', options: ['Honesty', 'Humour', 'Kindness', 'Patience'] },
  { q: 'My dream home is…', options: ['A flat in a big city', 'A house by the sea', 'A cottage in the hills', 'Near my family'] },
  { q: 'When I travel, I pack…', options: ['Way too much', 'Only what I need', 'At the last minute', 'Whatever you pack for me'] },
];

export const KNOWME_ROUND = 5;

/** A small seeded random (mulberry32), so both phones pick the same questions from one seed. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The question numbers for one game, all different. */
export function pickQuestions(seed: number, n = KNOWME_ROUND): number[] {
  const rand = seededRandom(seed);
  const all = KNOWME_QUESTIONS.map((_, i) => i);
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all.slice(0, Math.min(n, all.length));
}

/** How many guesses match the answers (both lists are option numbers 0–3). */
export function countMatches(answers: number[], guesses: number[]): number {
  let n = 0;
  for (let i = 0; i < answers.length; i++) if (answers[i] === guesses[i]) n++;
  return n;
}

/** A list of option numbers, or null if it isn't one (moves from the other phone are checked). */
export function cleanPicks(v: unknown, n: number): number[] | null {
  if (!Array.isArray(v) || v.length !== n) return null;
  return v.every((x) => Number.isInteger(x) && x >= 0 && x <= 3) ? (v as number[]) : null;
}

export function resultLine(score: number, total: number): string {
  if (score === total) return 'Perfect! You really know each other.';
  if (score >= total - 1) return 'So close. You know each other well.';
  if (score >= Math.ceil(total / 2)) return 'Not bad. A few surprises in there.';
  return 'Lots to talk about over chai.';
}
