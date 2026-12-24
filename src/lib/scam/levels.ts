/**
 * UPI Scam Buster — the rounds. The first rounds of world 1 are made by hand
 * to teach the swipe one idea at a time. The number of rounds is never shown
 * to players.
 */
import { fillVars, type Item } from './content';
import { rng } from './rng';
import type { RoundDef } from './sim';

/** Rounds in each world. */
export const WORLD_SIZE = 1_000;

const item = (pid: string, seed: number): Item => ({ pid, vars: fillVars(rng(seed * 7919 + pid.length)) });
const round = (id: number, pids: string[], o: Partial<RoundDef> = {}): RoundDef => ({
  id, world: 1, seed: id, items: pids.map((p, i) => item(p, id * 31 + i)), time: 30,
  kind: id % 10 === 0 ? 'challenge' : 'normal', check: false, ...o,
});

/** The first rounds of world 1 (text messages), made by hand. */
export const HAND_MADE: RoundDef[] = [
  round(1, ['ok_otp', 's_blocked', 'ok_delivery', 's_otp_ask', 'ok_debit']),
  round(2, ['s_refund', 'ok_bill', 's_blocked', 'ok_otp', 's_reward']),
  round(3, ['ok_debit', 's_power_cut', 's_otp_ask', 'ok_delivery', 's_wrong_credit']),
  round(4, ['s_reward', 'ok_bill', 's_wrong_credit', 'ok_otp', 's_power_cut', 's_blocked']),
  round(5, ['ok_balance', 's_otp_ask', 's_refund', 'ok_debit', 's_power_cut', 'ok_delivery']),
  round(6, ['s_wrong_credit', 'ok_balance', 's_blocked', 'ok_bill', 's_reward', 's_otp_ask']),
];

/** How many rounds exist so far (players never see this number). */
export function levelsAvailable(): number { return HAND_MADE.length; }

export function getRound(n: number): RoundDef {
  if (!Number.isInteger(n) || n < 1 || n > levelsAvailable()) throw new Error(`No round ${n}`);
  return HAND_MADE[n - 1];
}

export const worldOf = (n: number) => Math.ceil(n / WORLD_SIZE);
