/**
 * src/store/bottomTabsStore.ts
 *
 * Round 13 (VEL-B03, VEL-B18): lets a full-screen view hide the phone's
 * bottom tab bar while it is open, so the bar doesn't sit on top of its
 * message box, buttons or sheet. Several views can ask at once; the bar
 * comes back when the last one closes.
 */
import { useEffect } from "react";
import { create } from "zustand";

interface BottomTabsState {
  hideRequests: number;
  hide(): void;
  show(): void;
}

export const useBottomTabsStore = create<BottomTabsState>((set) => ({
  hideRequests: 0,
  hide: () => set((s) => ({ hideRequests: s.hideRequests + 1 })),
  show: () => set((s) => ({ hideRequests: Math.max(0, s.hideRequests - 1) })),
}));

/** Hides the bottom tab bar while `active` is true and the caller is mounted. */
export function useHideBottomTabs(active = true): void {
  useEffect(() => {
    if (!active) return;
    useBottomTabsStore.getState().hide();
    return () => useBottomTabsStore.getState().show();
  }, [active]);
}
