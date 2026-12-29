import { describe, expect, it } from 'vitest';
import { milestonesReached, milestoneTonight, nextMilestone } from './milestones';

describe('Vikram aur Betaal streak milestones', () => {
  it('counts 7, 30, 100 and 365 nights', () => {
    expect(milestonesReached(6)).toBe(0);
    expect(milestonesReached(7)).toBe(1);
    expect(milestonesReached(400)).toBe(4);
    expect(milestoneTonight(30)).toBe(30);
    expect(milestoneTonight(31)).toBe(null);
    expect(nextMilestone(8)).toBe(30);
    expect(nextMilestone(365)).toBe(null);
  });
});
