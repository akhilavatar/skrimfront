/**
 * Improvements round 3 (DIS-I05, VIB-I05): helpers for a sideways row of
 * pills or tabs. The chosen pill scrolls into the middle of view, and the
 * right edge fades so people can tell there's more to scroll.
 */
import { useEffect, type RefObject } from 'react';

export const PILL_BAR_FADE_STYLE = {
  WebkitMaskImage: 'linear-gradient(to right, #000 0, #000 calc(100% - 32px), transparent 100%)',
  maskImage: 'linear-gradient(to right, #000 0, #000 calc(100% - 32px), transparent 100%)',
} as const;

/** Keep the pill with `data-pill-id={activeId}` in view inside `ref`. */
export function useActivePillInView(ref: RefObject<HTMLElement | null>, activeId: string | null | undefined): void {
  useEffect(() => {
    const row = ref.current;
    if (!row || !activeId) return;
    const pill = row.querySelector<HTMLElement>(`[data-pill-id="${CSS.escape(activeId)}"]`);
    if (!pill || typeof pill.scrollIntoView !== 'function') return;
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    pill.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  }, [ref, activeId]);
}
