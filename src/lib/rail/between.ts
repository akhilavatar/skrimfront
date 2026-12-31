/** Skrim Rail — trains between two stations: small pure helpers for the screen. */
import { istDate, addDays } from './time';

/** "7 h 5 min", "45 min". */
export function durationParts(min: number): { h: number; m: number } {
  const t = Math.max(0, Math.round(min));
  return { h: Math.floor(t / 60), m: t % 60 };
}

/** Calendar days between boarding and getting off (0 = same day). */
export const nightsBetween = (dep: number, arr: number): number => Math.floor(arr / 1440) - Math.floor(dep / 1440);

/** The train types in a result, for the filter chips (none when the data has no types). */
export const typesIn = (trains: Array<{ type: string | null }>): string[] =>
  [...new Set(trains.map((t) => t.type).filter((t): t is string => !!t))].sort();

export const todayAndNext = (now = Date.now()) => ({ today: istDate(now), tomorrow: addDays(istDate(now), 1) });
