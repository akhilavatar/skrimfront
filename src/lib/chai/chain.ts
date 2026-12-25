/**
 * Chai Tapri Tycoon — your chai chain: one stall for each place you have
 * reached, the money all your stalls have taken (play money only, kept on
 * this phone), and what your helpers took while you were away. Away
 * takings are capped at one day's worth, so there's never a reason to come
 * back at a set time, and nothing reminds you to.
 */
const KEY = 'chai_chain_v1';
const DAY = 24 * 60 * 60 * 1000;
export interface Chain { stalls: number; taken: number; lastSeen: number }

export function loadChain(): Chain {
  try {
    const j = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (j && Number.isFinite(j.stalls) && Number.isFinite(j.taken) && Number.isFinite(j.lastSeen)) return { stalls: Math.max(1, Math.min(10, j.stalls)), taken: Math.max(0, j.taken), lastSeen: j.lastSeen };
  } catch { /* a broken save starts again */ }
  return { stalls: 1, taken: 0, lastSeen: Date.now() };
}
function save(c: Chain) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* storage full or off */ } }

/** ₹ an hour each stall takes while you're away (with a helper, more) */
export const awayRate = (stalls: number, helper: boolean) => stalls * (helper ? 60 : 40);

/** Opens the chain: adds what was taken while you were away (at most one day's worth) and says how much. */
export function openChain(place: number, helper: boolean, now = Date.now()): { chain: Chain; away: number } {
  const c = loadChain();
  const gone = Math.max(0, Math.min(DAY, now - c.lastSeen));
  const away = Math.floor((gone / 3_600_000) * awayRate(c.stalls, helper));
  const chain = { stalls: Math.max(c.stalls, Math.min(10, place)), taken: c.taken + away, lastSeen: now };
  save(chain);
  return { chain, away };
}

/** Adds a rush hour's takings. */
export function addTakings(n: number, now = Date.now()): Chain {
  const c = loadChain();
  const out = { ...c, taken: c.taken + Math.max(0, Math.floor(n)), lastSeen: now };
  save(out);
  return out;
}
