/** What the 3D and 2D pictures of a Sanjeevani mission need for one frame. */
import type { State } from './engine';

/** A short effect: a ring for a big swing or a special move (spin, first aid, flare), dust from a Khokhla that crumbles, a sparkle when someone is safe. */
export interface Fx { kind: 'smash' | 'spin' | 'heal' | 'flare' | 'crumble' | 'hit' | 'safe' | 'crate' | 'join' | 'up' | 'scream' | 'pop' | 'snare' | 'block' | 'burst'; x: number; z: number; at: number }
export interface View { s: State; t: number; fx: Fx[] }
export interface Renderer { render(v: View): void; resize(): void; dispose(): void }
export interface RenderOptions { quality: 'low' | 'medium' | 'high'; size?: { w: number; h: number }; light?: boolean }

/**
 * The camera looks at the district from the front right (it sits at +9 on x
 * and +11 on z from what it looks at). Moving "up" on the screen means moving
 * away from the camera. These turn a joystick or arrow-key direction on the
 * screen into a direction on the map, and a point on the map into a point on
 * the screen (for the 2D picture), so both pictures and every control agree.
 */
const L = Math.hypot(9, 11);
/** the map direction of "right" on the screen */
export const SCREEN_RIGHT = { x: 11 / L, z: -9 / L };
/** the map direction of "up" on the screen */
export const SCREEN_UP = { x: -9 / L, z: -11 / L };
export function screenToMap(mx: number, my: number): { mx: number; mz: number } {
  // my: +1 = down the screen
  return { mx: mx * SCREEN_RIGHT.x - my * SCREEN_UP.x, mz: mx * SCREEN_RIGHT.z - my * SCREEN_UP.z };
}
export function mapToScreen(x: number, z: number): { sx: number; sy: number } {
  return { sx: x * SCREEN_RIGHT.x + z * SCREEN_RIGHT.z, sy: -(x * SCREEN_UP.x + z * SCREEN_UP.z) };
}
