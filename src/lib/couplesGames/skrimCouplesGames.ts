/**
 * Couples round 1: Couples games made by Skrim, shown at the top of the
 * Couples tab. Truth or Dare already has a Couples (18+) pack, so the tab
 * opens it with that pack picked instead of making a second Truth or Dare.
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
    id: 'truthdare',
    title: 'Truth or Dare: Couples',
    emoji: '💞',
    blurb: 'Sweet, flirty and romantic questions and dares. Never explicit.',
    gradient: 'from-rose-500 to-fuchsia-700',
    path: '/games/truthdare',
    online: true,
    beforeOpen: () => { try { localStorage.setItem('truthdare_pack', 'couples'); } catch { /* ignore */ } },
  },
];
