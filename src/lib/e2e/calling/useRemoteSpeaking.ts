// CALL-B09: "is the other person talking?" from their real audio level,
// instead of a timer. Always false while they're muted.
import { useEffect, useState } from "react";
import { SpeakerLevelMonitor } from "./activeSpeaker";

const SPEAKING_LEVEL = 0.15;

export function useRemoteSpeaking(stream: MediaStream | null, remoteMuted: boolean): boolean {
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => {
    setSpeaking(false);
    if (!stream || remoteMuted || stream.getAudioTracks().length === 0) return;
    let monitor: SpeakerLevelMonitor | null = null;
    try {
      monitor = new SpeakerLevelMonitor(stream, (level) => {
        const next = level >= SPEAKING_LEVEL;
        setSpeaking((prev) => (prev === next ? prev : next));
      });
    } catch {
      // No audio context available (old browser / tests): no indicator.
    }
    return () => monitor?.dispose();
  }, [stream, remoteMuted]);
  return speaking;
}
