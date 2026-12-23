export interface GeolocationData {
  ip: string;
  countryCode: string;
  countryName: string;
  city: string;
  region: string;
  timezone: string;
}

export interface DynamicTermsContent {
  jurisdictionCode: string;
  jurisdictionLabel: string;
  primaryRegulation: string;
  effectiveDate: string;
  introduction: string;
  generalTerms: Array<{ title: string; body: string }>;
  copyrightPolicy: Array<{ title: string; body: string }>;
  privacyPolicy: Array<{ title: string; body: string }>;
  regionalAddendum: { title: string; body: string; code: string };
  dynamicStamp: string;
}

/** The country the person picked for their Terms; kept on the device (TRM-B03). */
export const TERMS_COUNTRY_KEY = "skrimchat_terms_country";
/** Must match the server's CURRENT_TERMS_VERSION (accountSettingsService.ts). */
export const TERMS_VERSION = "2026-12-15";

/** Time zones that point clearly to one country. */
const TIMEZONE_COUNTRY: Record<string, string> = {
  "Asia/Kolkata": "IN", "Asia/Calcutta": "IN",
  "Asia/Tokyo": "JP", "Asia/Shanghai": "CN", "Asia/Hong_Kong": "HK", "Asia/Singapore": "SG",
  "Asia/Dubai": "AE", "Asia/Karachi": "PK", "Asia/Dhaka": "BD", "Asia/Kathmandu": "NP",
  "Asia/Colombo": "LK", "Asia/Seoul": "KR", "Asia/Jakarta": "ID", "Asia/Manila": "PH",
  "Asia/Riyadh": "SA", "Asia/Bangkok": "TH", "Asia/Kuala_Lumpur": "MY",
  "Europe/London": "GB", "Europe/Dublin": "IE", "Europe/Paris": "FR", "Europe/Berlin": "DE",
  "Europe/Madrid": "ES", "Europe/Rome": "IT", "Europe/Amsterdam": "NL", "Europe/Brussels": "BE",
  "Europe/Lisbon": "PT", "Europe/Stockholm": "SE", "Europe/Oslo": "NO", "Europe/Copenhagen": "DK",
  "Europe/Helsinki": "FI", "Europe/Warsaw": "PL", "Europe/Vienna": "AT", "Europe/Zurich": "CH",
  "Europe/Athens": "GR", "Europe/Prague": "CZ", "Europe/Budapest": "HU", "Europe/Bucharest": "RO",
  "America/New_York": "US", "America/Chicago": "US", "America/Denver": "US", "America/Phoenix": "US",
  "America/Los_Angeles": "US", "America/Anchorage": "US", "Pacific/Honolulu": "US", "America/Detroit": "US",
  "America/Toronto": "CA", "America/Vancouver": "CA", "America/Edmonton": "CA", "America/Winnipeg": "CA",
  "America/Halifax": "CA", "America/St_Johns": "CA", "America/Regina": "CA",
  "America/Sao_Paulo": "BR", "America/Mexico_City": "MX", "America/Argentina/Buenos_Aires": "AR",
  "America/Bogota": "CO", "America/Lima": "PE", "America/Santiago": "CL",
  "Australia/Sydney": "AU", "Australia/Melbourne": "AU", "Australia/Brisbane": "AU",
  "Australia/Perth": "AU", "Australia/Adelaide": "AU", "Australia/Hobart": "AU", "Australia/Darwin": "AU",
  "Pacific/Auckland": "NZ", "Africa/Johannesburg": "ZA", "Africa/Lagos": "NG", "Africa/Nairobi": "KE",
  "Africa/Cairo": "EG",
};

/** Shown as the "main privacy law" for a country without its own section. */
export const NO_COUNTRY_SECTION = "No country-specific section yet. The main terms apply.";

/** How the country shown in the Terms was worked out, for the note under the picker. */
export type TermsCountrySource = "chosen" | "timezone" | "language" | "default";

export function termsCountrySource(chosen: string | null, timeZone: string | undefined | null, locale: string | undefined | null): TermsCountrySource {
  if (chosen) return "chosen";
  if (countryFromTimeZone(timeZone)) return "timezone";
  if (countryFromLocale(locale)) return "language";
  return "default";
}

/** Countries offered in the Terms country picker (most likely first, then A to Z by code). */
export const TERMS_COUNTRY_OPTIONS = [
  "IN", "US", "GB", "JP", "CA", "AU", "BR",
  "AE", "AR", "AT", "BD", "BE", "CH", "CL", "CN", "CO", "CZ", "DE", "DK", "EG", "ES", "FI", "FR",
  "GR", "HK", "HU", "ID", "IE", "IT", "KE", "KR", "LK", "MX", "MY", "NG", "NL", "NO", "NP", "NZ",
  "PE", "PH", "PK", "PL", "PT", "RO", "SA", "SE", "SG", "TH", "ZA",
];

export function countryFromTimeZone(timeZone: string | undefined | null): string | null {
  if (!timeZone) return null;
  return TIMEZONE_COUNTRY[timeZone] ?? null;
}

/**
 * Reads the country from a browser language tag. Only a real region subtag
 * counts ("en-GB", "zh-Hans-CN", "es-419" has none we can use); a script
 * subtag like "Hans" is never read as a country (TRM-B03).
 */
export function countryFromLocale(locale: string | undefined | null): string | null {
  if (!locale) return null;
  try {
    const region = (Intl as any).Locale ? new (Intl as any).Locale(locale).region : undefined;
    if (typeof region === "string" && /^[A-Z]{2}$/.test(region)) return region;
  } catch {
    // fall through to the manual parse
  }
  const parts = locale.split(/[-_]/).slice(1);
  const region = parts.find((p) => /^[A-Za-z]{2}$/.test(p));
  if (region) return region.toUpperCase();
  const lang = locale.split(/[-_]/)[0].toLowerCase();
  const byLanguage: Record<string, string> = {
    hi: "IN", ta: "IN", te: "IN", kn: "IN", ml: "IN", mr: "IN", bn: "IN", gu: "IN", pa: "IN",
    ja: "JP", pt: "BR", fr: "FR", de: "DE", es: "ES", it: "IT", nl: "NL", zh: "CN", ko: "KR",
  };
  return byLanguage[lang] ?? null;
}

class TermsAgreementService {
  private cacheGeoData: GeolocationData | null = null;

  /**
   * Works out where the person probably is. Each lookup stops after 4
   * seconds (TRM-B02), and when both fail the phone's time zone and then
   * its language are used, so this always finishes.
   */
  async getUserLocation(): Promise<GeolocationData> {
    if (this.cacheGeoData) {
      return this.cacheGeoData;
    }

    // Medium round 8 (VYA-B13 / TRM-B05): no lookups to outside IP
    // services — every page load used to send the person's IP address to
    // ipapi.co and ip-api.com. The phone's own time zone, then its
    // language, says which country's terms to show, and the person can
    // still pick their country in the terms screen.
    let timeZone = "";
    try {
      timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch {}
    const lang = typeof navigator !== "undefined" ? navigator.language : "";
    const inferred = countryFromTimeZone(timeZone) || countryFromLocale(lang) || "US";

    this.cacheGeoData = {
      ip: "",
      countryCode: inferred,
      countryName: this.getCountryNameFromCode(inferred),
      city: "",
      region: "",
      timezone: timeZone,
    };

    return this.cacheGeoData;
  }

  /** The country the person picked, if any. */
  getChosenCountry(): string | null {
    try {
      const v = localStorage.getItem(TERMS_COUNTRY_KEY);
      return v && /^[A-Z]{2}$/.test(v) ? v : null;
    } catch {
      return null;
    }
  }

  setChosenCountry(code: string): void {
    try {
      localStorage.setItem(TERMS_COUNTRY_KEY, code.toUpperCase());
    } catch {}
  }

  /** The country whose law applies: the person's own choice, else the detected one. */
  async getEffectiveCountry(): Promise<string> {
    return this.getChosenCountry() || (await this.getUserLocation()).countryCode;
  }

  getCountryNameFromCode(code: string): string {
    const upper = (code || "").toUpperCase();
    try {
      const names = new (Intl as any).DisplayNames(["en"], { type: "region" });
      const name = names.of(upper);
      if (name && name !== upper) return name;
    } catch {}
    const countries: Record<string, string> = {
      US: "United States", IN: "India", BR: "Brazil", CA: "Canada", AU: "Australia",
      GB: "United Kingdom", FR: "France", DE: "Germany", ES: "Spain", IT: "Italy",
      NL: "Netherlands", JP: "Japan", CN: "China", MX: "Mexico",
    };
    return countries[upper] || "your country";
  }

  /**
   * Identifies the primary binding regulatory framework based on Country Code
   */
  getPrimaryRegulation(countryCode: string): { regulation: string; code: string; label: string } {
    const code = countryCode.toUpperCase();
    
    // European Union / EEA + UK (GDPR/UK GDPR)
    const euCountries = [
      "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", 
      "IE", "IT", "LV", "LT", "LU", "MT", "PL", "PT", "RO", "SK", "SI", "ES", "SE", 
      "GB", "CH", "NO", "IS", "LI"
    ];

    if (euCountries.includes(code)) {
      return {
        regulation: "General Data Protection Regulation (GDPR / UK GDPR) & DSA",
        code: "eu_gdpr",
        label: "European Union & United Kingdom Jurisdiction"
      };
    }

    if (code === "US") {
      return {
        regulation: "California Consumer Privacy Act (CCPA/CPRA) & COPPA Standards",
        code: "us_ccpa",
        label: "United States Federal & State Jurisdiction"
      };
    }

    if (code === "IN") {
      return {
        regulation: "Digital Personal Data Protection Act, 2023 (DPDP Act)",
        code: "in_dpdp",
        label: "Republic of India National Jurisdiction"
      };
    }

    if (code === "BR") {
      return {
        regulation: "Lei Geral de Proteção de Dados (LGPD - Law 13.709/2018)",
        code: "br_lgpd",
        label: "Federative Republic of Brazil Jurisdiction"
      };
    }

    if (code === "CA") {
      return {
        regulation: "Personal Information Protection & Electronic Documents Act (PIPEDA)",
        code: "ca_pipeda",
        label: "Canada Federal Privacy Jurisdiction"
      };
    }

    if (code === "JP") {
      return {
        regulation: "Act on the Protection of Personal Information (APPI)",
        code: "jp_appi",
        label: "Japan"
      };
    }

    if (code === "AU") {
      return {
        regulation: "Australian Privacy Act 1988 & Australian Privacy Principles (APPs)",
        code: "au_privacy",
        label: "Commonwealth of Australia Jurisdiction"
      };
    }

    // No section of its own yet: say so plainly instead of naming treaties
    // that aren't privacy laws. A lawyer should write real sections later.
    return {
      regulation: NO_COUNTRY_SECTION,
      code: "global_un",
      label: "General terms"
    };
  }

  /**
   * Dynamically compiles standard terms based on geolocation & country-specific rules
   */
  async generateLocalizedTerms(): Promise<DynamicTermsContent> {
    const geo = await this.getUserLocation();
    const countryCode = this.getChosenCountry() || geo.countryCode;
    const countryName = this.getCountryNameFromCode(countryCode);
    const regulationInfo = this.getPrimaryRegulation(countryCode);
    // Medium round 11 (TRM-B12): a fixed version and effective date (not
    // "today"), no made-up signature stamp, and plain words. The wording
    // still needs a lawyer's review before launch.
    const effectiveDate = new Date(`${TERMS_VERSION}T00:00:00`).toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric"
    });

    const terms: DynamicTermsContent = {
      jurisdictionCode: regulationInfo.code,
      jurisdictionLabel: regulationInfo.label,
      primaryRegulation: regulationInfo.regulation,
      effectiveDate,
      dynamicStamp: `Version ${TERMS_VERSION}`,
      introduction: `These terms are shown for people in ${countryName}, where the main privacy law is the ${regulationInfo.regulation}. If that isn't where you live, pick your country above. By using SkrimChat you agree to these terms.`,

      generalTerms: [
        {
          title: "1. What SkrimChat is",
          body: "SkrimChat is a social app for chatting, calls, posts (Pulse, Sparks, Vibes), Worlds, Orbit and Love, the Vyapora marketplace, books and games. You get a personal, non-transferable licence to use it, which we can end if these terms are broken."
        },
        {
          title: "2. Who can use it",
          body: "You must be at least 18 years old. SkrimChat is for adults only; accounts of anyone under 18 are not allowed and will be removed. The details you give when you sign up must be true."
        },
        {
          title: "3. How you use it",
          body: "Don't post or send anything illegal, hateful, threatening or sexual involving minors, and don't harass, scam or impersonate anyone. Don't scrape the app, attack it or try to get into other people's accounts. You can report people and content, and we may remove content or accounts that break these rules."
        },
        {
          title: "4. Orbit, Love and meeting people",
          body: "Orbit and Love use your approximate location only while you have them turned on. Take care when meeting anyone you met in the app, meet in public, and report anyone who makes you feel unsafe."
        },
        {
          title: "5. Coins, payments and the marketplace",
          body: "Coins and paid features are bought through our payment provider. Coins have no cash value except as these terms or the law say. Sellers on Vyapora are responsible for what they sell; check details before you pay."
        },
        {
          title: "6. Our responsibility",
          body: "We work to keep SkrimChat running and safe, but it is provided as it is. As far as the law allows, we are not responsible for losses caused by things outside our control or by other users."
        }
      ],

      copyrightPolicy: [
        {
          title: "1. Your content",
          body: "You keep the rights to what you post. You give us permission to store and show it to the people you share it with. Only upload books, music, photos and other material you have the right to share."
        },
        {
          title: "2. Copyright complaints",
          body: "If you believe something on SkrimChat breaks your copyright, report it in the app. We review complaints and may remove the material."
        }
      ],

      privacyPolicy: [
        {
          title: "1. What we keep",
          body: "We keep your account details, profile, posts, and the settings you choose on our servers. Chat messages are end-to-end encrypted between devices; we keep the encrypted copies only until they are delivered or as your retention settings say. Some things, like drafts and app preferences, are also saved on your device."
        },
        {
          title: "2. How long and how to remove it",
          body: "You choose how long messages and other data are kept in Settings > Data retention. You can download your data and delete your account in Settings. When you delete your account we remove your data from our servers, except what the law requires us to keep for a while."
        },
        {
          title: "3. Consent",
          body: "We record which version of these terms you accepted and when. You can withdraw consent by deleting your account."
        }
      ],

      regionalAddendum: this.getAddendumForCode(regulationInfo.code, countryName)
    };

    return terms;
  }

  private getAddendumForCode(code: string, countryName: string): { title: string; body: string; code: string } {
    switch (code) {
      case "eu_gdpr":
        return {
          code: "GDPR_DSA_EU",
          title: "European Union & UK Regional Addendum (GDPR & DSA)",
          body: "In accordance with the General Data Protection Regulation (EU 2016/679) and the Digital Services Act (DSA): We act as Data Controller of your profile data. You are granted clear rights of access, rectification, objection, portability, and the immediate Right to be Forgotten (Article 17). Consent is completely voluntary and can be withdrawn seamlessly. For complaints, you retain the statutory right to lodge an appeal with your national Data Protection Authority (DPA) or Information Commissioner's Office (ICO) in the UK."
        };
      case "us_ccpa":
        return {
          code: "CCPA_COPPA_US",
          title: "United States Specific Addendum (CCPA, CPRA & COPPA)",
          body: "Under the California Consumer Privacy Act (CCPA) and California Privacy Rights Act (CPRA): We certify that we do NOT sell, lease, or share your personal data or reading logs to marketing brokers, data aggregators, or third parties (Zero Sale/Sharing of Personal Info). You have the right to request disclosure of categories of information we hold, and request deletion. SkrimChat is for adults only (18 and over), so in line with the Children's Online Privacy Protection Act (COPPA) we do not knowingly collect information from children."
        };
      case "in_dpdp":
        return {
          code: "DPDP_IN_2023",
          title: "Republic of India Regional Addendum (DPDP Act, 2023)",
          body: "Pursuant to the Digital Personal Data Protection Act, 2023: We process your personal data under the lawful basis of unambiguous, specific, and clear consent. You have the right to nominate a Consent Manager, retract your consent easily, access a summary of your data, and invoke Grievance Redressal mechanisms. For grievances, users can appeal directly to our grievance officer or escalate cases to the Data Protection Board of India."
        };
      case "br_lgpd":
        return {
          code: "LGPD_BR",
          title: "Brazil Regional Addendum (Lei Geral de Proteção de Dados)",
          body: "In compliance with Lei Geral de Proteção de Dados (LGPD - Law 13.709/2018): Brazilian residents are granted statutory confirmation of data processing, rectifications, anonymization, blockages of unnecessary information, and portability of database records. You may exercise these rights directly via account configurations."
        };
      case "ca_pipeda":
        return {
          code: "PIPEDA_CA",
          title: "Canada Regional Addendum (PIPEDA)",
          body: "In compliance with the Personal Information Protection and Electronic Documents Act (PIPEDA) and standard Canadian fair information principles: Consent is documented transparently before any data storage occurs, processing purposes are clearly identified, and information integrity is guarded with advanced transport-layer encryption."
        };
      case "jp_appi":
        return {
          code: "APPI_JP",
          title: "Japan Regional Addendum (APPI)",
          body: "Under Japan's Act on the Protection of Personal Information (APPI): we use your personal information only for the purposes stated in these terms, keep it accurate and secure, and do not give it to third parties without your consent except where the law allows. If your data is handled outside Japan, we tell you so and protect it to the standard the APPI requires. You can ask us to disclose, correct, stop using or delete the personal information we hold about you."
        };
      case "au_privacy":
        return {
          code: "PRIVACY_ACT_AU",
          title: "Australia Regional Addendum (Australian Privacy Principles)",
          body: "Under the Australia Privacy Act 1988 and Australian Privacy Principles (APPs): We ensure advanced protective safeguards are set against unauthorized access or breaches. In the event of a significant data exposure, we are committed to fulfilling the Notifiable Data Breaches (NDB) scheme, reporting directly to affected citizens and the OAIC."
        };
      default:
        return {
          code: "GLOBAL_UN_WIPO",
          title: "General terms",
          body: `There's no separate section for ${countryName} yet. The main terms and the privacy section above apply.`
        };
    }
  }
}

export const termsAgreementService = new TermsAgreementService();
