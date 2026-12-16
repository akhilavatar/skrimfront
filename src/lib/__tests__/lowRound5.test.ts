// Low round 5 (Worlds and Vyapora): nukta-free category search (VYA-B11),
// the saved area keeps a valid PIN code (VYA-B05), offline errors are plain
// words (VYA-B07).
import { describe, expect, it, vi, beforeEach } from 'vitest';

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => { store.set(k, String(v)); },
  removeItem: (k: string) => { store.delete(k); },
};

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'http://test.local' }));

describe('low round 5', () => {
  beforeEach(() => { store.clear(); vi.restoreAllMocks(); });

  it('compares category names without the Hindi nukta', async () => {
    const { normSearch } = await import('../vyaporaApi');
    expect(normSearch('सब्ज़ियाँ').includes(normSearch('सब्जि'))).toBe(true);
    expect(normSearch('  Tomato ')).toBe('tomato');
  });

  it('keeps a valid PIN code with the area and drops a bad one', async () => {
    const { saveArea, loadArea } = await import('../../components/vyapora/ui');
    saveArea({ state: 'Telangana', district: 'Hyderabad', pincode: '500001' });
    expect(loadArea()).toEqual({ state: 'Telangana', district: 'Hyderabad', pincode: '500001' });
    saveArea({ state: 'Telangana', district: 'Hyderabad', pincode: '012345' });
    expect(loadArea().pincode).toBeUndefined();
  });

  it('turns a dropped connection into plain words', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    const { getCatalog } = await import('../vyaporaApi');
    await expect(getCatalog()).rejects.toThrow(/offline or the connection dropped/);
    vi.unstubAllGlobals();
  });
});
