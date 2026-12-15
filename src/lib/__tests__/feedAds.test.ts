import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("../getSignalingUrl", () => ({ getSignalingHttpUrl: () => "http://signal.test" }));
vi.mock("../../store/authStore", () => ({ useAuthStore: { getState: () => ({ accessToken: "tok" }) } }));

import { adDestinationHref, dismissAd, getFeedAd, markAdViewed, splitFeedAd, type FeedAd } from "../feedAds";

const ad = (over: Partial<FeedAd> = {}): FeedAd => ({
  isAd: true, campaignId: "c1", impressionId: "i1", format: "post", headline: "Hi", ctaText: null,
  goal: "clicks", destinationValue: "https://shop.example/x", creativeUrl: null, contentType: null, contentId: null, ...over,
});

describe("feed ads (PRO-B10)", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true })));
  });

  it("takes the ad out of the feed so it never shows as a post", () => {
    const rest = splitFeedAd<{ id: string }>([{ id: "a" }, ad(), { id: "b" }], "pulse_feed", true);
    expect(rest).toEqual([{ id: "a" }, { id: "b" }]);
    expect(getFeedAd("pulse_feed")?.campaignId).toBe("c1");
  });

  it("keeps the ad from the first page when a later page has none", () => {
    splitFeedAd([ad({ impressionId: "i2" })], "pulse_feed", true);
    splitFeedAd([{ id: "z" }], "pulse_feed", false);
    expect(getFeedAd("pulse_feed")?.impressionId).toBe("i2");
    splitFeedAd([{ id: "z" }], "pulse_feed", true);
    expect(getFeedAd("pulse_feed")).toBeNull();
  });

  it("hides a dismissed ad at once and tells the server", () => {
    const a = ad({ impressionId: "i3" });
    splitFeedAd([a], "spark_stories", true);
    dismissAd("spark_stories", a);
    expect(getFeedAd("spark_stories")).toBeNull();
    expect((fetch as any).mock.calls[0][0]).toBe("http://signal.test/ad-impressions/i3/dismiss");
  });

  it("reports a view only once", () => {
    const a = ad({ impressionId: "i4" });
    markAdViewed(a);
    markAdViewed(a);
    expect((fetch as any).mock.calls.filter((c: any[]) => String(c[0]).endsWith("/i4/viewed"))).toHaveLength(1);
  });

  it("only opens safe destinations", () => {
    expect(adDestinationHref(ad())).toBe("https://shop.example/x");
    expect(adDestinationHref(ad({ destinationValue: "javascript:alert(1)" }))).toBeNull();
    expect(adDestinationHref(ad({ goal: "calls", destinationValue: "+91 98765 43210" }))).toBe("tel:+919876543210");
    expect(adDestinationHref(ad({ goal: "whatsapp", destinationValue: "+91 98765 43210" }))).toBe("https://wa.me/919876543210");
    expect(adDestinationHref(ad({ destinationValue: null }))).toBeNull();
  });
});
