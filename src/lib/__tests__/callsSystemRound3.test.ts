import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'https://signal.test', getSignalingUrl: () => 'wss://signal.test' }));

import { getMyStats } from '../userStatsApi';
import { callMemberName, rememberGroupMemberName } from '../groupChatMembership';

describe('Medium round 3: calls and system', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('shares one /user-stats/me request between screens that ask together', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true, pulseScore: 7 }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const [a, b] = await Promise.all([getMyStats(), getMyStats()]);
    expect(a.pulseScore).toBe(7);
    expect(b).toBe(a);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shows names, never raw ids, for people in a call', () => {
    rememberGroupMemberName('call-user-1', 'Meera');
    expect(callMemberName('call-user-1')).toBe('Meera');
    expect(callMemberName('someone-unknown-123')).toBe('Member');
  });
});
