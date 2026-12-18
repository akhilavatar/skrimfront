/**
 * Improvement round 5 (CALL-I07): keeps the screen on while a call is live,
 * and takes the lock again if the app comes back to the front.
 */
import { useEffect } from "react";

export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    let lock: any = null;
    let cancelled = false;
    const take = async () => {
      try {
        if (document.visibilityState !== "visible") return;
        lock = await (navigator as any).wakeLock.request("screen");
        if (cancelled) void lock.release().catch(() => {});
      } catch {
        // Not allowed here (low battery, browser setting); the call goes on.
      }
    };
    void take();
    const onVisible = () => {
      if (document.visibilityState === "visible") void take();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      if (lock) void lock.release().catch(() => {});
    };
  }, [active]);
}
