/**
 * TRM-B28: a malformed or oversized link (bad %-escapes, a 5,000-character id)
 * used to reach the screens and show raw server validation text. This check
 * runs before routing so such links get a friendly "link not valid" page.
 */
export const MAX_PATH_SEGMENT = 200;

export function isValidAppPath(pathname: string): boolean {
  if (typeof pathname !== 'string' || pathname.length > 2048) return false;
  for (const seg of pathname.split('/')) {
    if (!seg) continue;
    let decoded: string;
    try {
      decoded = decodeURIComponent(seg);
    } catch {
      return false;
    }
    if (decoded.length > MAX_PATH_SEGMENT) return false;
    // Control characters never belong in an id or a name.
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u001f\u007f]/.test(decoded)) return false;
  }
  return true;
}
