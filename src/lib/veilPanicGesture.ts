/**
 * src/lib/veilPanicGesture.ts
 *
 * The actual client-side panic-lock TRIGGER detection — per
 * veilPanicLockSchemas.ts's own doc comment, the server treats `gesture` as
 * an opaque, client-chosen id it never interprets; this module is what
 * defines and detects that gesture for real.
 *
 * Chosen gesture: pressing Escape 3 times within 1.5 seconds. Picked over a
 * tap-based gesture because Veil's existing interaction patterns already
 * use a physical/key gesture for a similar "get out fast" affordance
 * (Stealth Mode's own triple-tap-to-REVEAL, VeilScreen.tsx/
 * VeilSettings.tsx's StealthModeScreen) — panic lock is the inverse
 * ("get out fast"), and a keyboard shortcut is discoverable/documented in
 * settings (see PANIC_GESTURE_LABEL below, shown verbatim in
 * VeilSettings.tsx) without requiring a dedicated on-screen hit target the
 * way a tap gesture would.
 */

export const PANIC_GESTURE_ID = "escape-x3";
export const PANIC_GESTURE_LABEL = "Press ESC 3 times quickly";

const WINDOW_MS = 1500;
const REQUIRED_PRESSES = 3;

/**
 * Starts listening for the panic gesture; calls `onTrigger` at most once per
 * qualifying burst (the internal press buffer resets immediately after
 * firing, so holding/mashing Escape doesn't fire repeatedly). Returns an
 * unsubscribe function for the caller's own cleanup effect.
 */
export function watchForPanicGesture(onTrigger: () => void): () => void {
  let pressTimestamps: number[] = [];

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    const now = Date.now();
    pressTimestamps = pressTimestamps.filter((t) => now - t < WINDOW_MS);
    pressTimestamps.push(now);
    if (pressTimestamps.length >= REQUIRED_PRESSES) {
      pressTimestamps = [];
      onTrigger();
    }
  };

  window.addEventListener("keydown", handleKeyDown);
  return () => window.removeEventListener("keydown", handleKeyDown);
}
