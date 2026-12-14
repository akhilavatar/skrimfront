import { describe, expect, it } from "vitest";
import { EARNINGS_DATA, TIPS_CONFIG, PREMIUM_CONFIG, USER_CONTENT } from "../mock/monetizationMockData";

describe("creator screens show no made-up numbers or people", () => {
  it("no fake payouts, tippers, premium sales or sample posts", () => {
    expect(EARNINGS_DATA.payout.nextDate).toBe("");
    expect(EARNINGS_DATA.payout.upiId).toBe("");
    expect(EARNINGS_DATA.payoutHistory).toEqual([]);
    expect(TIPS_CONFIG.topTippers).toEqual([]);
    expect(TIPS_CONFIG.recentTips).toEqual([]);
    expect(TIPS_CONFIG.monthEarned).toBe(0);
    expect(PREMIUM_CONFIG.content).toEqual([]);
    expect(PREMIUM_CONFIG.monthEarned).toBe(0);
    expect(USER_CONTENT).toEqual([]); // filled with your real posts by loadMyContent()
  });
});
