/**
 * src/lib/streaming/streamTransport.ts
 *
 * Phase 11.5. StreamSignaling (streamSignaling.ts) needs a
 * StreamSignalingTransport (types.ts) to actually send/receive anything —
 * nothing in the app ever supplied one, which is the other half of why
 * nothing mounted the streaming module (the other half being no screen
 * mounting the components at all — see src/screens/LiveStreamScreen.tsx).
 *
 * Rather than opening a SECOND WebSocket connection to skrimchat-signaling
 * for the same room a live stream's video/audio already needs
 * (callEngine.joinGroupCall — a stream's host/guests are, under the hood,
 * a real group call in that room, exactly as streamSignaling.ts's own
 * guest-approved handler already assumes), this rides the exact same
 * persistent connection/room-join callEngine already holds open. raise-
 * hand/reactions (Phase 11) already prove this pattern works for
 * arbitrary room-scoped message types alongside the media path — this is
 * the same idea generalized via callEngine's new `sendRelayMessage`/
 * `"unhandledMessage"` (Phase 11.5 additions, see callEngine.ts) instead
 * of hardcoding each message type into callEngine itself the way raise-
 * hand/reactions were.
 *
 * Caller contract: whichever room's stream messages this transport should
 * carry must already be the room callEngine has joined (i.e.
 * `callEngine.joinGroupCall(roomId, ...)` — or the guest-approved path —
 * must run before/alongside constructing a StreamSignaling with this
 * transport). This transport doesn't join anything itself; it only relays.
 */
import { callEngine } from "../e2e/calling/callEngine.js";
import type { OutgoingStreamMessage, StreamSignalingTransport } from "./types.js";

export function createCallEngineStreamTransport(): StreamSignalingTransport {
  return {
    send(message: OutgoingStreamMessage): void {
      callEngine.sendRelayMessage(message as unknown as Record<string, unknown>);
    },
    on(type, handler) {
      return callEngine.on("unhandledMessage", (data: any) => {
        if (data?.type === type) handler(data);
      });
    },
  };
}
