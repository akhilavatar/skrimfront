/**
 * src/lib/e2e/calling/activeSpeaker.ts
 *
 * Signaling Phase 3e: active speaker detection for group calls. Uses the
 * Web Audio API (`AudioContext` + `AnalyserNode`) on each remote
 * participant's audio track to estimate speaking volume, so
 * callEngine.ts/callStore.ts can surface "who's currently talking" in the
 * participant list UI.
 *
 * Deliberately simple: this is a volume/energy estimate (RMS of the time
 * -domain waveform), not a proper voice-activity-detection (VAD) model —
 * good enough to highlight a currently-loud participant, not a robust
 * speech/non-speech classifier. One `SpeakerLevelMonitor` instance per
 * remote participant; callEngine.ts creates one when a participant's
 * remote stream arrives and disposes it when they leave.
 */

const FFT_SIZE = 512;
/** Smoothing factor for the exponential moving average applied to raw levels — reduces flicker in the UI without adding real latency. */
const SMOOTHING = 0.6;
/** Below this smoothed level, a participant is considered silent regardless of who's "loudest" — avoids a near-silent participant winning by default when everyone is quiet. */
const SILENCE_FLOOR = 0.02;

export class SpeakerLevelMonitor {
  private readonly audioContext: AudioContext;
  private readonly analyser: AnalyserNode;
  private readonly source: MediaStreamAudioSourceNode;
  private readonly dataArray: Uint8Array;
  private smoothedLevel = 0;
  private rafHandle: number | null = null;
  private disposed = false;

  constructor(
    stream: MediaStream,
    private readonly onLevel: (level: number) => void,
  ) {
    this.audioContext = new AudioContext();
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = FFT_SIZE;
    this.source = this.audioContext.createMediaStreamSource(stream);
    this.source.connect(this.analyser);
    this.dataArray = new Uint8Array(this.analyser.fftSize);
    this.tick();
  }

  private tick = (): void => {
    if (this.disposed) return;

    this.analyser.getByteTimeDomainData(this.dataArray);

    // RMS of the time-domain waveform, normalized to roughly 0..1.
    let sumSquares = 0;
    for (let i = 0; i < this.dataArray.length; i++) {
      const normalized = (this.dataArray[i] - 128) / 128;
      sumSquares += normalized * normalized;
    }
    const rms = Math.sqrt(sumSquares / this.dataArray.length);

    this.smoothedLevel = SMOOTHING * this.smoothedLevel + (1 - SMOOTHING) * rms;
    this.onLevel(this.smoothedLevel < SILENCE_FLOOR ? 0 : Math.min(1, this.smoothedLevel * 4));

    this.rafHandle = requestAnimationFrame(this.tick);
  };

  dispose(): void {
    this.disposed = true;
    if (this.rafHandle !== null) cancelAnimationFrame(this.rafHandle);
    this.source.disconnect();
    this.analyser.disconnect();
    void this.audioContext.close();
  }
}

/** Given each participant's current audio level, returns the userId of the loudest one above the silence floor, or `null` if everyone is quiet. */
export function findActiveSpeaker(levels: ReadonlyMap<string, number>): string | null {
  let loudestUserId: string | null = null;
  let loudestLevel = SILENCE_FLOOR;

  for (const [userId, level] of levels) {
    if (level > loudestLevel) {
      loudestLevel = level;
      loudestUserId = userId;
    }
  }

  return loudestUserId;
}
