// Improvements round 4 (CON-I21): the running score between you and this
// friend, from the game results in the chat ("You 3 – 2 Ravi").
export interface ChallengeTally { me: number; them: number; ties: number }

export function challengeTally(messages: { type?: string; winnerId?: string; challengeId?: string; id?: string }[]): ChallengeTally {
  const seen = new Set<string>();
  const t: ChallengeTally = { me: 0, them: 0, ties: 0 };
  for (const m of messages) {
    if (m.type !== 'challenge_result') continue;
    const key = m.challengeId || m.id || '';
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);
    if (m.winnerId === 'me') t.me += 1;
    else if (m.winnerId === 'them') t.them += 1;
    else if (m.winnerId === 'tie') t.ties += 1;
  }
  return t;
}

export function tallyText(t: ChallengeTally, friendName: string): string {
  const name = friendName.split(' ')[0] || 'Friend';
  const base = `You ${t.me} – ${t.them} ${name}`;
  return t.ties ? `${base} · ${t.ties} tie${t.ties === 1 ? '' : 's'}` : base;
}
