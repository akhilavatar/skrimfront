/** Jyotish Mitra round 32 — built-in texts reach the screens. */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'https://api.test' }));
vi.mock('../../store/authStore', () => ({ useAuthStore: { getState: () => ({ accessToken: 'tok' }) } }));

beforeEach(() => { vi.resetModules(); });

describe('round 32 texts', () => {
  it('keeps a built-in text as a normal text, marked builtIn', async () => {
    const text = { key: 'dosha.grahan', lang: 'en', title: 'Grahan dosha', simple: 'The Sun or Moon is with Rahu or Ketu.', detail: null, tone: null, builtIn: true };
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ success: true, texts: { 'dosha.grahan': text } }), { status: 200, headers: { 'Content-Type': 'application/json' } })));
    const api = await import('../jyotishApi');
    const t = await api.getTexts(['dosha.grahan'], 'en');
    expect(t['dosha.grahan']).toMatchObject({ simple: text.simple, builtIn: true });
  });
});
