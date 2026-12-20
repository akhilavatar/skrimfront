/** Jyotish Mitra round 28 — regional solar date labels. */
import { describe, it, expect, vi } from 'vitest';

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'https://api.test' }));
vi.mock('../../store/authStore', () => ({ useAuthStore: { getState: () => ({ accessToken: 'tok' }) } }));

describe('round 28 solar dates', () => {
  it('writes the month, day and year the way each region counts it', async () => {
    const api = await import('../jyotishApi');
    expect(api.formatSolarDate({ region: 'tamil', monthIndex: 0, month: 'Chithirai', day: 1, monthStart: '2024-04-14', year: { era: 'Tamil year', number: null, name: 'Krodhi' } })).toBe('Chithirai 1, Krodhi');
    expect(api.formatSolarDate({ region: 'malayalam', monthIndex: 4, month: 'Chingam', day: 1, monthStart: '2024-08-17', year: { era: 'Kollam', number: 1200, name: null } })).toBe('Chingam 1, Kollam 1200');
    expect(api.formatSolarDate({ region: 'odia', monthIndex: 0, month: 'Baisakha', day: 3, monthStart: '2024-04-13', year: null })).toBe('Baisakha 3');
  });
});
