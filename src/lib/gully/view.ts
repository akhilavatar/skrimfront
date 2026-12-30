/** What the 3D and 2D pictures of a Gully Cricket over need for one frame. */
import type { BallPos, How } from './sim';

export interface View {
  /** seconds, for idle movement (people swaying, the batter's bat tapping) */
  t: number;
  ball: BallPos | null;
  /** the bowler's run-up: 0 at the mark … 1 lets go; above 1 follows through */
  bowler: number;
  /** the bat: 0 held back … 1 swung through */
  swing: number;
  /** the batter is holding for a lofted shot */
  loading: boolean;
  glass: { side: -1 | 1; y: number; h: number } | null;
  stumpsDown: boolean;
  /** the fielder who just caught the ball (arms up) */
  catcher: number | null;
  /** your team cheers (after a 4 or a 6, or a win) */
  cheer?: boolean;
  /** the shot just played: what happened, seconds since bat met ball, and how long the ball moves */
  hit?: { how: How; runs: number; out: boolean; t: number; dur: number; angle?: number };
  /** the camera for a replay of your best shot, from the side */
  cam?: 'replay';
  /** you stepped out (0 in your crease … 1 well down the lane), or you're holding still to defend */
  step?: number;
  defend?: boolean;
  /** what the bowler gives away: pace 0 … 1 (a longer run-up), and the turn (the wrist) */
  tell?: { pace: number; turn: number };
}
export interface Renderer {
  render(v: View): void;
  resize(): void;
  dispose(): void;
}
/** Your kit, as the pictures need it: the bat's colours, your cap and your team-mate. */
export interface KitLook {
  bat: string; tape?: string; cap?: string; buddy?: string;
  /** your team-mate's name (the non-striker), and you: man or woman, and a skin tone */
  buddyName?: string; me?: { woman: boolean; skin: number };
}
export interface RenderOptions {
  quality: 'low' | 'medium' | 'high';
  kit?: KitLook;
  /** light mode: no rain */
  light?: boolean;
  /** a fixed picture size, for a canvas that isn't on the page (the six clip) */
  size?: { w: number; h: number };
  /** the season event is on: bunting across the lane */
  season?: boolean;
  /** bat left-handed: the whole lane is drawn the other way round */
  lefty?: boolean;
  /** round 9: the player picked High: real materials, shadows, glow, mirrors, light in the air (hq.ts) */
  hq?: boolean;
}
export const BALL_COLOUR: Record<string, string> = { tape: '#ef4444', rubber: '#f8fafc', tennis: '#d9f99d', plastic: '#fde047' };
export const KID_COLOURS = ['#2563eb', '#16a34a', '#db2777', '#ea580c', '#7c3aed', '#0891b2'];
