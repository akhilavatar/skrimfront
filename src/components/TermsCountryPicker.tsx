import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search, Check, MapPin } from "lucide-react";
import { termsAgreementService, TERMS_COUNTRY_OPTIONS } from "../lib/services/TermsAgreementService";

/**
 * The "Your country" picker on the Terms sheet, in the app's own style:
 * a button that opens a list with a search box. India first, then A to Z
 * by name. Picking a country changes which privacy law and country
 * section the Terms show.
 */
export function TermsCountryPicker({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const countries = useMemo(() => {
    const codes = Array.from(new Set([...(value && !TERMS_COUNTRY_OPTIONS.includes(value) ? [value] : []), ...TERMS_COUNTRY_OPTIONS]));
    const named = codes.map((code) => ({ code, name: termsAgreementService.getCountryNameFromCode(code) }));
    named.sort((a, b) => (a.code === "IN" ? -1 : b.code === "IN" ? 1 : a.name.localeCompare(b.name)));
    return named;
  }, [value]);

  const q = query.trim().toLowerCase();
  const shown = q ? countries.filter((c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase() === q) : countries;

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const t = setTimeout(() => searchRef.current?.focus(), 0);
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pick = (code: string) => {
    setOpen(false);
    if (code !== value) onChange(code);
  };

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Your country"
        data-testid="terms-country-picker"
        className="min-h-9 inline-flex items-center gap-2 bg-white/5 border border-white/15 hover:border-neon-purple/60 rounded-lg px-3 py-1.5 text-white text-xs font-semibold transition-colors"
      >
        <MapPin className="w-3.5 h-3.5 text-neon-purple" aria-hidden="true" />
        {termsAgreementService.getCountryNameFromCode(value)}
        <ChevronDown className={`w-3.5 h-3.5 text-white/60 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-2 z-30 w-64 rounded-xl bg-[#14141C] border border-white/10 shadow-2xl overflow-hidden">
          <div className="p-2 border-b border-white/5">
            <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-2.5">
              <Search className="w-3.5 h-3.5 text-white/40 shrink-0" aria-hidden="true" />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && shown.length > 0) pick(shown[0].code); }}
                placeholder="Search countries"
                aria-label="Search countries"
                className="flex-1 min-h-9 bg-transparent text-xs text-white placeholder:text-white/40 focus:outline-none"
              />
            </div>
          </div>
          <ul role="listbox" aria-label="Countries" className="max-h-64 overflow-y-auto py-1">
            {shown.map((c) => (
              <li key={c.code} role="option" aria-selected={c.code === value}>
                <button
                  type="button"
                  onClick={() => pick(c.code)}
                  className={`w-full min-h-9 flex items-center justify-between gap-2 px-3 text-left text-xs transition-colors ${
                    c.code === value ? "text-white bg-neon-purple/15" : "text-white/80 hover:bg-white/5"
                  }`}
                >
                  {c.name}
                  {c.code === value && <Check className="w-3.5 h-3.5 text-neon-purple" aria-hidden="true" />}
                </button>
              </li>
            ))}
            {shown.length === 0 && <li className="px-3 py-3 text-xs text-white/50">No country matches that.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
