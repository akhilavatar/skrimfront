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
  termsCountrySource,
  NO_COUNTRY_SECTION,
} from "../services/TermsAgreementService";
import { TERMS_SUMMARY } from "../settings/termsSummary";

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

  it("works out the country without asking any outside service (VYA-B13)", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const svc = new (termsAgreementService.constructor as any)();
    const geo = await svc.getUserLocation();
    expect(typeof geo.countryCode).toBe("string");
    expect(geo.countryCode.length).toBe(2);
    expect(geo.ip).toBe("");
    expect(fetchSpy).not.toHaveBeenCalled();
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

  it("says plainly when a country has no section of its own", () => {
    const law = termsAgreementService.getPrimaryRegulation("AE");
    expect(law.regulation).toBe(NO_COUNTRY_SECTION);
    expect(law.regulation).not.toMatch(/WIPO|UN Guidelines/);
  });

  it("says where the country came from", () => {
    expect(termsCountrySource("GB", "Asia/Kolkata", "hi-IN")).toBe("chosen");
    expect(termsCountrySource(null, "Asia/Kolkata", "en-US")).toBe("timezone");
    expect(termsCountrySource(null, "Nowhere/Else", "en-GB")).toBe("language");
    expect(termsCountrySource(null, "", "")).toBe("default");
  });

  it("short version uses line icon names, not emoji, and mentions reports", () => {
    for (const line of TERMS_SUMMARY) expect(line.icon).toMatch(/^[a-z]+$/);
    const chats = TERMS_SUMMARY.find((l) => l.title === "Your chats are private");
    expect(chats?.text).toContain("unless you report a message");
  });
});
