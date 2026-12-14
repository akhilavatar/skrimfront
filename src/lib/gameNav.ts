/**
 * Back buttons for the level games — one clear step back, never two taps,
 * never out of SkrimChat.
 *
 * - Opening a level from the map adds ONE history step (marked `fromMap`);
 *   "Next level" / replay inside a level replaces it (no pile-up).
 * - Back inside a level → the level map (pops that step, or swaps to the map
 *   when the level was opened straight from a link).
 * - Back on the level map → where you came from inside SkrimChat (usually the
 *   Games list), or the Games list (`GAMES_HOME`) when the game was opened
 *   straight from a link / a fresh tab.
 * - Online rooms, pass & play and classic mode replace the map entry (back
 *   there swaps back to the map), so they never leave extra steps either.
 */
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

/** Discover, with the Games filter selected. */
export const GAMES_HOME = '/discover?filter=games';

/** true when the page before this one in history is a SkrimChat page (React Router keeps its own index). */
export function hasInAppHistory(): boolean {
  try { return ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0; } catch { return false; }
}

export function useGameNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const fromMap = !!(location.state as { fromMap?: boolean } | null)?.fromMap;
  return {
    /** open a level (or the next one): one step from the map; replaces when already in a level */
    openLevel: (next: Record<string, string> | URLSearchParams) =>
      params.has('level') ? setParams(next, { replace: true, state: location.state }) : setParams(next, { state: { fromMap: true } }),
    /** back to the level map */
    toMap: (mapParams: Record<string, string> | URLSearchParams = {}) => (fromMap ? navigate(-1) : setParams(mapParams, { replace: true })),
    /** another view of the same game (online rooms, pass & play, classic) — no extra history step */
    openView: (next: Record<string, string>) => setParams(next, { replace: true }),
    /** leave the game (the back arrow on the level map) */
    exit: () => (hasInAppHistory() ? navigate(-1) : navigate(GAMES_HOME, { replace: true })),
  };
}
