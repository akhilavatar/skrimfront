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

/** How long each location lookup may take before we stop waiting (TRM-B02). */
export const GEO_LOOKUP_TIMEOUT_MS = 4000;

/** The country the person picked for their Terms; kept on the device (TRM-B03). */
export const TERMS_COUNTRY_KEY = "skrimchat_terms_country";

async function fetchJsonWithTimeout(url: string, timeoutMs = GEO_LOOKUP_TIMEOUT_MS): Promise<any | null> {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      controller?.abort();
      resolve(null);
    }, timeoutMs);
  });
  const request = (async () => {
    const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!res.ok) return null;
    return res.json();
  })().catch(() => null);
  try {
    return await Promise.race([request, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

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

    const primary = await fetchJsonWithTimeout("https://ipapi.co/json/");
    if (primary && primary.ip && primary.country_code) {
      this.cacheGeoData = {
        ip: primary.ip,
        countryCode: String(primary.country_code).toUpperCase(),
        countryName: primary.country_name || this.getCountryNameFromCode(primary.country_code),
        city: primary.city || "",
        region: primary.region || "",
        timezone: primary.timezone || "",
      };
      return this.cacheGeoData;
    }

    const secondary = await fetchJsonWithTimeout("https://ip-api.com/json/");
    if (secondary && secondary.query && secondary.countryCode) {
      this.cacheGeoData = {
        ip: secondary.query,
        countryCode: String(secondary.countryCode).toUpperCase(),
        countryName: secondary.country || this.getCountryNameFromCode(secondary.countryCode),
        city: secondary.city || "",
        region: secondary.regionName || "",
        timezone: secondary.timezone || "",
      };
      return this.cacheGeoData;
    }

    // Offline fallback: the phone's time zone first, then its language.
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

    // Default global framework combining principles of GDPR and CCPA
    return {
      regulation: "WIPO Intellectual Property & UN Guidelines for Consumer Protection (UNCTAD)",
      code: "global_un",
      label: "International Global Trade Jurisdiction"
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
    const currentDate = new Date().toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric"
    });

    // Generate dynamic timestamp stamp for verification
    const stamp = `SECURE_STAMP_ID: [${countryCode}-${Date.now().toString().slice(-6)}]`;

    // Initialize terms
    const terms: DynamicTermsContent = {
      jurisdictionCode: regulationInfo.code,
      jurisdictionLabel: regulationInfo.label,
      primaryRegulation: regulationInfo.regulation,
      effectiveDate: currentDate,
      dynamicStamp: stamp,
      introduction: `These terms are shown for people in ${countryName}, where the main privacy law is the ${regulationInfo.regulation}. If that isn't where you live, pick your country above. By using this service, you enter into a legally binding agreement in accordance with the laws of ${countryName}.`,
      
      generalTerms: [
        {
          title: "1. Definition of Services & Scope",
          body: `The service is a dynamic social engagement and digital publishing container ("SkrimChat") allowing real-time workspace collaboration, messaging, and localized sandboxed book publication services. Services are hosted on secure, regionalized containers. You are granted a limited, personal, non-transferable, and revocable license to access the interface for compliant activities.`
        },
        {
          title: "2. Absolute User Eligibility",
          body: `You represent that your registration details are accurate. By checking the age confirmation toggle, you confirm that you are at least 18 years old. SkrimChat is for adults only; accounts of anyone under 18 are not allowed and will be removed.`
        },
        {
          title: "3. Responsible Sandbox Utilization",
          body: "All communications, text blocks, or documents uploaded into your isolated database sandbox must remain compliant with localized hate speech, public safety, and national harmony statutes. You are strictly forbidden from executing packet injection, data harvesting, or visual scraper bots against the iframe container."
        },
        {
          title: "4. Disclaimers of Liability",
          body: "To the maximum extent permitted by sovereign law, the platform is provided on an 'as-is' and 'as-available' baseline. Under no circumstances shall the publishers, platform administrators, or operators be held liable for storage corruption, IndexedDB database flushes, localized cookie expiry, or browser-side cache wipes."
        }
      ],

      copyrightPolicy: [
        {
          title: "1. Protected Material & Upload Integrity",
          body: "When using the e-reading system or importing digital files (e.g., EPUB, PDF, txt), you explicitly guarantee that you own the digital reproduction rights or that your access falls cleanly under non-commercial private study, classroom educational instruction, or statutory 'Fair Use / Fair Dealing' standards."
        },
        {
          title: "2. WIPO & DMCA Takedown Procedures",
          body: `In accordance with the Digital Millennium Copyright Act (US) and the WIPO Copyright Treaty, we operate a zero-tolerance copyright infringement scheme. If you represent a global copyright holder and believe any material within our workspace infringes your legal rights, you can report it to our designated agent. Upon receiving an authenticated complaint, files will be locked or purged from the database index instantly.`
        }
      ],

      privacyPolicy: [
        {
          title: "1. Data Storage Locality & Minimization",
          body: `All state data, interactive chat logs, reading margins, and active bookmarks are saved locally on your device via secure client-side storage (IndexedDB, localStorage). Account profile credentials and metadata are securely managed in regional server instances. No tracking cookies or advertising pixels are used to target you.`
        },
        {
          title: "2. Consent Revocation & Data Purging",
          body: "You maintain absolute ownership of your data rights. You may revoke consent at any time. Clicking the account deletion buttons or deleting custom books physically triggers immediate, cryptographically complete erasure of all records from local and remote nodes."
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
          title: "International General Addendum (UN Guidelines & WIPO)",
          body: `By using SkrimChat from ${countryName}, you enter into a globally-compliant agreement aligned with the WIPO Copyright Treaty and United Nations Guidelines for Consumer Protection. Intellectual property laws are respected, and your privacy is preserved using localized data sandboxes without tracking cookies.`
        };
    }
  }
}

export const termsAgreementService = new TermsAgreementService();
