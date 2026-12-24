/** What the 3D and 2D pictures of a Dharmakshetra battle need for one frame. */
import type { State } from './engine';

/** A short effect in the arena: a ring for a ground smash or the special move, light rising from a foe who kneels. */
export interface Fx { kind: 'smash' | 'special' | 'defeat' | 'hit' | 'block'; x: number; z: number; at: number }
export interface View { s: State; t: number; fx: Fx[] }
export interface Renderer { render(v: View): void; resize(): void; dispose(): void }
export interface RenderOptions { quality: 'low' | 'medium' | 'high'; size?: { w: number; h: number }; light?: boolean; banner?: [string, string] }
