import { isTrustedMediaUrl } from './mediaHosts';

/**
 * Low round 3 (CON-B85): one group picture everywhere (chat list, chat header,
 * Group Info). Uses the group's uploaded photo when there is one (passed in, or
 * from this device's copy of the server group list), otherwise the same
 * generated shape picture seeded by the group id.
 */
export function groupAvatar(conversationId: string, avatarUrl?: string | null): string {
  if (isTrustedMediaUrl(avatarUrl)) return avatarUrl;
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('skrimchat_server_groups') : null;
    const cached = raw ? (JSON.parse(raw) as Array<{ conversationId?: string; avatarUrl?: string | null }>).find(g => g?.conversationId === conversationId) : undefined;
    if (cached && isTrustedMediaUrl(cached.avatarUrl)) return cached.avatarUrl;
  } catch { /* ignore a bad cache */ }
  return `https://api.dicebear.com/7.x/shapes/svg?seed=${encodeURIComponent(conversationId)}`;
}
