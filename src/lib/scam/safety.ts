/**
 * UPI Scam Buster — the safety check every practice message must pass, so the
 * game can never show a real company's name, a whole phone number or a link
 * that works. Used by the round checker and the tests.
 */
import { NEVER_NAMED } from './names';

/** The only endings an address may have: names kept for examples and tests, which never reach a real site. */
const SAFE_ENDINGS = ['.example', '.test'];

export interface SafetyResult { ok: boolean; problems: string[] }

export function safetyCheck(text: string): SafetyResult {
  const problems: string[] = [];
  const low = text.toLowerCase();
  for (const n of NEVER_NAMED) {
    const re = new RegExp(`(^|[^a-z])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`);
    if (re.test(low)) problems.push(`names "${n}"`);
  }
  if (/https?:|www\./.test(low)) problems.push('has a web address start');
  // anything that looks like an address (word.word) must end in .example or .test
  for (const m of low.matchAll(/[a-z0-9-]+(?:\.[a-z0-9-]+)+/g)) {
    const tok = m[0];
    if (!/\.[a-z]{2,}$/.test(tok)) continue; // numbers like 2.5
    if (!SAFE_ENDINGS.some((e) => tok.endsWith(e))) problems.push(`address "${tok}" could be real`);
  }
  // no whole numbers that could be a phone or an account: at most 4 digits in a row
  if (/\d{5,}/.test(text)) problems.push('has 5 or more digits in a row');
  return { ok: problems.length === 0, problems };
}
