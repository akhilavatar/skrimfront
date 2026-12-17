/**
 * Improvement round 5 (CALL-I09, CALL-I02, CALL-I05): everything that sits
 * over the app for 1:1 calls.
 *
 * - Loads the voice and video call screens the first time a call starts
 *   (opening a chat warms them up), then keeps them mounted.
 * - Rings while a call is coming in.
 * - Shows the call-ended card.
 */
import React, { Suspense, useEffect, useState } from "react";
import { useCallStore } from "../../store/callStore";
import { loadAudioCallScreen, loadVideoCallScreen } from "../../lib/calling/callScreensLoader";
import { startRinging } from "../../lib/calling/incomingRing";
import { RouteErrorBoundary } from "../RouteErrorBoundary";
import { CallEndedCard } from "./CallEndedCard";

const AudioCallScreen = React.lazy(loadAudioCallScreen);
const VideoCallScreen = React.lazy(loadVideoCallScreen);

function useIncomingRing(): void {
  const ringing1to1 = useCallStore((s) => s.isActive && s.state === "incoming" && !s.isGroupCall);
  const name = useCallStore((s) => s.contact?.name || "Someone");
  const type = useCallStore((s) => s.type);
  const groupRing = useCallStore((s) => s.incomingGroupRing);

  useEffect(() => {
    if (ringing1to1) return startRinging({ name, video: type === "video" });
    if (groupRing) return startRinging({ name: groupRing.groupName, video: groupRing.type === "video", group: true });
    return undefined;
  }, [ringing1to1, name, type, groupRing]);

  // Accept / Decline pressed on the notification.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type !== "CALL_ACTION") return;
      const s = useCallStore.getState();
      if (s.isActive && s.state === "incoming") {
        if (event.data.action === "accept") s.acceptCall();
        else if (event.data.action === "decline") s.declineCall();
        return;
      }
      if (s.incomingGroupRing) {
        if (event.data.action === "decline") s.dismissGroupRing();
        else if (event.data.action === "accept") {
          const joined = s.answerGroupRing();
          const nav = (window as any).__skrimNavigate;
          if (joined && typeof nav === "function") nav(`/chat/${joined.roomId}`);
        }
      }
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, []);
}

export function CallScreensHost() {
  const active = useCallStore((s) => s.isActive);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (active) setLoaded(true);
  }, [active]);
  useIncomingRing();

  return (
    <>
      {(loaded || active) && (
        <Suspense fallback={null}>
          {/* TRM-B24: a crash in a call overlay must not take the whole app down. */}
          <RouteErrorBoundary compact><AudioCallScreen /></RouteErrorBoundary>
          <RouteErrorBoundary compact><VideoCallScreen /></RouteErrorBoundary>
        </Suspense>
      )}
      <CallEndedCard />
    </>
  );
}

export default CallScreensHost;
