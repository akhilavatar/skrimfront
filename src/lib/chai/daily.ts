/**
 * Chai Tapri Tycoon — the daily rush and the weekly challenge: the same rush
 * hour for everyone in India (a new one at 6 AM IST each day, and each Monday
 * for the week), made from the date and checked by the checker. Your stall's
 * upgrades don't count here: everyone plays with the same stoves. The server
 * keeps a copy of these rules (skrimback src/data/chai/) and replays the taps
 * you send to check your score.
 */
import { hash } from '../arcade/rng';
import { decodeInputs, type Input } from '../arcade/inputs';
import { MAX_FRAMES, okCode, type ChaiLevel } from './sim';
import { rushAt } from './maker';

/** The day's rush: from one of the made places, never a boss. */
export function dailyRush(day: string, made: number): ChaiLevel {
  const h = hash(`chai-daily:${day}`);
  const place = 1 + (h % Math.max(1, made));
  let local = 150 + (Math.floor(h / 7) % 600);
  if (local % 10 === 0) local++;
  return { ...rushAt(place, local, 100), id: 0 };
}

/** This week's challenge (from Monday 6 AM IST): a challenge rush, the same for everyone. */
export function weeklyRushOf(week: string, made: number): ChaiLevel {
  const h = hash(`chai-weekly:${week}`);
  const place = 1 + (h % Math.max(1, made));
  const local = 200 + (Math.floor(h / 11) % 70) * 10;
  return { ...rushAt(place, local, 200), id: 0, kind: 'challenge' };
}

/** The recorded taps as the server reads them: d<k><s>, s<k>, c<n>, x<n> and y. */
export function decode(s: string): Input[] | null { return decodeInputs(s, MAX_FRAMES, okCode); }
