/**
 * Truth or Dare: your own truths and dares (Jan 2027).
 *
 * On one phone (Classic mode) they're saved on this phone only and never
 * sent anywhere, so nobody else sees them unless they're playing on this
 * phone. They're still checked here: not too long, no links, and none of
 * the clearly adult words the creator games check blocks (the app stores
 * judge everything the app shows). Online rooms send them to the server,
 * which checks them again.
 */
export const OWN_MAX_LEN = 140;
export const OWN_MIN_LEN = 8;
export const OWN_MAX_EACH = 30;

export interface OwnPrompts { truths: string[]; dares: string[] }

/** The same clearly adult words as the server's creator games check (gameCheck.ts ADULT_WORDS). */
export const OWN_BLOCKED_WORDS: readonly string[] = [
  "porn", "porno", "pornography", "pornhub", "xvideos", "xnxx", "xxx", "hentai", "nsfw", "rule34", "onlyfans",
  "nude", "nudes", "nudity", "naked", "sex", "sexy", "sexual", "erotic", "erotica", "fetish", "bdsm",
  "boobs", "boobies", "tits", "titties", "pussy", "vagina", "penis", "dildo", "blowjob", "handjob",
  "orgasm", "cumshot", "milf", "stripper", "striptease", "camgirl", "escort service",
  "chudai", "nangi", "sexy bhabhi", "dengudu",
];
const WORD_RE = new RegExp(`(?<![a-z0-9])(${OWN_BLOCKED_WORDS.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+")).join("|")})(?![a-z0-9])`, "i");
const LINK_RE = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|in|net|org|io|app|me|co)\b)/i;

/** The cleaned text, or the reason it can't be used. */
export function checkOwnPrompt(raw: string): { ok: true; text: string } | { ok: false; reason: string } {
  const text = raw.replace(/[\u0000-\u001f<>`|]/g, " ").replace(/\s+/g, " ").trim();
  if (text.length < OWN_MIN_LEN) return { ok: false, reason: "Write a little more." };
  if (text.length > OWN_MAX_LEN) return { ok: false, reason: `Keep it under ${OWN_MAX_LEN} characters.` };
  if (LINK_RE.test(text)) return { ok: false, reason: "Links aren't allowed in questions." };
  if (WORD_RE.test(text)) return { ok: false, reason: "Keep it fun and not explicit. That word isn't allowed." };
  return { ok: true, text };
}

/** Adds a prompt (no repeats, at most OWN_MAX_EACH of each kind). */
export function addOwnPrompt(list: OwnPrompts, kind: "truth" | "dare", raw: string): { ok: true; list: OwnPrompts } | { ok: false; reason: string } {
  const c = checkOwnPrompt(raw);
  if (!c.ok) return c;
  const key = kind === "truth" ? "truths" : "dares";
  const cur = list[key];
  if (cur.length >= OWN_MAX_EACH) return { ok: false, reason: `You can add up to ${OWN_MAX_EACH} of each.` };
  if (cur.some((x) => x.toLowerCase() === c.text.toLowerCase())) return { ok: false, reason: "You've already added that one." };
  return { ok: true, list: { ...list, [key]: [...cur, c.text] } };
}

/** Reads a saved list, keeping only entries that still pass the check. */
export function parseOwnPrompts(raw: string | null): OwnPrompts {
  const empty: OwnPrompts = { truths: [], dares: [] };
  if (!raw) return empty;
  try {
    const v = JSON.parse(raw) as Partial<OwnPrompts>;
    const keep = (a: unknown) => (Array.isArray(a) ? a.filter((x): x is string => typeof x === "string").map((x) => checkOwnPrompt(x)).filter((r): r is { ok: true; text: string } => r.ok).map((r) => r.text).slice(0, OWN_MAX_EACH) : []);
    return { truths: keep(v.truths), dares: keep(v.dares) };
  } catch {
    return empty;
  }
}
