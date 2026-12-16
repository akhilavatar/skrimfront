import { describe, it, expect, vi, beforeEach } from 'vitest';

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => { store.set(k, String(v)); },
  removeItem: (k: string) => { store.delete(k); },
  clear: () => store.clear(),
};
(globalThis as any).window = (globalThis as any).window || { dispatchEvent: () => true };

vi.mock('../conversationsApi', () => ({
  listCallBookmarksApi: vi.fn(async () => { throw new Error('offline'); }),
  saveCallBookmarkApi: vi.fn(async () => { throw new Error('offline'); }),
  deleteCallBookmarkApi: vi.fn(async () => { throw new Error('offline'); }),
}));

import { groupRejoinedAt } from '../groupRejoin';
import { groupAvatar } from '../groupAvatar';
import { useCallBookmarksStore } from '../../store/callBookmarksStore';

describe('Low round 3 (groups and calls)', () => {
  beforeEach(() => store.clear());

  it('CON-B97: after leaving and being added back, only newer history shows', () => {
    const me = 'u-me';
    const msgs = [
      { type: 'system', notice: 'added', noticeTarget: me, createdAt: 100 },
      { type: 'system', notice: 'left', noticeActor: me, createdAt: 200 },
      { type: 'system', notice: 'added', noticeTarget: me, createdAt: 300 },
    ];
    expect(groupRejoinedAt(msgs, me)).toBe(300);
    expect(groupRejoinedAt(msgs.slice(0, 1), me)).toBe(0);
    expect(groupRejoinedAt([{ type: 'system', notice: 'removed', noticeTarget: 'other', createdAt: 5 }, ...msgs.slice(2)], me)).toBe(0);
  });

  it('CON-B85: one group picture in the list, header and Group Info', () => {
    expect(groupAvatar('gconv-1')).toContain('shapes/svg?seed=gconv-1');
    expect(groupAvatar('gconv-1', 'javascript:alert(1)')).toContain('shapes/svg');
  });

  it('CALL-B15: a failed save says so and keeps no phone-only copy', async () => {
    const ok = await useCallBookmarksStore.getState().addBookmark({ contactId: 'u1', contactName: 'Asha', type: 'audio', isGroupCall: false, durationAtBookmark: 5 } as any);
    expect(ok).toBe(false);
    expect(useCallBookmarksStore.getState().error).toMatch(/Couldn't save/);
    expect(store.get('skrimchat_call_bookmarks')).toBeUndefined();
  });
});
