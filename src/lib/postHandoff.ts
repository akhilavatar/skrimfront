/**
 * Passing a picture to the Pulse post or Spark composer from another screen
 * (Skrim Rail's travel card first), the way vibeHandoff.ts does for Vibes.
 * Open /?create=post or /?create=spark right after (the Pulse feed is at "/"). The file stays
 * in memory on this phone, is taken once, and expires after two minutes.
 */
export type PostTarget = 'post' | 'spark';
let pending: { target: PostTarget; file: File; caption: string; at: number } | null = null;

export function setPendingPostFile(target: PostTarget, file: File, caption = ''): void {
  pending = { target, file, caption, at: Date.now() };
}
export function takePendingPostFile(target: PostTarget): { file: File; caption: string } | null {
  if (!pending || pending.target !== target) return null;
  const p = pending;
  pending = null;
  return Date.now() - p.at > 120_000 ? null : { file: p.file, caption: p.caption };
}
