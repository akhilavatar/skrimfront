/**
 * Low round 3 (CON-B97): the time you were last added back to a group after
 * leaving or being removed, from the membership notices; 0 if you never left.
 */
export function groupRejoinedAt(messages: Array<{ type?: string; notice?: string; noticeActor?: string | null; noticeTarget?: string | null; createdAt?: unknown }>, myUserId: string | null | undefined): number {
  if (!myUserId) return 0;
  const notices = messages
    .filter(m => m.type === 'system' && typeof m.createdAt === 'number' && m.notice)
    .sort((a, b) => (a.createdAt as number) - (b.createdAt as number));
  let wasOut = false;
  let rejoinAt = 0;
  for (const n of notices) {
    const leftMe = (n.notice === 'left' && n.noticeActor === myUserId) || (n.notice === 'removed' && n.noticeTarget === myUserId);
    if (leftMe) { wasOut = true; continue; }
    if (wasOut && n.notice === 'added' && n.noticeTarget === myUserId) { rejoinAt = n.createdAt as number; wasOut = false; }
  }
  return rejoinAt;
}
