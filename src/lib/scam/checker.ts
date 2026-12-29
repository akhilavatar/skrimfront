/**
 * UPI Scam Buster — the round checker. A round is fair when:
 * - every message passes the safety check (no real names, no whole numbers,
 *   no address that could work);
 * - every scam shows at least one clue, and "check first" messages only come
 *   when the Check button is offered;
 * - a normal round has both scams and safe messages, and no message twice;
 * - there is time to read: at least 2.5 seconds a message;
 * - the best score stays under the server's ceiling;
 * - from round 7 of a world, the sender line alone never gives every answer
 *   (at least one scam from a name or one safe message from a number).
 */
import { MIX_FROM, mixesSender, pattern, render, wordings } from './content';
import { safetyCheck } from './safety';
import { MAX_ITEMS, maxScore, type RoundDef } from './sim';

export interface CheckResult { ok: boolean; why?: string }

export function check(round: RoundDef): CheckResult {
  if (!round.items.length) return { ok: false, why: 'no messages' };
  if (round.items.length > MAX_ITEMS) return { ok: false, why: 'too many messages' };
  if (round.time / round.items.length < 2.5) return { ok: false, why: 'no time to read' };
  if (maxScore(round) > 2000) return { ok: false, why: 'score over the ceiling' };
  const seen = new Set<string>();
  let scams = 0, safes = 0;
  for (const it of round.items) {
    const p = pattern(it.pid);
    if (seen.has(p.id)) return { ok: false, why: `${p.id} twice` };
    seen.add(p.id);
    if (p.verdict === 'scam' && !p.clues.length) return { ok: false, why: `${p.id} has no clue` };
    if (p.verdict === 'check' && !round.check) return { ok: false, why: `${p.id} needs the Check button` };
    if (p.con && !round.thread) return { ok: false, why: `${p.id} belongs to a long con` };
    if (p.verdict === 'safe') safes++; else scams++;
    const v0 = Number(it.vars.v || 0);
    if (!Number.isInteger(v0) || v0 < 0 || v0 >= wordings(p)) return { ok: false, why: `${p.id} has no wording ${it.vars.v}` };
    const v = render(it);
    for (const text of [v.from, v.body, v.why]) {
      const s = safetyCheck(text);
      if (!s.ok) return { ok: false, why: `${p.id}: ${s.problems.join(', ')}` };
    }
  }
  if (!round.thread && (!scams || !safes)) return { ok: false, why: 'needs both scams and safe messages' };
  const local = round.id <= 10_000 ? round.id - (round.world - 1) * 1000 : 1000;
  if (!round.thread && local >= MIX_FROM && !round.items.some((it) => mixesSender(pattern(it.pid)))) return { ok: false, why: 'the sender line gives every answer away' };
  return { ok: true };
}
