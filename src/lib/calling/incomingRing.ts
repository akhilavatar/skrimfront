/**
 * Improvement round 5 (CALL-I02): an incoming call now rings.
 *
 * While a call rings this plays a soft two-tone ring (made in the browser,
 * no sound file), vibrates on phones, flashes the tab title, and, when the
 * app is in the background and notifications are allowed, shows a
 * notification with Accept and Decline. Everything stops the moment the
 * call is answered, declined or ends.
 */

export const RING_VIBRATE_PATTERN = [400, 200, 400];
export const RING_REPEAT_MS = 3000;
const TITLE_FLASH_MS = 1000;

export interface RingInfo {
  name: string;
  video: boolean;
  group?: boolean;
}

/** The tab title on each flash tick: the call line, then the page's own title. */
export function ringTitle(info: RingInfo, tick: number, original: string): string {
  if (tick % 2 === 1) return original;
  const what = info.video ? "video call" : "call";
  return info.group ? `📞 ${info.name}: group ${what}` : `📞 ${info.name} is calling`;
}

/** The notification's title and body. */
export function ringNotificationText(info: RingInfo): { title: string; body: string } {
  const what = info.video ? "Video call" : "Voice call";
  return info.group
    ? { title: `${info.name}`, body: `Group ${what.toLowerCase()} on SkrimChat` }
    : { title: info.name, body: `${what} on SkrimChat` };
}

function playRingBurst(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, now);
  gain.connect(ctx.destination);
  // Two short rings, each a soft 440 Hz + 480 Hz chord.
  for (const start of [0, 0.6]) {
    for (const freq of [440, 480]) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      osc.connect(gain);
      osc.start(now + start);
      osc.stop(now + start + 0.4);
    }
    gain.gain.setValueAtTime(0, now + start);
    gain.gain.linearRampToValueAtTime(0.08, now + start + 0.05);
    gain.gain.setValueAtTime(0.08, now + start + 0.35);
    gain.gain.linearRampToValueAtTime(0, now + start + 0.4);
  }
}

const NOTIFICATION_TAG = "skrim-incoming-call";

async function showRingNotification(info: RingInfo): Promise<void> {
  if (typeof document === "undefined" || !document.hidden) return;
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const { title, body } = ringNotificationText(info);
  try {
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (reg) {
      await reg.showNotification(title, {
        body,
        tag: NOTIFICATION_TAG,
        requireInteraction: true,
        data: { kind: "incoming-call" },
        // Accept / Decline buttons where the browser supports them.
        actions: [
          { action: "accept", title: "Accept" },
          { action: "decline", title: "Decline" },
        ],
      } as NotificationOptions);
      return;
    }
    const n = new Notification(title, { body, tag: NOTIFICATION_TAG, requireInteraction: true });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    // Notifications are a nice-to-have; the in-app ring still shows.
  }
}

async function closeRingNotification(): Promise<void> {
  try {
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    const open = reg ? await reg.getNotifications({ tag: NOTIFICATION_TAG }) : [];
    open.forEach((n) => n.close());
  } catch {
    // nothing to close
  }
}

/** Starts ringing; returns a function that stops everything. */
export function startRinging(info: RingInfo): () => void {
  const original = typeof document !== "undefined" ? document.title : "";
  let tick = 0;
  let ctx: AudioContext | null = null;
  try {
    const Ctor = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (Ctor) ctx = new Ctor();
  } catch {
    ctx = null;
  }
  const ring = () => {
    try {
      if (ctx) {
        void ctx.resume().catch(() => {});
        playRingBurst(ctx);
      }
    } catch {
      // The browser may block sound before the first tap; vibration and the title still work.
    }
    try {
      navigator.vibrate?.(RING_VIBRATE_PATTERN);
    } catch {
      // no vibration on this device
    }
  };
  ring();
  const ringTimer = setInterval(ring, RING_REPEAT_MS);
  const titleTimer = setInterval(() => {
    tick += 1;
    document.title = ringTitle(info, tick, original);
  }, TITLE_FLASH_MS);
  document.title = ringTitle(info, 0, original);
  void showRingNotification(info);
  // If the app goes to the background while ringing, show the notification then.
  const onVisibility = () => {
    if (document.hidden) void showRingNotification(info);
  };
  document.addEventListener("visibilitychange", onVisibility);

  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    clearInterval(ringTimer);
    clearInterval(titleTimer);
    document.removeEventListener("visibilitychange", onVisibility);
    document.title = original;
    try {
      navigator.vibrate?.(0);
    } catch {
      // ignore
    }
    void ctx?.close().catch(() => {});
    void closeRingNotification();
  };
}
