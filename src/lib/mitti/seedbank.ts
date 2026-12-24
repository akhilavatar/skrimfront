/**
 * Mitti — the family seed bank. Seed you keep from a harvest is saved on this
 * phone and comes back as extra seed in later seasons (up to 4 of each crop a
 * season). Daily and weekly challenges don't use it, so they stay the same
 * for everyone.
 */
const KEY = 'mitti-seedbank';
export type Bank = Record<string, number>;

export function loadBank(): Bank {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return v && typeof v === 'object' ? v as Bank : {}; } catch { return {}; }
}
function save(b: Bank) { try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* private mode: the bank lasts this visit */ } }

/** Adds seed kept this season. */
export function depositSeeds(add: Record<string, number>): Bank {
  const b = loadBank();
  for (const [id, n] of Object.entries(add)) if (n > 0) b[id] = Math.min(99, (b[id] ?? 0) + n);
  save(b); return b;
}
/** Takes seed out for a season. */
export function withdrawSeeds(took: Record<string, number>): Bank {
  const b = loadBank();
  for (const [id, n] of Object.entries(took)) { b[id] = Math.max(0, (b[id] ?? 0) - n); if (!b[id]) delete b[id]; }
  save(b); return b;
}
