/**
 * Passing a file to the New Vibe sheet from another screen (for example a
 * game's replay clip). The file stays in memory on this phone only and is
 * taken once; it expires after two minutes if New Vibe never opens.
 */
let pending: { file: File; caption: string; at: number } | null = null;

export function setPendingVibeFile(file: File, caption = ''): void {
  pending = { file, caption, at: Date.now() };
}
export function takePendingVibeFile(): { file: File; caption: string } | null {
  const p = pending;
  pending = null;
  if (!p || Date.now() - p.at > 120_000) return null;
  return { file: p.file, caption: p.caption };
}
