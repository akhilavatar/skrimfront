/**
 * Kheti Duniya — what the picture needs for one frame. The screen turns the
 * saved world into a View; the 3D picture (render3d.ts) and the plain 2D one
 * (render2d.ts) only draw it, so neither knows the rules.
 */

/** One bed of a plot, as it should look. */
export interface BedLook {
  /** soil water 0 (dry) to 1 (wet) */
  wet: number;
  tilled: boolean;
  mulch: boolean;
  /** weeds 0 to 1 */
  weeds: number;
  plant: { green: string; ripe: string; height: number; growth: number; health: number; thirsty: boolean } | null;
  pests?: boolean;
}

/** Colours of the land (the village, or a farm you visit in another region). */
export interface Palette {
  sky: [string, string];
  soilDry: string; soilWet: string;
  grass: string; path: string; tree: string; leaf: string;
}

/** A person standing in the village (a teacher, a visitor). */
export interface Person { x: number; y: number; shirt: string; skin: string; head?: string }

export interface View {
  player: { x: number; y: number };
  /** where the player is walking to */
  target: { x: number; y: number } | null;
  /** 1 = full day, 0 = night */
  light: number;
  /** 0 = dry, 1 = heavy rain */
  rain: number;
  /** half the number of tiles across the screen */
  zoom: number;
  /** your plot's 24 beds */
  plot: BedLook[];
  /** the 6 try-it beds */
  trials: BedLook[];
  /** a highlighted plot bed, or -1 */
  selected: number;
  palette: Palette;
  people: Person[];
  /** how full the farm pond is, 0 to 1 */
  pond: number;
}

export interface Renderer {
  draw(v: View): void;
  /** the map tile under a point of the canvas (CSS pixels from its top-left), or null */
  pick(px: number, py: number): { x: number; y: number } | null;
  /** where a point of the map (tile units, height in tiles) shows on the canvas, in CSS pixels */
  project(x: number, y: number, h: number): { px: number; py: number };
  resize(): void;
  dispose(): void;
}

export interface RenderOptions { quality: 'low' | 'medium' | 'high' }

export const VILLAGE: Palette = {
  sky: ['#7dd3fc', '#fde68a'], soilDry: '#b45309', soilWet: '#6b2f12',
  grass: '#84cc16', path: '#d6b98c', tree: '#5b3a1e', leaf: '#3f6212',
};

export const EMPTY_BED: BedLook = { wet: 0.3, tilled: false, mulch: false, weeds: 0, plant: null };

export function hasWebGL(): boolean {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
