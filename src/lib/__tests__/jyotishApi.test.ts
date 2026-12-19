/** Jyotish Mitra round 2 — explanations client: caches texts per language and never invents a missing one. */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'https://api.test' }));
vi.mock('../../store/authStore', () => ({ useAuthStore: { getState: () => ({ accessToken: 'tok' }) } }));

class MemStorage { m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, v); } removeItem(k: string) { this.m.delete(k); } }

beforeEach(() => { vi.resetModules(); (globalThis as any).localStorage = new MemStorage(); });

describe('jyotishApi texts', () => {
  it('asks once per language, keeps missing texts missing, and sends the access token', async () => {
    const calls: Array<{ url: string; auth: string }> = [];
    vi.stubGlobal('fetch', async (url: string, init: any) => {
      calls.push({ url, auth: init?.headers?.Authorization });
      const body = { success: true, texts: { 'nakshatra.1': { key: 'nakshatra.1', lang: 'en', title: 'Ashwini', simple: 'Quick to start.', detail: null, tone: null } } };
      return new Response(JSON.stringify(body), { status: 200 });
    });
    const api = await import('../jyotishApi');
    const first = await api.getTexts(['nakshatra.1', 'nakshatra.2'], 'en');
    expect(first['nakshatra.1'].title).toBe('Ashwini');
    expect(first['nakshatra.2']).toBeUndefined();
    await api.getTexts(['nakshatra.1', 'nakshatra.2'], 'en');
    expect(calls).toHaveLength(1);
    expect(calls[0].auth).toBe('Bearer tok');
    await api.getTexts(['nakshatra.1'], 'te');
    expect(calls).toHaveLength(2);
    expect(calls[1].url).toContain('lang=te');
  });

  it('remembers the chosen language', async () => {
    const api = await import('../jyotishApi');
    expect(api.getJyotishLang()).toBe('en');
    api.setJyotishLang('te');
    expect(api.getJyotishLang()).toBe('te');
  });

  it('turns a server refusal into a readable error', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ success: false, error: 'Not found.' }), { status: 404 }));
    const api = await import('../jyotishApi');
    await expect(api.getEditorCatalog('en')).rejects.toMatchObject({ status: 404, message: 'Not found.' });
  });
});
