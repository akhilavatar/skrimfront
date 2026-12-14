/**
 * src/constants/worldAtmospheres.ts
 *
 * Phase 13 (item 5) — canonical World branding presets. Previously this
 * "atmosphere id -> colors" mapping was duplicated in two places that had
 * drifted apart: WorldDetailScreen.tsx's PRESET_ATMOSPHERES (what a World
 * actually renders with today) and CommunityCreateFlow.tsx's ATMOSPHERES
 * (the creation-flow picker's preview swatches) used the same 8 ids but
 * different hex values for 5 of them. This file is the single source of
 * truth going forward; both call sites now import from here. Values below
 * are WorldDetailScreen's, since that's what's actually live for every
 * existing World — consolidating did not change any currently-rendered
 * World's appearance.
 */

export interface WorldAtmosphere {
  id: string;
  name: string;
  colors: [string, string];
}

export const WORLD_ATMOSPHERES: WorldAtmosphere[] = [
  { id: "nebula", name: "Nebula", colors: ["#7B2FF7", "#B026FF"] },
  { id: "solar", name: "Solar", colors: ["#FF6B00", "#FFB800"] },
  { id: "ocean", name: "Ocean", colors: ["#0891B2", "#06B6D4"] },
  { id: "forest", name: "Forest", colors: ["#059669", "#10B981"] },
  { id: "crimson", name: "Crimson", colors: ["#DC2626", "#F87171"] },
  { id: "midnight", name: "Midnight", colors: ["#1E1B4B", "#4338CA"] },
  { id: "rose", name: "Rose", colors: ["#BE185D", "#EC4899"] },
  { id: "slate", name: "Slate", colors: ["#334155", "#64748B"] },
];

export const WORLD_ATMOSPHERES_MAP: Record<string, [string, string]> =
  WORLD_ATMOSPHERES.reduce((acc, atm) => {
    acc[atm.id] = atm.colors;
    return acc;
  }, {} as Record<string, [string, string]>);
