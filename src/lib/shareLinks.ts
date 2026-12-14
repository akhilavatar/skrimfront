/**
 * Links people can open (Nov 2026 fix). Shared links used to point at
 * "skrim.chat/pulse/…" — not this app's domain, and not even a real page in
 * the app (posts live at /post/:id). Every link is now built from the
 * address the app is actually served from, so it keeps working when the
 * app moves to a custom domain.
 */
export type ShareKind = 'post' | 'spark' | 'vibe' | 'world';

export function appOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) return window.location.origin;
  return '';
}

/** Full link to one piece of content. Use the SERVER id (serverPostId / serverVibeId) when there is one. */
export function shareLinkFor(kind: ShareKind, id: string): string {
  const safe = encodeURIComponent(id);
  if (kind === 'spark') return `${appOrigin()}/spark/${safe}`;
  if (kind === 'vibe') return `${appOrigin()}/vibes?id=${safe}`;
  if (kind === 'world') return `${appOrigin()}/world/${safe}`;
  return `${appOrigin()}/post/${safe}`;
}

/** The same link without "https://", for showing on screen. */
export function displayLink(url: string): string {
  return url.replace(/^https?:\/\//, '');
}
