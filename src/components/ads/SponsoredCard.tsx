import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { adDestinationHref, dismissAd, markAdViewed, recordAdClick, useFeedAd, type FeedAdPlacement } from "../../lib/feedAds";

const DEFAULT_CTA: Record<string, string> = {
  calls: "Call now",
  whatsapp: "Message on WhatsApp",
  followers: "View profile",
  clicks: "Learn more",
  boost: "Learn more",
};

/**
 * PRO-B10: a paid ad in the feed, clearly labelled "Sponsored", with a way
 * to hide it. It counts as seen only once at least half of it is on screen.
 */
export function SponsoredCard({ placement, fallback, compact = false }: { placement: FeedAdPlacement; fallback?: FeedAdPlacement; compact?: boolean }) {
  // Sparks show as a row of story circles, which has no room for an ad, so a
  // Sparks ad can be shown here in the Pulse feed instead.
  const primaryAd = useFeedAd(placement);
  const fallbackAd = useFeedAd(fallback ?? placement);
  const ad = primaryAd ?? (fallback ? fallbackAd : null);
  const adPlacement: FeedAdPlacement = primaryAd ? placement : fallback ?? placement;
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!ad || !el) return;
    if (typeof IntersectionObserver === "undefined") {
      markAdViewed(ad);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.5)) {
          markAdViewed(ad);
          io.disconnect();
        }
      },
      { threshold: [0.5] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ad]);

  if (!ad) return null;
  const href = adDestinationHref(ad);
  const cta = ad.ctaText?.trim() || DEFAULT_CTA[ad.goal] || "Learn more";
  const isVideo = !!ad.creativeUrl && /\.(mp4|webm|mov)(\?|$)/i.test(ad.creativeUrl);

  return (
    <div ref={ref} data-testid="sponsored-card" className={`${compact ? "mx-2" : "mx-4"} mb-4 rounded-2xl border border-white/10 bg-white/[0.04] overflow-hidden`}>
      <div className="flex items-center justify-between px-3 py-2">
        <span className="text-[11px] font-bold uppercase tracking-wide text-white/60">Sponsored</span>
        <button
          type="button"
          aria-label="Hide this ad"
          onClick={() => dismissAd(adPlacement, ad)}
          className="flex h-7 w-7 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"
        >
          <X size={16} />
        </button>
      </div>
      {ad.creativeUrl ? (
        isVideo ? (
          <video src={ad.creativeUrl} className="w-full max-h-[420px] object-cover bg-black" muted playsInline loop autoPlay />
        ) : (
          <img src={ad.creativeUrl} alt={ad.headline || "Sponsored"} className="w-full max-h-[420px] object-cover bg-black" loading="lazy" />
        )
      ) : null}
      <div className="flex items-center gap-3 px-3 py-3">
        <p className="flex-1 text-[14px] font-semibold text-white line-clamp-2">{ad.headline || "Sponsored"}</p>
        {href ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => recordAdClick(ad)}
            className="shrink-0 rounded-full bg-white px-4 py-1.5 text-[13px] font-bold text-black"
          >
            {cta}
          </a>
        ) : null}
      </div>
    </div>
  );
}
