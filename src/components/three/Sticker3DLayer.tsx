/**
 * 3D round S1 — a Spark's pop-out stickers, drawn over the photo or video.
 *
 * 2.5D round 11: no three.js. Each sticker is a die-cut sticker in layers:
 * its picture with a white cut edge, a soft shadow under it and a moving
 * shine, gently bobbing (or turning, when saved with `spin`) in CSS. It shows
 * the same on every phone and laptop, with nothing to download. Animation
 * pauses while this Spark isn't the one on screen (`active` false) and stays
 * still on reduced motion. Touches pass through to the Spark (tap to skip
 * still works). The saved data is unchanged, so stickers on Sparks already
 * posted keep showing. (The file keeps its old name.)
 */
import React, { useState } from 'react';
import { reducedMotion } from '../../lib/threeD';
import { STICKER_3D_META, type Sticker3D } from '../../lib/three/stickerList';

const KEYFRAMES = `
@keyframes skrimStickerBob { 0%,100% { transform: translate(-50%,-50%) translateY(0) rotate(-4deg); } 50% { transform: translate(-50%,-50%) translateY(-7%) rotate(4deg); } }
@keyframes skrimStickerTurn { 0% { transform: translate(-50%,-50%) perspective(400px) rotateY(-28deg); } 50% { transform: translate(-50%,-50%) perspective(400px) rotateY(28deg); } 100% { transform: translate(-50%,-50%) perspective(400px) rotateY(-28deg); } }
@keyframes skrimStickerShine { 0%,100% { opacity: 0; transform: translateX(-60%); } 45% { opacity: .55; } 60% { opacity: 0; transform: translateX(60%); } }
`;

export function Sticker3DLayer({ stickers, active = true }: { stickers: Sticker3D[] | undefined; active?: boolean }) {
  const list = stickers ?? [];
  const [still] = useState(() => reducedMotion());
  if (list.length === 0) return null;
  const label = list.map((s) => STICKER_3D_META[s.id]?.label).filter(Boolean).join(', ');
  const moving = active && !still;
  return (
    <div className="absolute inset-0 pointer-events-none z-[1]" role="img" aria-label={`Stickers: ${label}`}>
      <style>{KEYFRAMES}</style>
      {list.map((s, i) => {
        const px = Math.round(52 * s.size);
        return (
          <span
            key={i}
            aria-hidden="true"
            className="absolute select-none"
            style={{
              left: `${s.x}%`,
              top: `${s.y}%`,
              width: px,
              height: px,
              transform: 'translate(-50%, -50%)',
              animation: moving ? `${s.spin ? 'skrimStickerTurn' : 'skrimStickerBob'} ${3 + i * 0.4}s ease-in-out infinite` : 'none',
            }}
          >
            {/* Shadow on the Spark under the sticker */}
            <span className="absolute left-1/2 -translate-x-1/2 rounded-full bg-black/40 blur-[3px]" style={{ bottom: -px * 0.12, width: px * 0.7, height: px * 0.16 }} />
            {/* The sticker: picture with a white die-cut edge */}
            <span
              className="absolute inset-0 flex items-center justify-center leading-none"
              style={{
                fontSize: px * 0.78,
                filter: 'drop-shadow(2px 0 0 #fff) drop-shadow(-2px 0 0 #fff) drop-shadow(0 2px 0 #fff) drop-shadow(0 -2px 0 #fff) drop-shadow(0 4px 4px rgba(0,0,0,0.45))',
              }}
            >
              {STICKER_3D_META[s.id]?.emoji}
            </span>
            {/* A shine that sweeps across now and then */}
            {moving && (
              <span className="absolute inset-0 overflow-hidden rounded-full mix-blend-screen">
                <span className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent" style={{ animation: `skrimStickerShine ${4 + i}s ease-in-out infinite` }} />
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

export default Sticker3DLayer;
