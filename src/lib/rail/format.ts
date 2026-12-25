/**
 * Skrim Rail — small display helpers for the screens (app only).
 */
import { ALL_DAYS, clockOf, runDaysCodes } from './time';
import type { TFn } from '../arcade/i18n';

export function runDaysLabel(t: TFn, runDays: number, checked: boolean): string {
  if (!checked) return t('runDaysUnchecked');
  if (runDays === ALL_DAYS) return t('runsDaily');
  return t('runsOn', { d: runDaysCodes(runDays).map((c) => t(`d_${c}`)).join(', ') });
}

/** "06:10" and, past the run date, the day number (2 = the next day). */
export function stopClock(totalMin: number | null): { hhmm: string; day: number } | null {
  return totalMin === null ? null : clockOf(totalMin);
}
