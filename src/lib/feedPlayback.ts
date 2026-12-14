/**
 * Decides which ONE feed post plays its sound/video at a time.
 *
 * Before, every card decided for itself ("play when 60% of me is visible"),
 * which meant (a) two short posts on screen both played their songs at
 * once, and (b) a tall photo/video card could never be 60% visible, so it
 * never started. Now every playable card registers here and only the card
 * that best fills the screen is active.
 *
 * A card's "fill" is how much of it is visible compared with the smaller of
 * its own height and the screen height, so a card taller than the screen
 * counts as fully in view when it fills the screen.
 */
import { useEffect, useRef, useState, type RefObject } from 'react';

interface Candidate {
  el: HTMLElement;
  setActive: (active: boolean) => void;
}

/** Minimum fill (0-1) before a post may play. */
export const MIN_FILL = 0.5;

const candidates = new Map<string, Candidate>();
let activeKey: string | null = null;
let frame = 0;
let listening = false;

/** How much of an element is in view, relative to min(its height, screen height). */
export function fillOf(rect: { top: number; bottom: number; height: number }, viewportHeight: number): number {
  const visible = Math.max(0, Math.min(rect.bottom, viewportHeight) - Math.max(rect.top, 0));
  if (visible <= 0 || rect.height <= 0) return 0;
  return Math.min(1, visible / Math.min(rect.height, viewportHeight));
}

/** Picks the winner from measured candidates: highest fill, then the one nearest the top. */
export function pickActive(measured: Array<{ key: string; fill: number; top: number }>): string | null {
  let best: { key: string; fill: number; top: number } | null = null;
  for (const m of measured) {
    if (m.fill < MIN_FILL) continue;
    if (!best || m.fill > best.fill + 0.01 || (Math.abs(m.fill - best.fill) <= 0.01 && m.top < best.top)) best = m;
  }
  return best ? best.key : null;
}

function recompute(): void {
  frame = 0;
  const vh = window.innerHeight || document.documentElement.clientHeight || 0;
  const measured = Array.from(candidates.entries()).map(([key, c]) => {
    const r = c.el.getBoundingClientRect();
    return { key, fill: fillOf(r, vh), top: r.top };
  });
  const next = pickActive(measured);
  if (next === activeKey) return;
  const prev = activeKey;
  activeKey = next;
  if (prev) candidates.get(prev)?.setActive(false);
  if (next) candidates.get(next)?.setActive(true);
}

function schedule(): void {
  if (!frame) frame = requestAnimationFrame(recompute);
}

function ensureListening(): void {
  if (listening) return;
  listening = true;
  // Capture phase catches scrolling inside the feed's own scroll container too.
  window.addEventListener('scroll', schedule, true);
  window.addEventListener('resize', schedule);
}

let seq = 0;

/**
 * Registers a playable card. Returns true while this card is the one that
 * should play. Pass enabled=false for cards with nothing to play.
 */
export function useFeedPlayback(ref: RefObject<HTMLElement | null>, enabled: boolean): boolean {
  const [active, setActive] = useState(false);
  const keyRef = useRef<string>('');
  if (!keyRef.current) keyRef.current = `card_${++seq}`;

  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el) {
      setActive(false);
      return;
    }
    const key = keyRef.current;
    ensureListening();
    candidates.set(key, { el, setActive });
    // Re-check whenever this card's visibility changes (layout shifts, images loading).
    const observer = new IntersectionObserver(schedule, { threshold: [0, 0.25, 0.5, 0.75, 1] });
    observer.observe(el);
    schedule();
    return () => {
      observer.disconnect();
      candidates.delete(key);
      if (activeKey === key) activeKey = null;
      setActive(false);
      schedule();
    };
  }, [ref, enabled]);

  return active;
}

/**
 * The user tapped play on this card: make it the one that plays (pausing
 * whichever card was playing). Scrolling later hands over normally.
 */
export function claimFeedPlayback(el: HTMLElement | null): void {
  if (!el) return;
  const entry = Array.from(candidates.entries()).find(([, c]) => c.el === el);
  if (!entry || entry[0] === activeKey) return;
  const prev = activeKey;
  activeKey = entry[0];
  if (prev) candidates.get(prev)?.setActive(false);
  entry[1].setActive(true);
}
