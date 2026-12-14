/**
 * src/lib/e2e/deviceSessionWatcher.ts
 *
 * Phase 7: best-effort "new device" login notification.
 *
 * HONEST LIMITATION: skrimchat-signaling has no server-pushed event for
 * "a device just registered on your account" (confirmed by reading
 * keyRegistry.ts's /devices/register handler — it only writes to Postgres
 * and an audit log, no WS emit), and there is no app-wide persistent WS
 * connection this could listen on even if one existed (see
 * getSignalingUrl.ts's callers — every WebSocket in this app is scoped to
 * a single call or chat room, not app-lifetime). So this is diff-on-fetch,
 * not realtime: it compares the current GET /devices snapshot against the
 * last-seen device id set cached in localStorage, and surfaces an in-app
 * Signal for anything new. It only catches a new device between two calls
 * to checkForNewDevices() — not a device that registered and was then also
 * revoked before the next check ever ran.
 */

import { listMyDevices, getMyDeviceId } from "./deviceDirectory";
import { useSignalStore } from "../../store/signalStore";

const KNOWN_DEVICE_IDS_KEY = "skrimchat_known_device_ids_v1";

function getKnownDeviceIds(): Set<string> {
  try {
    const raw = localStorage.getItem(KNOWN_DEVICE_IDS_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

function saveKnownDeviceIds(ids: Set<string>): void {
  try {
    localStorage.setItem(KNOWN_DEVICE_IDS_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // best-effort only
  }
}

let checkInFlight: Promise<void> | null = null;

/**
 * Fetches this account's current device list and fires an in-app Signal
 * (type: 'alert' — ungated, unlike likes/comments/etc., since a security
 * notice should never be silenced by an unrelated content preference) for
 * any ACTIVE device not already in the locally-cached known-id set. Safe
 * to call repeatedly/concurrently — de-duped to a single in-flight run.
 */
export function checkForNewDevices(): Promise<void> {
  if (checkInFlight) return checkInFlight;
  checkInFlight = (async () => {
    try {
      const [myDeviceId, devices] = await Promise.all([getMyDeviceId(), listMyDevices()]);
      const known = getKnownDeviceIds();
      const isFirstRun = known.size === 0;
      const nowActive = devices.filter(d => d.status === "active");

      if (!isFirstRun) {
        const newOnes = nowActive.filter(d => d.deviceId !== myDeviceId && !known.has(d.deviceId));
        for (const device of newOnes) {
          await useSignalStore.getState().addSignal({
            type: "alert",
            user: "SkrimChat Security",
            avatar: "",
            text: `New device signed in: ${device.deviceName} (${device.platform}). Not you? Revoke it from Settings > Devices & Sessions.`,
            time: "now",
            createdAt: Date.now(),
          });
        }
      }

      saveKnownDeviceIds(new Set(nowActive.map(d => d.deviceId)));
    } catch (err) {
      console.warn("checkForNewDevices failed", err);
    } finally {
      checkInFlight = null;
    }
  })();
  return checkInFlight;
}
