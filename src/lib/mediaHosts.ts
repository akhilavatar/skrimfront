/**
 * src/lib/mediaHosts.ts
 *
 * CON-B56 / CON-B58: links inside a chat message come from the other
 * person's phone, so they are checked before this app downloads or shows
 * them. Only https links on the app's own media storage pass:
 *  - Amazon S3 and CloudFront hosts (where uploads go), the default avatar
 *    pictures (api.dicebear.com), and
 *  - any extra host listed in VITE_MEDIA_HOSTS (comma-separated), for a
 *    custom media domain such as the backend's S3_PUBLIC_BASE_URL host.
 * In local development, http://localhost and 127.0.0.1 also pass.
 */

const BUILT_IN_SUFFIXES = ['.amazonaws.com', '.cloudfront.net'];
/** The app's default avatar pictures. */
const BUILT_IN_HOSTS = ['api.dicebear.com'];

function extraHosts(): string[] {
  const raw = (import.meta as any).env?.VITE_MEDIA_HOSTS as string | undefined;
  return (raw || '')
    .split(',')
    .map(h => h.trim().toLowerCase())
    .filter(Boolean);
}

function isDev(): boolean {
  return !!(import.meta as any).env?.DEV;
}

export function isTrustedMediaUrl(url: unknown): url is string {
  if (typeof url !== 'string' || url.length === 0 || url.length > 2048) return false;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  const host = parsed.hostname.toLowerCase();
  if (parsed.protocol === 'http:') return isDev() && (host === 'localhost' || host === '127.0.0.1');
  if (parsed.protocol !== 'https:') return false;
  if (BUILT_IN_SUFFIXES.some(suffix => host.endsWith(suffix)) || BUILT_IN_HOSTS.includes(host)) return true;
  return extraHosts().some(h => host === h || host.endsWith(`.${h}`));
}

/** Returns the URL if it passes isTrustedMediaUrl, otherwise undefined (so the UI shows a placeholder). */
export function trustedMediaUrlOrUndefined(url: unknown): string | undefined {
  return isTrustedMediaUrl(url) ? url : undefined;
}
