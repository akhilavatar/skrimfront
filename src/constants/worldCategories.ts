// One place for World category names + emojis (the page used to show 🎮
// for every category).
export const WORLD_CATEGORY_META: Record<string, { label: string; emoji: string }> = {
  gaming: { label: "Gaming", emoji: "🎮" },
  music: { label: "Music", emoji: "🎵" },
  art: { label: "Art & Design", emoji: "🎨" },
  tech: { label: "Technology", emoji: "💻" },
  fitness: { label: "Fitness", emoji: "🏋️" },
  learning: { label: "Learning", emoji: "📚" },
  food: { label: "Food & Culture", emoji: "🍕" },
  travel: { label: "Travel", emoji: "✈️" },
  business: { label: "Business", emoji: "💼" },
  lifestyle: { label: "Lifestyle", emoji: "☕" },
  movies: { label: "Movies", emoji: "🎬" },
  nature: { label: "Nature", emoji: "🌿" },
  science: { label: "Science", emoji: "🔬" },
  spirituality: { label: "Spirituality", emoji: "🪔" },
};

/**
 * Medium round 7 (WLD-B13): the one list of World categories, used by the
 * Worlds home tiles, the category page, search and the create flow, so a
 * World made in any category always has a page and a search filter.
 * `atmosphere` names a colour pair in each screen's preset list.
 */
export const WORLD_CATEGORIES: { id: string; label: string; emoji: string; atmosphere: string }[] = [
  { id: "gaming", label: "Gaming", emoji: "🎮", atmosphere: "nebula" },
  { id: "music", label: "Music", emoji: "🎵", atmosphere: "solar" },
  { id: "art", label: "Art", emoji: "🎨", atmosphere: "ocean" },
  { id: "tech", label: "Tech", emoji: "💻", atmosphere: "slate" },
  { id: "fitness", label: "Fitness", emoji: "🏋️", atmosphere: "crimson" },
  { id: "learning", label: "Learning", emoji: "📚", atmosphere: "midnight" },
  { id: "food", label: "Food", emoji: "🍕", atmosphere: "rose" },
  { id: "travel", label: "Travel", emoji: "✈️", atmosphere: "forest" },
  { id: "movies", label: "Movies", emoji: "🎬", atmosphere: "midnight" },
  { id: "business", label: "Business", emoji: "💼", atmosphere: "solar" },
  { id: "lifestyle", label: "Lifestyle", emoji: "☕", atmosphere: "rose" },
  { id: "nature", label: "Nature", emoji: "🌿", atmosphere: "forest" },
  { id: "science", label: "Science", emoji: "🔬", atmosphere: "ocean" },
  { id: "spirituality", label: "Spirituality", emoji: "🪔", atmosphere: "solar" },
];

export function worldCategoryMeta(category: string | null | undefined): { label: string; emoji: string } | null {
  if (!category) return null;
  const key = category.toLowerCase().trim();
  if (WORLD_CATEGORY_META[key]) return WORLD_CATEGORY_META[key];
  const byLabel = Object.values(WORLD_CATEGORY_META).find((m) => m.label.toLowerCase() === key || m.label.toLowerCase().startsWith(key));
  return byLabel ?? { label: category, emoji: "🌐" };
}

/** ₹ from paise, no decimals when whole. */
export function formatRupees(paise: number | null | undefined): string {
  const r = (paise ?? 0) / 100;
  return `₹${Number.isInteger(r) ? r.toLocaleString("en-IN") : r.toFixed(2)}`;
}

/** 950 -> "950", 1500 -> "1.5k", 2000 -> "2k" (never "0.0k"). */
export function formatCount(n: number): string {
  if (n < 1000) return String(n);
  if (n < 1_000_000) return `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1).replace(/\.0$/, "")}k`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
}

/** Does this World belong to that category? Worlds save the id ("gaming"); older ones may have the label. */
export function worldInCategory(worldCategory: string | null | undefined, cat: { id: string; label: string }): boolean {
  const c = String(worldCategory || "").toLowerCase().trim();
  return c !== "" && (c === cat.id.toLowerCase() || c === cat.label.toLowerCase());
}
