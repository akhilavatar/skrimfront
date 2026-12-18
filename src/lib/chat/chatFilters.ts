/**
 * CON-I05 — unread counts for the Connect filter chips.
 * Counts chats that have unread messages (not messages), matching the
 * header line "N unread chats".
 */
export interface ChipChat { id: string; unread?: number; isGroup?: boolean }

export function chipUnreadCounts(
  chats: ChipChat[],
  folderIds: string[],
  folderOf: (chatId: string) => string | null | undefined,
): Record<string, number> {
  const counts: Record<string, number> = { All: 0, Unread: 0, Groups: 0 };
  for (const id of folderIds) counts[id] = 0;
  for (const c of chats) {
    if (!(c.unread && c.unread > 0)) continue;
    counts.All++;
    counts.Unread++;
    if (c.isGroup) counts.Groups++;
    const f = folderOf(c.id);
    if (f && f in counts) counts[f]++;
  }
  return counts;
}

export function chipBadge(n: number | undefined): string | null {
  if (!n || n <= 0) return null;
  return n > 99 ? '99+' : String(n);
}
