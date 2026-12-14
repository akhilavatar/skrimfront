/**
 * One place for editing and deleting your own Pulse posts, used by the
 * Pulse feed's "..." menu and by the Identity (profile) screen.
 *
 * A post published from this device exists twice: the copy saved on the
 * device (IndexedDB 'pulses', with its own local id and a `serverPostId`)
 * and the real server copy (id === serverPostId). Every screen may hold
 * either one, so these helpers always act on BOTH ids — otherwise deleting
 * the server copy left the device copy behind and the post "came back".
 */
import { deleteRecord, getAllRecords, saveRecord } from './services/mediaStorage';
import { deletePost as deletePostReal, updatePost as updatePostReal, PulseContentApiError } from './pulseContentApi';

const DELETED_KEY = 'skrimchat_deleted_post_ids';
const EDITED_KEY = 'skrimchat_edited_post_texts';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Every id this post is known by (local id and/or server id). */
export function pulsePostIds(post: any): string[] {
  const ids = [post?.id, post?.serverPostId].filter((x): x is string => typeof x === 'string' && x.length > 0);
  return Array.from(new Set(ids));
}

/** The server id for this post, if it was ever saved to the server. */
export function serverIdOf(post: any): string | null {
  if (post?.serverPostId) return String(post.serverPostId);
  if (typeof post?.id === 'string' && UUID_RE.test(post.id)) return post.id;
  return null;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '');
    return (v ?? fallback) as T;
  } catch {
    return fallback;
  }
}

/** The set of post ids deleted on this device (local or server ids). */
export function readDeletedPostIds(): Set<string> {
  const arr = readJson<string[]>(DELETED_KEY, []);
  return new Set(Array.isArray(arr) ? arr : []);
}

/** True if this post (by either of its ids) has been deleted. */
export function isPulsePostDeleted(post: any, deleted: Set<string> = readDeletedPostIds()): boolean {
  return pulsePostIds(post).some((id) => deleted.has(id));
}

function notifyChanged(): void {
  window.dispatchEvent(new Event('skrimchat_custom_posts_updated'));
  window.dispatchEvent(new Event('skrimchat_post_deleted'));
}

/**
 * Deletes a post on the server and on this device. The server is asked
 * first; if it refuses (anything other than "already gone"), nothing is
 * removed locally and the error is thrown so the screen can say so.
 */
export async function deletePulsePostEverywhere(post: any): Promise<void> {
  const serverId = serverIdOf(post);
  if (serverId) {
    try {
      await deletePostReal(serverId);
    } catch (err) {
      const alreadyGone = err instanceof PulseContentApiError && /not found|404/i.test(err.message);
      if (!alreadyGone) throw err;
    }
  }

  const ids = new Set(pulsePostIds(post));
  const deleted = readDeletedPostIds();
  ids.forEach((id) => deleted.add(id));
  try {
    localStorage.setItem(DELETED_KEY, JSON.stringify(Array.from(deleted)));
  } catch {
    /* storage full — the server delete still happened */
  }

  try {
    const local = await getAllRecords('pulses');
    for (const rec of local) {
      if (ids.has(rec.id) || (rec.serverPostId && ids.has(rec.serverPostId))) {
        await deleteRecord('pulses', rec.id);
      }
    }
  } catch (e) {
    console.warn('Could not remove the device copy of the post:', e);
  }

  notifyChanged();
}

/**
 * Changes a post's text on the server and on this device, so the edit is
 * what everyone sees. Throws (and changes nothing) if the server refuses.
 */
export async function editPulsePostEverywhere(post: any, newText: string): Promise<void> {
  const text = newText.trim();
  const serverId = serverIdOf(post);
  if (serverId) await updatePostReal(serverId, text);

  const ids = new Set(pulsePostIds(post));
  const edited = readJson<Record<string, string>>(EDITED_KEY, {});
  ids.forEach((id) => (edited[id] = text));
  try {
    localStorage.setItem(EDITED_KEY, JSON.stringify(edited));
  } catch {
    /* ignore */
  }

  try {
    const local = await getAllRecords('pulses');
    for (const rec of local) {
      if (ids.has(rec.id) || (rec.serverPostId && ids.has(rec.serverPostId))) {
        await saveRecord('pulses', { ...rec, text, caption: text });
      }
    }
  } catch (e) {
    console.warn('Could not update the device copy of the post:', e);
  }

  notifyChanged();
}
