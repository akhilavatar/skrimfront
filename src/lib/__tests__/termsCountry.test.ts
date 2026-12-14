import { afterEach, describe, expect, it, vi } from "vitest";

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
};

import {
  countryFromLocale,
  countryFromTimeZone,
  termsAgreementService,
} from "../services/TermsAgreementService";

describe("Terms country and law (fix round 5)", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    store.clear();
  });

  it("never reads a script subtag like Hans as a country", () => {
    expect(countryFromLocale("zh-Hans")).toBe("CN");
    expect(countryFromLocale("zh-Hans-TW")).toBe("TW");
    expect(countryFromLocale("en-GB")).toBe("GB");
    expect(countryFromLocale("ja")).toBe("JP");
  });

  it("uses the time zone as a fallback", () => {
    expect(countryFromTimeZone("Asia/Kolkata")).toBe("IN");
    expect(countryFromTimeZone("Asia/Tokyo")).toBe("JP");
    expect(countryFromTimeZone("Nowhere/Else")).toBeNull();
  });

  it("gives Japan its own law (APPI)", () => {
    expect(termsAgreementService.getPrimaryRegulation("JP").code).toBe("jp_appi");
  });

  it("finishes even when both location lookups hang", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    const svc = new (termsAgreementService.constructor as any)();
    const pending = svc.getUserLocation();
    await vi.advanceTimersByTimeAsync(9000);
    const geo = await pending;
    expect(typeof geo.countryCode).toBe("string");
    expect(geo.countryCode.length).toBe(2);
  });

  it("uses the country the person picked over the detected one", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ ip: "1.2.3.4", country_code: "IN", country_name: "India" }) })));
    const svc = new (termsAgreementService.constructor as any)();
    svc.setChosenCountry("GB");
    const terms = await svc.generateLocalizedTerms();
    expect(terms.jurisdictionCode).toBe("eu_gdpr");
    expect(terms.introduction).toContain("United Kingdom");
    expect(terms.introduction).not.toContain("1.2.3.4");
  });
});
