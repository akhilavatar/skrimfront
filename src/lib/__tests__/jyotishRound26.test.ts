/** Jyotish Mitra round 26 — the rule settings list. */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'https://api.test' }));
vi.mock('../../store/authStore', () => ({ useAuthStore: { getState: () => ({ accessToken: 'tok' }) } }));

beforeEach(() => { vi.resetModules(); });

describe('round 26 rules', () => {
  it('asks the server for the rules in use', async () => {
    const rules = [{ id: 'manglik', label: 'Manglik (Mars) dosha', env: 'JYOTISH_RULE_MANGLIK', default: 'popular', inUse: 'popular', choices: [{ value: 'popular', label: 'Popular' }] }];
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true, rules }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const api = await import('../jyotishApi');
    const r = await api.getRules();
    expect(r.rules[0].inUse).toBe('popular');
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toBe('https://api.test/jyotish/rules');
  });
});
