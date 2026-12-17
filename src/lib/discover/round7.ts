// Improvements round 7 (Discover): helpers for search, Top Creators and the
// Follow preview.

export const RECENT_SEARCH_MAX = 8;

/** Add a search to the front of the recents (no repeats, at most 8). Too-short searches are skipped. */
export function addRecentSearch(list: string[], query: string, max = RECENT_SEARCH_MAX): string[] {
  const q = String(query || '').trim().toLowerCase();
  if (q.length < 2) return list.slice(0, max);
  return [q, ...list.filter((x) => x !== q)].slice(0, max);
}

/** "People 12", "Vibes 50+" — a tab label with its count (no count while empty or searching). */
export function tabWithCount(label: string, count: number | null, cap = 50): string {
  if (count == null || count <= 0) return label;
  return `${label} ${count >= cap ? `${cap}+` : count}`;
}

export type CreatorChip = 'top' | 'near' | 'language' | 'new' | 'following';
export const CREATOR_CHIPS: { id: CreatorChip; label: string }[] = [
  { id: 'top', label: 'Top' },
  { id: 'near', label: 'Near me' },
  { id: 'language', label: 'My language' },
  { id: 'new', label: 'New this week' },
  { id: 'following', label: 'Following' },
];

/** What to say when a chip has nobody yet. */
export function emptyChipText(chip: CreatorChip, languageName = 'your language'): { title: string; message: string } {
  switch (chip) {
    case 'near': return { title: 'Nobody near you yet', message: 'Add your city in your profile (Edit profile, Location) to see creators from your city.' };
    case 'language': return { title: `No ${languageName} creators yet`, message: `Creators show here once they post Vibes in ${languageName}.` };
    case 'new': return { title: 'No new creators this week', message: 'People who joined in the last 7 days show up here.' };
    case 'following': return { title: "You don't follow anyone yet", message: 'Follow creators and they show up here.' };
    default: return { title: 'Creators will appear here', message: 'As people post and gain followers, the most-followed creators show up here.' };
  }
}

/** "1 post" / "12 posts" for a trending hashtag. */
export function postsLabel(n: number): string {
  return `${n} ${n === 1 ? 'post' : 'posts'}`;
}
