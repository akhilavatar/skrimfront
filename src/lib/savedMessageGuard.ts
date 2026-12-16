/**
 * TRM-B24: a chat history saved on this device can hold a broken message
 * (for example a poll with no options, or a location with no place). Rendering
 * it crashed the whole chat every time it opened, and reloading couldn't help
 * because the bad data stayed. Saved messages go through this check first:
 * broken ones are dropped so the rest of the chat still opens.
 */
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export function isUsableSavedMessage(m: unknown): boolean {
  if (!isObj(m)) return false;
  if (typeof m.id !== 'string' && typeof m.id !== 'number') return false;
  if (typeof m.sender !== 'string') return false;
  switch (m.type) {
    case 'poll': {
      const p = m.poll;
      return isObj(p) && typeof p.question === 'string' && Array.isArray(p.options)
        && p.options.every((o) => isObj(o) && typeof o.text === 'string');
    }
    case 'location': {
      const l = m.location;
      return isObj(l) && (typeof l.name === 'string' || (typeof l.lat === 'number' && typeof l.lon === 'number'));
    }
    case 'contact_share': {
      const c = m.contact;
      return isObj(c) && (typeof c.displayName === 'string' || typeof c.handle === 'string');
    }
    default:
      return true;
  }
}

/** Fills harmless gaps (a poll option with no vote list) so the screen can draw it. */
function repair<T>(m: T): T {
  const r = m as unknown as Record<string, any>;
  if (r.type === 'poll' && r.poll.options.some((o: any) => !Array.isArray(o.votes))) {
    return { ...r, poll: { ...r.poll, options: r.poll.options.map((o: any) => (Array.isArray(o.votes) ? o : { ...o, votes: [] })) } } as unknown as T;
  }
  return m;
}

export function dropBrokenSavedMessages<T>(list: T[]): T[] {
  if (!Array.isArray(list)) return [];
  return list.filter(isUsableSavedMessage).map(repair);
}
