/**
 * Skrim Rail live-map round 8 — Station Khoj: turning the server's clues into
 * sentences, and the result people share. Pure, tested.
 */
import type { TFn } from '../arcade/i18n';
import type { StationClue, StationGame } from '../railApi';

export function clueText(t: TFn, c: StationClue): string {
  switch (c.kind) {
    case 'trains': return t('khClueTrains', { n: c.n, s: t(`side_${c.side}`) });
    case 'nearest': return t('khClueNear', { n: c.km, d: t(`wind_${c.heading}`) });
    case 'state': return t('khClueState', { s: c.state ?? '' });
    case 'letters': return t('khClueLetters', { a: c.first, n: c.length });
    case 'neighbours': return c.names.length > 1 ? t('khClueTwo', { a: c.names[0], b: c.names[1] }) : t('khClueOne', { a: c.names[0] ?? '' });
  }
}

const ARROW: Record<string, string> = { N: '⬆️', NE: '↗️', E: '➡️', SE: '↘️', S: '⬇️', SW: '↙️', W: '⬅️', NW: '↖️' };
export const arrow = (heading: string | null): string => (heading ? ARROW[heading] ?? '' : '');

/** The result to share. It never names a station, so it can't spoil the day for others. */
export function shareText(t: TFn, g: StationGame, day: string): string {
  const row = g.guesses.map((x) => (x.right ? '🚉' : x.km < 100 ? '🟨' : x.km < 400 ? '🟧' : '🟥')).join('');
  return `${t('khTitle')} · ${day}\n${row} ${g.solved ? g.guesses.length : 'X'}/${g.maxGuesses}`;
}
