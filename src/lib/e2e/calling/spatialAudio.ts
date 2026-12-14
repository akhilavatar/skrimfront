/**
 * src/lib/e2e/calling/spatialAudio.ts
 *
 * Signaling Phase 11: stereo-panned "spatial" audio for group call
 * participants — purely client-side (Web Audio API), no signaling or
 * media-topology involvement at all, so it behaves identically for mesh
 * and SFU rooms (it operates on the already-decoded MediaStream either
 * path hands to callStore, after Phase 10's frame decryption has already
 * happened — this never touches encrypted bytes).
 *
 * Approach: route each remote participant's audio through a
 * StereoPannerNode into a MediaStreamAudioDestinationNode, and use THAT
 * destination's stream (not the original) for playback — rather than
 * playing the original stream AND the Web Audio graph simultaneously
 * (which would double the audio). The returned `outputStream` combines
 * the panned audio with the ORIGINAL video track (if any) unchanged, so
 * callers can swap it straight into an existing <video>/<audio> element's
 * srcObject with no other change needed.
 */

export interface SpatialAudioHandle {
  /** The stream to actually bind to a <video>/<audio> element instead of the original — panned audio + original video track(s), if any. */
  outputStream: MediaStream;
  /** -1 (full left) to 1 (full right). */
  setPan(value: number): void;
  dispose(): void;
}

/**
 * Deterministically spreads N participants evenly across the stereo
 * field (e.g. 2 people -> hard left/right, 3 -> left/center/right, etc.)
 * so the same call always sounds the same regardless of join order —
 * sorted by userId rather than join time for that determinism.
 */
export function computeStereoPositions(userIds: string[]): Map<string, number> {
  const sorted = [...userIds].sort();
  const positions = new Map<string, number>();
  if (sorted.length <= 1) {
    if (sorted.length === 1) positions.set(sorted[0], 0);
    return positions;
  }
  sorted.forEach((userId, i) => {
    // Evenly spaced from -1 to 1 across however many participants there are.
    positions.set(userId, (i / (sorted.length - 1)) * 2 - 1);
  });
  return positions;
}

let sharedAudioContext: AudioContext | null = null;
function getAudioContext(): AudioContext {
  if (!sharedAudioContext) {
    sharedAudioContext = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  }
  return sharedAudioContext;
}

/**
 * Applies stereo panning to `sourceStream`'s audio track(s). A no-op
 * (returns a handle whose outputStream is just the original stream) if
 * the stream has no audio track — nothing to pan, and video-only streams
 * (e.g. someone who joined muted) shouldn't be routed through Web Audio
 * for no reason.
 */
export function applySpatialAudio(sourceStream: MediaStream, initialPan: number): SpatialAudioHandle {
  const audioTracks = sourceStream.getAudioTracks();
  if (audioTracks.length === 0) {
    return { outputStream: sourceStream, setPan: () => {}, dispose: () => {} };
  }

  const audioContext = getAudioContext();
  const source = audioContext.createMediaStreamSource(new MediaStream(audioTracks));
  const panner = audioContext.createStereoPanner();
  panner.pan.value = initialPan;
  const destination = audioContext.createMediaStreamDestination();
  source.connect(panner).connect(destination);

  const outputStream = new MediaStream([...destination.stream.getAudioTracks(), ...sourceStream.getVideoTracks()]);

  return {
    outputStream,
    setPan: (value) => {
      panner.pan.value = value;
    },
    dispose: () => {
      try {
        source.disconnect();
        panner.disconnect();
      } catch (e) {}
    },
  };
}
