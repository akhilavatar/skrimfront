/**
 * 3D round S2/S3 — a frame with depth around a Spark or a Pulse post: the
 * photo sits a little inside the frame, the frame stands out in front of it,
 * and the two lean together with the phone (CSS 3D, no three.js).
 *
 * No frame: the content is returned exactly as it was. Reduced motion or the
 * section's 3D turned off: the frame still shows, flat.
 */
import React, { useState } from 'react';
import { Tilt3D, Tilt3DLayer } from './Tilt3D';
import { prefers3D, SPARK_3D_KEY } from '../../lib/threeD';
import { isFrame3D, type Frame3D as FrameId } from '../../lib/sparkDecorations';

export const FRAME_3D_META: Record<FrameId, { label: string }> = {
  neon: { label: 'Neon' },
  gold: { label: 'Gold' },
  festival: { label: 'Festival lights' },
  polaroid: { label: 'Polaroid' },
};

/** The look of each frame, drawn as a layer in front of the photo. */
function frameStyle(f: FrameId): React.CSSProperties {
  switch (f) {
    case 'neon':
      return { border: '3px solid #B026FF', boxShadow: '0 0 18px #B026FF, inset 0 0 14px #00F0FF', borderRadius: 22 };
    case 'gold':
      return { border: '10px solid transparent', borderImage: 'linear-gradient(135deg,#fff3c4,#ffc93c 30%,#b77900 55%,#ffe28a 80%,#c98a00) 1', boxShadow: '0 8px 24px rgba(0,0,0,0.5)' };
    case 'festival':
      return { border: '8px dotted #ffd34d', borderRadius: 20, boxShadow: '0 0 16px rgba(255,179,0,0.7), inset 0 0 10px rgba(255,45,135,0.5)' };
    case 'polaroid':
      return { borderStyle: 'solid', borderColor: '#f7f5ef', borderWidth: '12px 12px 44px 12px', borderRadius: 4, boxShadow: '0 10px 28px rgba(0,0,0,0.55)' };
  }
}

export function Frame3D({ frame, children, fill = false, maxDeg = 6, prefKey = SPARK_3D_KEY, className = '' }: { frame: unknown; children: React.ReactNode; fill?: boolean; maxDeg?: number; prefKey?: string; className?: string }) {
  const [on] = useState(() => prefers3D(prefKey));
  if (!isFrame3D(frame)) return <>{children}</>;
  const inset = frame === 'polaroid' ? '7%' : '5%';
  return (
    <Tilt3D fill={fill} still={!on} shine={false} maxDeg={maxDeg} askButton={false} className={className} ariaLabel={`${FRAME_3D_META[frame].label} frame`}>
      <div className={fill ? 'absolute inset-0' : 'relative'} style={{ padding: inset, background: 'radial-gradient(circle at 50% 40%, #1c1530, #07060f)' }}>
        <div className={`relative overflow-hidden ${fill ? 'w-full h-full' : ''}`} style={{ borderRadius: frame === 'polaroid' ? 2 : 16 }}>
          {children}
        </div>
        <Tilt3DLayer depth={28} className="absolute pointer-events-none" style={{ inset: `calc(${inset} - 10px)`, ...frameStyle(frame) }}>
          <span />
        </Tilt3DLayer>
      </div>
    </Tilt3D>
  );
}

/** 3D round S3: just the frame's edge over a photo, flat (for the feed, where many posts scroll by). */
export function FrameEdge({ frame }: { frame: unknown }) {
  if (!isFrame3D(frame)) return null;
  return <div aria-hidden="true" className="absolute inset-0 pointer-events-none z-[5]" style={frameStyle(frame)} />;
}

export default Frame3D;
