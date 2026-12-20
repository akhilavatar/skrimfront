/** Jyotish Mitra round 21 — Nakshatra signs and the device position helper. */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'https://api.test' }));
vi.mock('../../store/authStore', () => ({ useAuthStore: { getState: () => ({ accessToken: 'tok' }) } }));

beforeEach(() => { vi.resetModules(); });

describe('round 21 helpers', () => {
  it('9 of the 27 Nakshatras cross into a second sign', async () => {
    const api = await import('../jyotishApi');
    const two = Array.from({ length: 27 }, (_, i) => api.signsOfNakshatra(i + 1)).filter((s) => s.length === 2);
    expect(two).toHaveLength(9);
    expect(api.signsOfNakshatra(1)).toEqual([1]);
    expect(api.signsOfNakshatra(3)).toEqual([1, 2]); // Krittika: Mesha and Vrishabha
    expect(api.signsOfNakshatra(27)).toEqual([12]);
  });

  it('rounds the device position to two decimals', async () => {
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: (ok: (p: unknown) => void) => ok({ coords: { latitude: 17.38512, longitude: 78.48667 } }) } });
    const api = await import('../jyotishApi');
    await expect(api.devicePosition()).resolves.toEqual({ latitude: 17.39, longitude: 78.49 });
  });

  it('explains a refused location permission', async () => {
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: (_ok: unknown, bad: (e: unknown) => void) => bad({ code: 1 }) } });
    const api = await import('../jyotishApi');
    await expect(api.devicePosition()).rejects.toThrow(/permission is off/i);
  });
});
