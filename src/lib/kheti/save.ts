/**
 * Kheti Duniya — where your world is kept: on this phone, and on the server as
 * the kheti_world save (level 1), so it follows you to another phone. The
 * newer of the two wins.
 */
import { levelSave } from '../levelSave';
import { normalize, newWorld, type WorldState } from './state';
import { walkable } from './map';

const store = levelSave<WorldState>('kheti_world', 'kheti_world_v1');

/** Your world (server or this phone, whichever is newer), or a new one. */
export async function loadWorld(now = Date.now()): Promise<WorldState> {
  const got = await store.load();
  const w = got ? normalize(got.state, now) : newWorld(now);
  if (!walkable(w.pos.x, w.pos.y)) w.pos = newWorld(now).pos;
  return w;
}

/** Save on this phone now, and on the server at most every few seconds (or `now`). */
export function saveWorld(w: WorldState, now = false): void {
  store.save(1, w, now);
}

/** What is on this phone, before the server answers. */
export function localWorld(): WorldState | null {
  const l = store.local();
  return l ? normalize(l.state) : null;
}
