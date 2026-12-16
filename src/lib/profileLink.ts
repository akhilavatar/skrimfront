/**
 * The link to someone's profile. Uses the address this app is actually
 * running on (so it opens today — skrimchat.app isn't live yet) and the
 * real route the app opens: /profile/<username>.
 */
export function profileLink(username: string): string {
  const u = (username || '').replace(/^@/, '').trim();
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/profile/${encodeURIComponent(u)}`;
}

/** The same link without "https://", for showing on screen. */
export function profileLinkLabel(username: string): string {
  return profileLink(username).replace(/^https?:\/\//i, '');
}

/** Pulls a username out of a scanned/pasted value: a profile link (any host), "@name" or "name". */
export function usernameFromProfileValue(value: string): string {
  let raw = (value || '').trim();
  raw = raw.replace(/^https?:\/\//i, '');
  // drop the host if there is one
  if (raw.includes('/')) raw = raw.slice(raw.indexOf('/') + 1);
  raw = raw.replace(/^profile\//i, '').replace(/^@/, '').split(/[/?#]/)[0];
  try { raw = decodeURIComponent(raw); } catch {}
  // Low round 4 (IDN-B07): only a real username shape (3-30 letters, digits or _).
  // Anything else, like "javascript:alert(1)", gives "".
  return /^[A-Za-z0-9_]{3,30}$/.test(raw) ? raw : '';
}
