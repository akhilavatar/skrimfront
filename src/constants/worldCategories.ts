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
};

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
