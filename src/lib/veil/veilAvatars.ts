// Connect & Veil round 4: built-in Veil avatars. Nothing is uploaded: the
// server only stores the id ("fox"), and every phone draws the same picture
// from it. Keep these ids in step with skrimchat-signaling's
// VEIL_AVATAR_IDS (services/veilAccountService.ts).

export const VEIL_AVATARS = [
  { id: 'fox', emoji: '🦊', color: '#FF7A1A' },
  { id: 'owl', emoji: '🦉', color: '#8B5CF6' },
  { id: 'cat', emoji: '🐈‍⬛', color: '#334155' },
  { id: 'wolf', emoji: '🐺', color: '#64748B' },
  { id: 'moon', emoji: '🌙', color: '#1E3A8A' },
  { id: 'star', emoji: '⭐', color: '#CA8A04' },
  { id: 'leaf', emoji: '🍃', color: '#15803D' },
  { id: 'wave', emoji: '🌊', color: '#0369A1' },
  { id: 'flame', emoji: '🔥', color: '#B91C1C' },
  { id: 'ghost', emoji: '👻', color: '#6B21A8' },
  { id: 'mask', emoji: '🎭', color: '#BE185D' },
  { id: 'comet', emoji: '☄️', color: '#0F766E' },
] as const;

export type VeilAvatarId = typeof VEIL_AVATARS[number]['id'];

export function isVeilAvatarId(id: unknown): id is VeilAvatarId {
  return typeof id === 'string' && VEIL_AVATARS.some((a) => a.id === id);
}

/** A picture URL (an inline SVG) for a Veil avatar id, or null for an unknown id. */
export function veilAvatarUrl(id: string | null | undefined): string | null {
  const a = VEIL_AVATARS.find((x) => x.id === id);
  if (!a) return null;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="32" fill="${a.color}"/><text x="32" y="42" font-size="30" text-anchor="middle">${a.emoji}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Same rules as the server: 2-24 letters, numbers, spaces, dots, dashes or underscores. */
export function checkVeilName(raw: string): string | null {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length < 2) return 'Use at least 2 characters.';
  if (name.length > 24) return 'Use 24 characters or fewer.';
  if (!/^[\p{L}\p{N} ._-]+$/u.test(name)) return 'Use letters, numbers, spaces, dots, dashes or underscores.';
  return null;
}
