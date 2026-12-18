/**
 * Round 1 (CON-I13): the line under a group's name, e.g.
 * "Priya, Ravi, Anu +3" instead of only "6 members".
 */
export function groupMembersLine(names: string[], total: number, maxNames = 3): string {
  const clean = names.map((n) => (n || '').trim().split(/\s+/)[0]).filter(Boolean);
  const count = Math.max(total, clean.length);
  if (clean.length === 0) return count ? `${count} ${count === 1 ? 'member' : 'members'}` : '';
  const shown = clean.slice(0, maxNames);
  const rest = count - shown.length;
  return shown.join(', ') + (rest > 0 ? ` +${rest}` : '');
}
