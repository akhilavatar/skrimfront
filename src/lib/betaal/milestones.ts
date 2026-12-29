/**
 * Vikram aur Betaal round 8: streak milestones. At 7, 30, 100 and 365 nights in a row
 * something is added to Betaal's banyan in the scene (bells), and the night you reach one
 * a line says so.
 */
export const MILESTONES = [7, 30, 100, 365] as const;
/** How many milestones a streak (or a best streak) has reached. */
export function milestonesReached(streak: number): number { return MILESTONES.filter((m) => streak >= m).length; }
/** The milestone reached exactly tonight, if any. */
export function milestoneTonight(streak: number): number | null { return (MILESTONES as readonly number[]).includes(streak) ? streak : null; }
/** The next milestone to aim for, or null after 365. */
export function nextMilestone(streak: number): number | null { return MILESTONES.find((m) => m > streak) ?? null; }
