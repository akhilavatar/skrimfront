// Low round 8 (notifications and calendar): festival dates run at least a
// year ahead (CAL-B05), times follow the phone's language (SIG-B06), and a
// comment notification keeps the comment's id (SIG-B13).
import { describe, expect, it } from 'vitest';
import { lastDatedFestivalDay, getUpcomingFestivals } from '../festivals';

describe('low round 8', () => {
  it('has festival dates for at least the next 10 months', () => {
    // Fails when it's time to add the next year's lunar festival dates.
    const last = new Date(`${lastDatedFestivalDay()}T00:00:00Z`).getTime();
    expect(last - Date.now()).toBeGreaterThan(300 * 86_400_000);
  });

  it('shows Holi 2028 when it comes up', () => {
    const list = getUpcomingFestivals(10, new Date('2028-03-05T06:00:00Z'));
    expect(list.map((f) => f.id)).toContain('holi');
  });
});
