/**
 * Skrim Frame — how photos and videos sit in the Pulse feed.
 *
 *  - Keeps each photo/video's own shape, between wide 1.91:1 and tall 4:5
 *    (like a print, not a forced square), so nothing important is cropped.
 *  - Never taller than 75% of the screen, so the whole post (name, caption,
 *    reactions) fits on screen together.
 *  - Shapes outside that range are shown whole over a soft blurred copy of
 *    themselves instead of being cut.
 *  - "Ambient glow": a blurred halo of the image's own colours spreads
 *    around the frame, so every post is lit by its own picture.
 */
import React, { useState } from 'react';

export const MIN_RATIO = 4 / 5; // tallest
export const MAX_RATIO = 1.91; // widest
export const MAX_HEIGHT_VH = 75;

export function clampRatio(r: number): number {
  if (!Number.isFinite(r) || r <= 0) return 1;
  return Math.min(MAX_RATIO, Math.max(MIN_RATIO, r));
}

/** Reads a photo's/video's real shape once it loads. */
export function useMediaShape(initialRatio = 1) {
  const [natural, setNatural] = useState<number | null>(null);
  const ratio = clampRatio(natural ?? initialRatio);
  // Inside the allowed range the media fills the frame exactly; outside it
  // the media is shown whole (contain) over a blurred copy.
  const fitsExactly = natural == null || Math.abs(ratio - natural) < 0.01;
  return {
    ratio,
    fitsExactly,
    onImgLoad: (e: React.SyntheticEvent<HTMLImageElement>) => {
      const i = e.currentTarget;
      if (i.naturalWidth && i.naturalHeight) setNatural(i.naturalWidth / i.naturalHeight);
    },
    onVideoMeta: (e: React.SyntheticEvent<HTMLVideoElement>) => {
      const v = e.currentTarget;
      if (v.videoWidth && v.videoHeight) setNatural(v.videoWidth / v.videoHeight);
    },
  };
}

/**
 * The frame itself. `children` is the media area (the element with the
 * post's handlers); it fills the frame. `glowSrc` is an image used for the
 * ambient glow (the photo, or a video's poster) — omit for none.
 */
export function SkrimFrame({ ratio, glowSrc, children }: { ratio: number; glowSrc?: string | null; children: React.ReactNode }) {
  return (
    <div className="relative px-3">
      <div
        className="relative mx-auto"
        style={{ width: `min(100%, calc(${MAX_HEIGHT_VH}vh * ${ratio}))`, aspectRatio: String(ratio) }}
      >
        {glowSrc && (
          <img
            src={glowSrc}
            alt=""
            aria-hidden
            className="pointer-events-none absolute -inset-3 h-[calc(100%+1.5rem)] w-[calc(100%+1.5rem)] select-none rounded-[2rem] object-cover opacity-50 blur-2xl saturate-150 motion-safe:transition-opacity"
          />
        )}
        <div className="absolute inset-0 overflow-hidden rounded-2xl bg-black ring-1 ring-white/10 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)]">
          {children}
        </div>
      </div>
    </div>
  );
}

/** Blurred copy of the media, shown behind it when its shape is outside the frame's range. */
export function FrameBackdrop({ src }: { src?: string | null }) {
  if (!src) return null;
  return <img src={src} alt="" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full scale-110 select-none object-cover opacity-70 blur-xl" />;
}
