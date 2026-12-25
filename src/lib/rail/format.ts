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

/** A clock time in India time, "HH:MM". */
export function istClock(ms: number | null): string | null {
  if (ms === null) return null;
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }).format(new Date(ms));
}

/** A run date "2027-01-04" as "4 Jan" (India time). */
export function shortDate(date: string, lang = 'en'): string {
  try {
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-IN' : `${lang}-IN`, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
  } catch {
    return date;
  }
}

export function delayText(t: TFn, delayMin: number): string {
  if (delayMin >= 3) return t('late', { n: Math.round(delayMin) });
  if (delayMin <= -3) return t('early', { n: Math.round(-delayMin) });
  return t('onTime');
}
