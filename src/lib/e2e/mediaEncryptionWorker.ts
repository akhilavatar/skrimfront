/**
 * src/lib/e2e/mediaEncryptionWorker.ts
 *
 * Encryption Phase E4: the Worker-side half of the `RTCRtpScriptTransform`
 * path (see mediaEncryption.ts's module doc comment for the full
 * architecture). Runs entirely inside a dedicated Worker — imports the
 * SAME DOM-free core (mediaEncryptionCore.ts) the main-thread
 * `createEncodedStreams` path uses, so the actual encrypt/decrypt/replay
 * logic is identical regardless of which capability a given browser
 * exposes.
 *
 * Per the `RTCRtpScriptTransform` spec, this file only needs to set
 * `self.onrtctransform`; the browser instantiates a `transformer` object
 * carrying the `options` the main thread passed to `new
 * RTCRtpScriptTransform(worker, options, transferables)`
 * (mediaEncryption.ts's `createScriptTransform`) and the `readable`/
 * `writable` streams to actually pipe encoded frames through.
 *
 * TypeScript note: `RTCTransformEvent`/`self.onrtctransform` aren't yet
 * part of the standard `lib.dom.d.ts` (a very recently standardized API
 * at the time of writing) — this file declares the minimal shape it
 * actually uses rather than pulling in a third-party types package,
 * consistent with how mediaEncryption.ts handles `RTCRtpScriptTransform`
 * itself for the same reason.
 */

import { MediaKeyRing, ReplayWindow, FrameCounter, encryptFrame, decryptFrame } from "./mediaEncryptionCore.js";

interface EncodedFrameLike {
  data: ArrayBuffer;
}

interface TransformerOptions {
  role: "sender" | "receiver";
  port: MessagePort;
  initialKey?: CryptoKey;
  initialIvSalt?: Uint8Array;
}

interface RtcTransformer {
  readable: ReadableStream<EncodedFrameLike>;
  writable: WritableStream<EncodedFrameLike>;
  options: TransformerOptions;
}

interface RtcTransformEvent extends Event {
  transformer: RtcTransformer;
}

type KeyRotationMessage = { type: "rotate-key"; key: CryptoKey; ivSalt: Uint8Array } | { type: "dispose" };

function handleTransform(transformer: RtcTransformer): void {
  const { role, port, initialKey, initialIvSalt } = transformer.options;

  const keyRing = new MediaKeyRing();
  if (initialKey && initialIvSalt) keyRing.installKey(initialKey, initialIvSalt);

  let disposed = false;
  port.onmessage = (event: MessageEvent<KeyRotationMessage>) => {
    if (event.data.type === "rotate-key") {
      keyRing.installKey(event.data.key, event.data.ivSalt);
    } else if (event.data.type === "dispose") {
      disposed = true;
    }
  };
  port.start();

  if (role === "sender") {
    const counter = new FrameCounter();
    const transformStream = new TransformStream<EncodedFrameLike, EncodedFrameLike>({
      transform: async (frame, controller) => {
        if (disposed) return;
        const encrypted = await encryptFrame(keyRing, counter, frame.data);
        if (encrypted) frame.data = encrypted;
        controller.enqueue(frame);
      },
    });
    void transformer.readable
      .pipeThrough(transformStream)
      .pipeTo(transformer.writable)
      .catch(() => {
        // Pipe closed (track ended) — not an error worth surfacing here.
      });
    return;
  }

  const replayWindow = new ReplayWindow();
  const transformStream = new TransformStream<EncodedFrameLike, EncodedFrameLike>({
    transform: async (frame, controller) => {
      if (disposed) return;
      const result = await decryptFrame(keyRing, replayWindow, frame.data);
      if (result.outcome === "decrypted") {
        frame.data = result.plaintext;
        controller.enqueue(frame);
      }
      // Non-decrypted outcomes are dropped silently — same reasoning as
      // mediaEncryption.ts's main-thread receiver path.
    },
  });
  void transformer.readable
    .pipeThrough(transformStream)
    .pipeTo(transformer.writable)
    .catch(() => {
      // See the sender-side note above.
    });
}

(self as unknown as { onrtctransform: ((event: RtcTransformEvent) => void) | null }).onrtctransform = (
  event: RtcTransformEvent,
) => {
  handleTransform(event.transformer);
};
