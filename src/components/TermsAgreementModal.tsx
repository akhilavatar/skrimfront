import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Shield,
  Globe,
  CheckCircle,
  AlertTriangle,
  Lock,
  Info,
  BookOpen,
  X,
  RefreshCw,
  Server,
  ClipboardList,
  Trash2,
  UserCheck,
  Eye
} from "lucide-react";
import {
  termsAgreementService,
  DynamicTermsContent,
  GeolocationData,
  TERMS_VERSION,
  termsCountrySource
} from "../lib/services/TermsAgreementService";
import { TERMS_SUMMARY, TermsSummaryIcon } from "../lib/settings/termsSummary";
import { TermsCountryPicker } from "./TermsCountryPicker";

/** The line icon for each row of the short version. */
const SUMMARY_ICONS: Record<TermsSummaryIcon, React.ComponentType<{ className?: string }>> = {
  collect: ClipboardList,
  private: Lock,
  control: Trash2,
  age: UserCheck,
  public: Eye,
};

const COUNTRY_SOURCE_NOTE = {
  chosen: "You picked this.",
  timezone: "Picked from your device's time zone.",
  language: "Picked from your browser's language.",
  default: "We couldn't tell your country, so please pick it.",
} as const;
import { locallyAcceptedCurrentTerms, recordTermsAccepted, REQUIRE_TERMS_EVENT, TERMS_LOCAL_KEY } from "../lib/termsConsent";

/** If the Terms still haven't loaded by now, show the error with a Retry (TRM-B02). */
const TERMS_LOAD_TIMEOUT_MS = 10000;

type JurisdictionTab = "us" | "eu" | "in" | "jp" | "latam" | "can_aus";

function tabForJurisdiction(code: string): JurisdictionTab | null {
  switch (code) {
    case "us_ccpa": return "us";
    case "eu_gdpr": return "eu";
    case "in_dpdp": return "in";
    case "jp_appi": return "jp";
    case "br_lgpd": return "latam";
    case "ca_pipeda":
    case "au_privacy": return "can_aus";
    default: return null;
  }
}

interface TermsAgreementModalProps {
  forceShow?: boolean;
  onClose?: () => void;
}

export default function TermsAgreementModal({ forceShow = false, onClose }: TermsAgreementModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [canClose, setCanClose] = useState(false);
  const [activeTab, setActiveTab] = useState<"global" | "publishing" | "privacy" | "jurisdictions">("global");
  const [activeJurisdiction, setActiveJurisdiction] = useState<JurisdictionTab>("in");
  const [countryCode, setCountryCode] = useState<string>("");

  // Dynamic content states
  const [terms, setTerms] = useState<DynamicTermsContent | null>(null);
  const [geoData, setGeoData] = useState<GeolocationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Agreement Checklist States
  const [agreedAge, setAgreedAge] = useState(false);
  const [agreedCopyright, setAgreedCopyright] = useState(false);
  const [agreedGlobalTerms, setAgreedGlobalTerms] = useState(false);

  // Scroll to bottom simulation check
  const [scrolledToBottom, setScrolledToBottom] = useState(false);
  // Improvements round 2 (TRM-I02): a short summary first; the full Terms open on request.
  const [showFull, setShowFull] = useState(false);

  // TRM-B44: while the agreement is open, everything behind it is inert so
  // keyboard and screen-reader users stay inside the popup.
  const rootRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!isOpen || typeof document === "undefined") return;
    const changed: Element[] = [];
    let node: Element | null = rootRef.current;
    while (node && node.parentElement && node !== document.body) {
      const parent: Element = node.parentElement;
      for (const sib of Array.from(parent.children)) {
        if (sib !== node && !sib.hasAttribute("inert") && sib.tagName !== "SCRIPT") {
          sib.setAttribute("inert", "");
          sib.setAttribute("aria-hidden", "true");
          changed.push(sib);
        }
      }
      node = parent;
    }
    return () => {
      for (const el of changed) {
        el.removeAttribute("inert");
        el.removeAttribute("aria-hidden");
      }
    };
  }, [isOpen]);

  // TRM-B22: once the current version is accepted, opening the Terms again is a
  // read-only review. It shows Close, never Accept, so the saved time stays.
  const reviewMode = canClose;
  const closeReview = () => {
    setIsOpen(false);
    if (onClose) onClose();
  };

  const fetchDynamicTerms = async () => {
    setLoading(true);
    setError(null);
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const load = (async () => {
        const geo = await termsAgreementService.getUserLocation();
        const generated = await termsAgreementService.generateLocalizedTerms();
        return { geo, generated };
      })();
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("The terms took too long to load. Check your connection and try again.")),
          TERMS_LOAD_TIMEOUT_MS
        );
      });
      const { geo, generated } = await Promise.race([load, timeout]);
      setGeoData(geo);
      setTerms(generated);
      setCountryCode(termsAgreementService.getChosenCountry() || geo.countryCode);

      // Open the regional tab for the law that applies to this person.
      const tab = tabForJurisdiction(generated.jurisdictionCode);
      if (tab) setActiveJurisdiction(tab);
    } catch (err: any) {
      setError(err?.message || "The terms couldn't be loaded.");
    } finally {
      if (timer) clearTimeout(timer);
      setLoading(false);
    }
  };

  // TRM-B03: the person says which country they live in; the law follows that.
  const handleCountryChange = async (code: string) => {
    termsAgreementService.setChosenCountry(code);
    setCountryCode(code);
    await fetchDynamicTerms();
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      // TRM-B07: only an acceptance of the CURRENT version counts here; the
      // account's own record on the server is checked after sign-in.
      const alreadyAccepted = locallyAcceptedCurrentTerms();
      if (!alreadyAccepted || forceShow) {
        setIsOpen(true);
      }
      if (alreadyAccepted) {
        setCanClose(true);
      }

      fetchDynamicTerms();

      // Add custom event listener for manual reviews
      const handleShowLegal = () => {
        if (alreadyAccepted) {
          setAgreedAge(true);
          setAgreedCopyright(true);
          setAgreedGlobalTerms(true);
          setCanClose(true);
        }
        setIsOpen(true);
      };

      // The signed-in account hasn't accepted this version yet: ask again.
      const handleRequire = () => {
        setAgreedAge(false);
        setAgreedCopyright(false);
        setAgreedGlobalTerms(false);
        setCanClose(false);
        setIsOpen(true);
      };

      window.addEventListener("skrimchat_show_legal", handleShowLegal);
      window.addEventListener(REQUIRE_TERMS_EVENT, handleRequire);
      return () => {
        window.removeEventListener("skrimchat_show_legal", handleShowLegal);
        window.removeEventListener(REQUIRE_TERMS_EVENT, handleRequire);
      };
    }
  }, [forceShow]);

  const handleAccept = async () => {
    if (reviewMode) { closeReview(); return; }
    if (agreedAge && agreedCopyright && agreedGlobalTerms && geoData && terms && !saving) {
      setSaving(true);
      setSaveError(null);
      try {
        await recordTermsAccepted();
      } catch {
        setSaving(false);
        setSaveError("Your acceptance couldn't be saved to your account. Check your connection and try again.");
        return;
      }
      setSaving(false);
      if (typeof window !== "undefined") {
        const agreementPayload = {
          accepted: true,
          timestamp: Date.now(),
          version: TERMS_VERSION,
          jurisdiction: terms.jurisdictionCode,
          regulation: terms.primaryRegulation,
          countryCode: countryCode || geoData.countryCode,
          countryChosen: !!termsAgreementService.getChosenCountry(),
          stamp: terms.dynamicStamp,
          platform: navigator.userAgent
        };
        localStorage.setItem(TERMS_LOCAL_KEY, JSON.stringify(agreementPayload));
        setCanClose(true);
        // Dispatch event so other screens can update if needed
        window.dispatchEvent(new Event("skrimchat_terms_accepted"));
      }
      setIsOpen(false);
      if (onClose) onClose();
    }
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    if (scrollHeight - scrollTop - clientHeight < 40) {
      setScrolledToBottom(true);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div ref={rootRef} role="dialog" aria-modal="true" aria-label="Terms and privacy agreement" className="fixed inset-0 z-[10000] flex items-center justify-center p-4 overflow-y-auto">
        {/* Dark Backdrop with heavy blur */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/90 backdrop-blur-md"
          onClick={() => {
            // Prevent close on click if it's forced
            if (forceShow && onClose) {
              setIsOpen(false);
              onClose();
            }
          }}
        />

        {/* Content Container */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ type: "spring", duration: 0.5, bounce: 0.15 }}
          className={`relative w-full max-w-4xl bg-[#09090D] border border-white/10 rounded-2xl overflow-hidden shadow-2xl flex flex-col z-10 ${showFull ? "h-[96dvh] max-h-[96dvh]" : "max-h-[90vh]"}`}
        >
          {/* Header */}
          <div className="shrink-0 px-6 py-5 border-b border-white/5 bg-gradient-to-r from-neon-purple/10 via-transparent to-neon-blue/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-neon-purple to-neon-blue flex items-center justify-center text-white shrink-0 shadow-lg shadow-neon-purple/20">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <span>Terms and privacy</span>
                </h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  The rules for using SkrimChat, with the privacy law for your country.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 self-start md:self-auto">
              {geoData && (
                <div className="flex items-center gap-1.5 bg-neon-blue/10 border border-neon-blue/20 px-2.5 py-1 rounded-lg">
                  <Globe className="w-3.5 h-3.5 text-neon-blue" />
                  <span className="text-[10px] font-mono font-bold text-gray-300 uppercase tracking-widest">
                    {countryCode || geoData.countryCode}
                  </span>
                </div>
              )}
              {canClose && (
                <button aria-label="Close"
                  onClick={closeReview}
                  className="w-11 h-11 flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 border border-white/5 hover:border-white/10 text-gray-400 hover:text-white transition-all active:scale-95 cursor-pointer"
                  title="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>

          {/* Country banner: the person can correct the country (TRM-B03) */}
          {geoData && terms && (
            <div className="shrink-0 px-6 py-2.5 bg-white/[0.02] border-b border-white/5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-gray-300">
              <span className="flex items-center gap-2 text-white/80">
                <span>Your country:</span>
                <TermsCountryPicker value={countryCode || geoData.countryCode} onChange={(code) => void handleCountryChange(code)} />
                <span className="text-white/50" data-testid="terms-country-source">
                  {COUNTRY_SOURCE_NOTE[termsCountrySource(termsAgreementService.getChosenCountry(), geoData.timezone, typeof navigator !== "undefined" ? navigator.language : "")]}
                </span>
              </span>
              <span className="flex items-center gap-1 text-white/70">
                <Server className="w-3 h-3 text-neon-blue" />
                <span>Main privacy law: {terms.primaryRegulation}</span>
              </span>
            </div>
          )}

          {/* Loading state */}
          {loading && (
            /* Improvements round 2 (TRM-I12): a skeleton of the summary instead of a spinner. */
            <div className="flex-1 p-6 space-y-3" aria-busy="true" aria-label="Loading the terms" data-testid="terms-skeleton">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="flex gap-3 items-start animate-pulse">
                  <div className="w-9 h-9 rounded-xl bg-white/10 shrink-0" />
                  <div className="flex-1 space-y-2 pt-1">
                    <div className="h-3 w-1/3 rounded bg-white/10" />
                    <div className="h-3 w-5/6 rounded bg-white/5" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Error State */}
          {!loading && error && (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
              <AlertTriangle className="w-10 h-10 text-red-500" />
              <h3 className="text-sm font-bold text-white">Couldn't load the terms</h3>
              <p className="text-xs text-gray-400 max-w-md">{error}</p>
              <button
                onClick={fetchDynamicTerms}
                className="px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-xs font-bold text-white hover:bg-white/10"
              >
                Retry
              </button>
            </div>
          )}

          {/* Main content */}
          {!loading && !error && terms && (
            <>
              {/* Improvements round 2 (TRM-I02): five plain lines, then "Read full terms". */}
              {!showFull ? (
                <div className="flex-1 overflow-y-auto p-6 space-y-3" data-testid="terms-summary">
                  <h3 className="text-base font-bold text-white">The short version</h3>
                  <ul className="space-y-3">
                    {TERMS_SUMMARY.map((line) => (
                      <li key={line.title} className="flex gap-3 items-start">
                        <span className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0 text-neon-purple" aria-hidden="true">{React.createElement(SUMMARY_ICONS[line.icon], { className: "w-4 h-4" })}</span>
                        <span className="text-sm text-gray-300 leading-relaxed"><span className="font-bold text-white">{line.title}.</span> {line.text}</span>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => setShowFull(true)}
                    data-testid="terms-read-full"
                    className="mt-2 min-h-11 px-4 rounded-xl bg-white/5 border border-white/15 text-sm font-bold text-white hover:bg-white/10"
                  >
                    Read full terms
                  </button>
                </div>
              ) : (
              <>
              <div className="shrink-0 px-6 pt-3">
                <button type="button" onClick={() => setShowFull(false)} className="min-h-11 text-sm font-semibold text-neon-blue hover:underline" data-testid="terms-back-to-summary">
                  ← Back to the short version
                </button>
              </div>
              {/* Navigation Tabs */}
              <div className="shrink-0 px-6 border-b border-white/5 flex gap-1 overflow-x-auto no-scrollbar bg-white/[0.01]">
                <button
                  onClick={() => setActiveTab("global")}
                  className={`px-4 py-3.5 text-xs font-bold transition-all relative shrink-0 ${
                    activeTab === "global" ? "text-white" : "text-gray-400 hover:text-white"
                  }`}
                >
                  <span>1. General Terms</span>
                  {activeTab === "global" && (
                    <motion.div layoutId="legal_tab_line" className="absolute bottom-0 left-0 right-0 h-0.5 bg-neon-purple" />
                  )}
                </button>
                <button
                  onClick={() => setActiveTab("publishing")}
                  className={`px-4 py-3.5 text-xs font-bold transition-all relative shrink-0 ${
                    activeTab === "publishing" ? "text-white" : "text-gray-400 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-neon-purple" />
                    2. Publishing & Copyright
                  </span>
                  {activeTab === "publishing" && (
                    <motion.div layoutId="legal_tab_line" className="absolute bottom-0 left-0 right-0 h-0.5 bg-neon-purple" />
                  )}
                </button>
                <button
                  onClick={() => setActiveTab("privacy")}
                  className={`px-4 py-3.5 text-xs font-bold transition-all relative shrink-0 ${
                    activeTab === "privacy" ? "text-white" : "text-gray-400 hover:text-white"
                  }`}
                >
                  <span>3. Data Privacy</span>
                  {activeTab === "privacy" && (
                    <motion.div layoutId="legal_tab_line" className="absolute bottom-0 left-0 right-0 h-0.5 bg-neon-purple" />
                  )}
                </button>
                <button
                  onClick={() => setActiveTab("jurisdictions")}
                  className={`px-4 py-3.5 text-xs font-bold transition-all relative shrink-0 ${
                    activeTab === "jurisdictions" ? "text-white" : "text-gray-400 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-neon-blue animate-ping" />
                    4. Regional Addenda
                  </span>
                  {activeTab === "jurisdictions" && (
                    <motion.div layoutId="legal_tab_line" className="absolute bottom-0 left-0 right-0 h-0.5 bg-neon-purple" />
                  )}
                </button>
              </div>

              {/* Interactive Consent Scrollable Area */}
              <div
                onScroll={handleScroll}
                className="flex-1 min-h-0 overflow-y-auto p-6 space-y-6 text-gray-300 text-xs leading-relaxed min-h-[40vh] sm:min-h-0 max-h-[60vh] sm:max-h-[45vh]"
              >
                {activeTab === "global" && (
                  <div className="space-y-4">
                    <div className="p-3.5 bg-neon-purple/5 border border-neon-purple/15 rounded-xl flex items-start gap-3">
                      <Info className="w-4 h-4 text-neon-purple shrink-0 mt-0.5" />
                      <div>
                        <p className="text-[11px] text-[#D8B4FE] font-bold">Dynamic Jurisdictional Binding</p>
                        <p className="text-[10px] text-gray-400 mt-1">
                          {terms.introduction}
                        </p>
                      </div>
                    </div>

                    {terms.generalTerms.map((section, idx) => (
                      <div key={idx} className="space-y-2">
                        <h3 className="text-white font-bold text-sm">{section.title}</h3>
                        <p className="text-gray-300">{section.body}</p>
                      </div>
                    ))}
                  </div>
                )}

                {activeTab === "publishing" && (
                  <div className="space-y-4">
                    <div className="p-3.5 bg-yellow-500/5 border border-yellow-500/15 rounded-xl flex items-start gap-3">
                      <AlertTriangle className="w-4 h-4 text-yellow-500 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-[11px] text-yellow-200/90 font-bold">Digital Copyright Standards Compliance</p>
                        <p className="text-[10px] text-gray-400 mt-1">
                          Digital Millennium Copyright Act (DMCA) and equivalent international directives are rigorously active on this node.
                        </p>
                      </div>
                    </div>

                    {terms.copyrightPolicy.map((section, idx) => (
                      <div key={idx} className="space-y-2">
                        <h3 className="text-white font-bold text-sm">{section.title}</h3>
                        <p className="text-gray-300">{section.body}</p>
                      </div>
                    ))}
                  </div>
                )}

                {activeTab === "privacy" && (
                  <div className="space-y-4">
                    <div className="p-3.5 bg-neon-blue/5 border border-neon-blue/15 rounded-xl flex items-start gap-3">
                      <Shield className="w-4 h-4 text-neon-blue shrink-0 mt-0.5" />
                      <div>
                        <p className="text-[11px] text-[#A5F3FC] font-bold">Privacy by Design Architecture</p>
                        <p className="text-[10px] text-gray-400 mt-1">
                          Absolute security is reinforced via advanced data minimization and storage boundaries in accordance with modern local policies.
                        </p>
                      </div>
                    </div>

                    {terms.privacyPolicy.map((section, idx) => (
                      <div key={idx} className="space-y-2">
                        <h3 className="text-white font-bold text-sm">{section.title}</h3>
                        <p className="text-gray-300">{section.body}</p>
                      </div>
                    ))}
                  </div>
                )}

                {activeTab === "jurisdictions" && (
                  <div className="space-y-5">
                    {/* Visual indicator highlighting user's specific region */}
                    <div className="p-3.5 bg-gradient-to-r from-neon-purple/10 via-neon-blue/5 to-transparent border border-white/10 rounded-xl">
                      <h4 className="text-white font-bold text-xs flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-neon-purple animate-pulse" />
                        <span>Your country's section: {terms.jurisdictionLabel}</span>
                      </h4>
                      <p className="text-[11px] text-gray-300 mt-2 leading-relaxed">
                        {terms.regionalAddendum.body}
                      </p>
                    </div>

                    <div className="h-px bg-white/5 my-4" />
                    <div>
                      <p className="text-xs font-bold text-white">Compare another country's rules</p>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        For reading only. This doesn't change your country; use "Your country" at the top for that.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5 p-1 bg-white/5 rounded-xl border border-white/5">
                      <button
                        onClick={() => setActiveJurisdiction("us")}
                        className={`flex-1 py-1.5 px-2 text-[10px] font-bold rounded-lg transition-all ${
                          activeJurisdiction === "us" ? "bg-neon-purple/20 text-white border border-neon-purple/30" : "text-gray-400 hover:text-white"
                        }`}
                      >
                        US (CCPA/COPPA)
                      </button>
                      <button
                        onClick={() => setActiveJurisdiction("eu")}
                        className={`flex-1 py-1.5 px-2 text-[10px] font-bold rounded-lg transition-all ${
                          activeJurisdiction === "eu" ? "bg-neon-purple/20 text-white border border-neon-purple/30" : "text-gray-400 hover:text-white"
                        }`}
                      >
                        EU / UK (GDPR)
                      </button>
                      <button
                        onClick={() => setActiveJurisdiction("in")}
                        className={`flex-1 py-1.5 px-2 text-[10px] font-bold rounded-lg transition-all ${
                          activeJurisdiction === "in" ? "bg-neon-purple/20 text-white border border-neon-purple/30" : "text-gray-400 hover:text-white"
                        }`}
                      >
                        India (DPDP)
                      </button>
                      <button
                        onClick={() => setActiveJurisdiction("jp")}
                        className={`flex-1 py-1.5 px-2 text-[10px] font-bold rounded-lg transition-all ${
                          activeJurisdiction === "jp" ? "bg-neon-purple/20 text-white border border-neon-purple/30" : "text-gray-400 hover:text-white"
                        }`}
                      >
                        Japan (APPI)
                      </button>
                      <button
                        onClick={() => setActiveJurisdiction("latam")}
                        className={`flex-1 py-1.5 px-2 text-[10px] font-bold rounded-lg transition-all ${
                          activeJurisdiction === "latam" ? "bg-neon-purple/20 text-white border border-neon-purple/30" : "text-gray-400 hover:text-white"
                        }`}
                      >
                        Brazil (LGPD)
                      </button>
                      <button
                        onClick={() => setActiveJurisdiction("can_aus")}
                        className={`flex-1 py-1.5 px-2 text-[10px] font-bold rounded-lg transition-all ${
                          activeJurisdiction === "can_aus" ? "bg-neon-purple/20 text-white border border-neon-purple/30" : "text-gray-400 hover:text-white"
                        }`}
                      >
                        Canada & Aus
                      </button>
                    </div>

                    <AnimatePresence mode="wait">
                      {activeJurisdiction === "us" && (
                        <motion.div
                          key="us"
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -5 }}
                          className="space-y-3 bg-white/[0.02] p-4 rounded-xl border border-white/5"
                        >
                          <h4 className="text-white font-bold text-xs flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-neon-blue" />
                            United States - CCPA & COPPA Addendum
                          </h4>
                          <p>
                            <strong>California Consumer Privacy Act (CCPA):</strong> California residents have the right to request access to categories
                            of personal information collected, request deletion of said info, and opt-out of information sales. We explicitly state
                            that we do not sell, rent, or transfer your reading data or metadata to any marketing network.
                          </p>
                          <p>
                            <strong>Children's Online Privacy Protection Act (COPPA):</strong> SkrimChat is for adults only (18 and over) and is not directed at children.
                            If you are under 18, you may not create an account.
                          </p>
                        </motion.div>
                      )}

                      {activeJurisdiction === "eu" && (
                        <motion.div
                          key="eu"
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -5 }}
                          className="space-y-3 bg-white/[0.02] p-4 rounded-xl border border-white/5"
                        >
                          <h4 className="text-white font-bold text-xs flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-neon-purple" />
                            European Union & United Kingdom - GDPR & DSA Compliance
                          </h4>
                          <p>
                            <strong>General Data Protection Regulation (GDPR):</strong> For EU/EEA and UK residents, we act as both data controller
                            and data processor for account registrations. Our legal basis for processing is the performance of a contract (providing the app to you).
                            You hold the right to restriction, right to be forgotten (erasure), and right to data portability.
                          </p>
                          <p>
                            <strong>Digital Services Act (DSA):</strong> We maintain transparent reporting mechanisms for illegal materials,
                            and ensure that our moderation structures respect due process and users' right of defense.
                          </p>
                        </motion.div>
                      )}

                      {activeJurisdiction === "in" && (
                        <motion.div
                          key="in"
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -5 }}
                          className="space-y-3 bg-white/[0.02] p-4 rounded-xl border border-white/5"
                        >
                          <h4 className="text-white font-bold text-xs flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-neon-blue" />
                            India - Digital Personal Data Protection (DPDP) Act
                          </h4>
                          <p>
                            In accordance with India's <strong>DPDP Act, 2023</strong>, we obtain unequivocal, specific, unconditional, and clear consent
                            before storing user credentials or session bookmarks. You have the right to appoint a consent manager, retract your consent easily,
                            and request grievance redressal. We store all metadata in securely provisioned nodes aligned with regional sovereignty requirements.
                          </p>
                        </motion.div>
                      )}

                      {activeJurisdiction === "jp" && (
                        <motion.div
                          key="jp"
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -5 }}
                          className="space-y-3 bg-white/[0.02] p-4 rounded-xl border border-white/5"
                        >
                          <h4 className="text-white font-bold text-xs flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-red-500" />
                            Japan - Act on the Protection of Personal Information (APPI)
                          </h4>
                          <p>
                            Under Japan's <strong>APPI</strong>, we use your personal information only for the purposes stated in these terms,
                            keep it accurate and secure, and do not give it to third parties without your consent except where the law allows.
                            If your data is handled outside Japan, we tell you so and protect it to the standard the APPI requires. You can ask us
                            to disclose, correct, stop using or delete the personal information we hold about you.
                          </p>
                        </motion.div>
                      )}

                      {activeJurisdiction === "latam" && (
                        <motion.div
                          key="latam"
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -5 }}
                          className="space-y-3 bg-white/[0.02] p-4 rounded-xl border border-white/5"
                        >
                          <h4 className="text-white font-bold text-xs flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-yellow-500" />
                            Brazil - Lei Geral de Proteção de Dados (LGPD) Compliance
                          </h4>
                          <p>
                            Under Brazil's <strong>LGPD (Lei nº 13.709/2018)</strong>, we assure Brazilian citizens of full transparency in local data processing.
                            You are granted the right to confirmation of data processing, corrections of incomplete/outdated databases, and anonymization
                            of unnecessary data. In compliance with LGPD, data subjects can exercise rights directly via their account dashboard settings.
                          </p>
                        </motion.div>
                      )}

                      {activeJurisdiction === "can_aus" && (
                        <motion.div
                          key="can_aus"
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -5 }}
                          className="space-y-3 bg-white/[0.02] p-4 rounded-xl border border-white/5"
                        >
                          <h4 className="text-white font-bold text-xs flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-green-500" />
                            Canada (PIPEDA) & Australia (Privacy Act 1988) Addenda
                          </h4>
                          <p>
                            <strong>Canada (PIPEDA):</strong> We adhere strictly to the Personal Information Protection and Electronic Documents Act.
                            Consent is explicitly documented, and your data is protected in transit with TLS encryption.
                          </p>
                          <p>
                            <strong>Australia (APPs):</strong> In alignment with the Australian Privacy Principles (Privacy Act 1988),
                            we take proactive precautions against unauthorized data access, destruction, or disclosure.
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </div>

              </>
              )}

              {/* Checklist & Acceptance Section */}
              <div className="shrink-0 p-6 border-t border-white/5 bg-black/60 space-y-4">
                <div className="space-y-2.5">
                  <label className="flex items-start gap-3 min-h-11 py-1 cursor-pointer group text-sm select-none text-gray-300 hover:text-white transition-colors">
                    <input
                      type="checkbox"
                      checked={reviewMode || agreedAge}
                      disabled={reviewMode}
                      onChange={(e) => setAgreedAge(e.target.checked)}
                      className="mt-0.5 w-6 h-6 shrink-0 rounded border-white/20 bg-black accent-neon-purple focus:ring-neon-purple focus:ring-offset-black cursor-pointer"
                    />
                    <span className="leading-normal">
                      I represent and warrant that <span className="text-white font-bold">I am at least 18 years of age</span>.
                    </span>
                  </label>

                  <label className="flex items-start gap-3 min-h-11 py-1 cursor-pointer group text-sm select-none text-gray-300 hover:text-white transition-colors">
                    <input
                      type="checkbox"
                      checked={reviewMode || agreedCopyright}
                      disabled={reviewMode}
                      onChange={(e) => setAgreedCopyright(e.target.checked)}
                      className="mt-0.5 w-6 h-6 shrink-0 rounded border-white/20 bg-black accent-neon-purple focus:ring-neon-purple focus:ring-offset-black cursor-pointer"
                    />
                    <span className="leading-normal">
                      I confirm that anything I post or upload to SkrimChat <span className="text-white font-bold">does not infringe upon copyright regulations</span> and complies with DMCA/Fair Use standards.
                    </span>
                  </label>

                  <label className="flex items-start gap-3 min-h-11 py-1 cursor-pointer group text-sm select-none text-gray-300 hover:text-white transition-colors">
                    <input
                      type="checkbox"
                      checked={reviewMode || agreedGlobalTerms}
                      disabled={reviewMode}
                      onChange={(e) => setAgreedGlobalTerms(e.target.checked)}
                      className="mt-0.5 w-6 h-6 shrink-0 rounded border-white/20 bg-black accent-neon-purple focus:ring-neon-purple focus:ring-offset-black cursor-pointer"
                    />
                    <span className="leading-normal">
                      I have read and unconditionally <span className="text-white font-bold">agree to the Global Terms of Service</span>, Privacy Consent Policy, Cookies storage, and regional legal addenda outlined above.
                    </span>
                  </label>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
                  <div className="text-xs text-gray-400 text-center sm:text-left leading-normal flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 shrink-0 text-green-500" />
                    <span>Terms {terms.dynamicStamp.toLowerCase()} · effective {terms.effectiveDate}. When you accept, the version and time are saved to your account.</span>
                  </div>

                  {saveError && <p role="alert" className="text-[11px] text-red-300">{saveError}</p>}
                  {reviewMode ? (
                  <button
                    onClick={closeReview}
                    className="w-full sm:w-auto sm:ml-auto min-h-11 px-6 py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 bg-white/10 border border-white/15 text-white hover:bg-white/15 active:scale-95 shrink-0"
                  >
                    <span>Close</span>
                  </button>
                  ) : (
                  <button
                    disabled={!(agreedAge && agreedCopyright && agreedGlobalTerms) || saving}
                    onClick={handleAccept}
                    className={`w-full sm:w-auto sm:ml-auto px-6 py-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 select-none shadow-lg shrink-0 ${
                      agreedAge && agreedCopyright && agreedGlobalTerms
                        ? "bg-gradient-to-r from-neon-purple to-neon-blue text-white cursor-pointer hover:opacity-90 active:scale-95 shadow-neon-purple/20"
                        : "bg-white/10 border border-white/20 text-gray-300 cursor-not-allowed"
                    }`}
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>{saving ? "Saving…" : "Accept & Continue"}</span>
                  </button>
                  )}
                </div>
              </div>
            </>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
