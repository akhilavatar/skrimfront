/**
 * Improvement round 5 (VIS-I02): the phone stat bar (bell, Pulse, rank,
 * Blaze, missions) shows only on the main tabs, and slides away while you
 * scroll down a list, coming back when you scroll up.
 */
import { useEffect, useState } from "react";

/** The main tabs the stat bar belongs on. */
export const STAT_BAR_PATHS = ["/", "/discover", "/orbit", "/vibes", "/connect", "/calendar", "/identity"];

export function shouldShowStatBar(path: string): boolean {
  const clean = path.length > 1 ? path.replace(/\/+$/, "") : path;
  return STAT_BAR_PATHS.includes(clean);
}

/** How far you must scroll before the bar reacts, so a tiny wobble doesn't flicker it. */
const SCROLL_STEP = 12;
/** Near the top of a list the bar always shows. */
const TOP_ZONE = 48;

/** Next hidden state after one scroll, from the last and new scroll positions. */
export function nextStatBarHidden(hidden: boolean, lastTop: number, top: number): boolean {
  if (top <= TOP_ZONE) return false;
  const delta = top - lastTop;
  if (delta > SCROLL_STEP) return true;
  if (delta < -SCROLL_STEP) return false;
  return hidden;
}

/** Watches every scrolling list on the page while `enabled`. */
export function useHideOnScroll(enabled: boolean): boolean {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (!enabled) {
      setHidden(false);
      return;
    }
    const last = new WeakMap<EventTarget, number>();
    const onScroll = (e: Event) => {
      const el = e.target as HTMLElement | Document | null;
      if (!el) return;
      const top = el instanceof Document ? el.scrollingElement?.scrollTop ?? 0 : (el as HTMLElement).scrollTop ?? 0;
      const prev = last.get(el) ?? top;
      last.set(el, top);
      setHidden((h) => nextStatBarHidden(h, prev, top));
    };
    // Scroll events don't bubble, so listen in the capture phase.
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", onScroll, { capture: true } as EventListenerOptions);
  }, [enabled]);
  return hidden;
}
