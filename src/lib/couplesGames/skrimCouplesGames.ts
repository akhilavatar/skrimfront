/**
 * Couples rounds 1, 3 and 4: Couples games made by Skrim, shown at the top of
 * the Couples tab (round 3 adds How Well Do You Know Me? and Draw and Guess).
 * Round 4 (Jan 2027): Truth or Dare opens its own couples game (one phone or
 * online with your partner, Couples or Spicy questions) instead of the Solo
 * levels against bots, and Memory Match is added.
 */
export interface SkrimCouplesGame {
  id: string;
  title: string;
  emoji: string;
  blurb: string;
  gradient: string;
  path: string;
  /** Can also be played online with a partner invited from a chat. */
  online: boolean;
  /** Runs just before the game opens (e.g. pick Truth or Dare's Couples pack). */
  beforeOpen?: () => void;
}

export const SKRIM_COUPLES_GAMES: SkrimCouplesGame[] = [
  {
    id: 'knowme',
    title: 'How Well Do You Know Me?',
    emoji: '💭',
    blurb: 'Answer five questions about yourself, then guess your partner\'s answers.',
    gradient: 'from-pink-500 to-purple-700',
    path: '/games/couples/knowme',
    online: true,
  },
  {
    id: 'drawguess',
    title: 'Draw and Guess',
    emoji: '🎨',
    blurb: 'Take turns drawing a word while your partner guesses. Play as a team.',
    gradient: 'from-amber-400 to-rose-600',
    path: '/games/couples/drawguess',
    online: true,
  },
  {
    id: 'truthdare',
    title: 'Truth or Dare: Couples',
    emoji: '💞',
    blurb: 'Spin the 3D wheel together. Couples or Spicy questions, first to 10 wins. Never explicit.',
    gradient: 'from-rose-500 to-fuchsia-700',
    path: '/games/couples/truthdare',
    online: true,
  },
  {
    id: 'memory',
    title: 'Memory Match',
    emoji: '🃏',
    blurb: 'Flip cards to find pairs. Every pair you find, your partner answers a sweet question.',
    gradient: 'from-violet-500 to-pink-600',
    path: '/games/couples/memory',
    online: true,
  },
];
