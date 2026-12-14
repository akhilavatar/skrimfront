/**
 * SkrimChat Master Color System
 * These are mapped into standard Tailwind CSS variables in index.css.
 */
export const COLORS = {
  primary: {
    neonPurple: "#B026FF",
    neonBlue: "#00F0FF",
    neonPurpleGradient: "#7B2FF7",
    neonPink: "#FF2D87",
  },
  background: {
    dark: "#0A0A0A",
    surface: "#141414",
    glass: "#1F1F1F",
    // Additional near-black surface shades in real, repeated use across
    // sheets/modals/cards. These are visually close but NOT identical to
    // each other or to the three above — kept distinct rather than merged,
    // since collapsing them would change rendered output. See CLAUDE.md /
    // the theme-refactor summary for a flagged note on this cluster.
    surfaceDeep1: "#1A1A24",
    surfaceDeep2: "#111115",
    surfaceDeep3: "#151520",
    surfaceDeep4: "#080810",
    surfaceDeep5: "#05050A",
    surfaceDeep6: "#1A1A1A",
  },
  text: {
    primary: "#FFFFFF",
    secondary: "#A0A0A0",
    dim: "#666666",
    // Two distinct greys in real repeated use for muted/secondary text,
    // close to `secondary` above but not identical — see flagged note.
    muted: "#888899",
    grey400: "#9CA3AF",
  },
  accent: {
    success: "#00E676",
    danger: "#FF3D00",
    warning: "#FFEA00",
  },
  // Semantic colors actually in widespread real use (distinct from the
  // little-used `accent` set above, which mostly only appears here and in
  // a couple of consumers) — see flagged drift note in the refactor summary.
  semantic: {
    error: "#EF4444",
    warning: "#F59E0B",
    success: "#22C55E",
    successAlt: "#10B981",
    info: "#3B82F6",
  },
  // Veil (secret/encrypted chat) sub-feature's own consistent brand accent.
  veil: {
    green: "#00FF64",
  },
  // Monetization / premium "gold" gradient pair, distinct from the generic
  // `gold` below.
  premium: {
    gold: "#D4AF37",
    goldLight: "#F3E5AB",
  },
  gold: "#FFD700",
} as const;
