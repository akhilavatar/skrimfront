/**
 * 3D round S1 — draws a Spark's 3D stickers on one see-through canvas over
 * the photo or video. While 3D loads, on phones without 3D, or if the Spark
 * section's 3D is turned off, each sticker shows as its emoji in the same
 * place. Touches pass through to the Spark (tap to skip still works).
 */
import React, { useEffect, useRef, useState } from 'react';
import { can3D, prefers3D, SPARK_3D_KEY } from '../../lib/threeD';
import { STICKER_3D_META, type Sticker3D } from '../../lib/three/stickerList';

const loadStickers = () => import('../../lib/three/stickers');

export function Sticker3DLayer({ stickers, active = true }: { stickers: Sticker3D[] | undefined; active?: boolean }) {
  const list = stickers ?? [];
  const [on] = useState(() => can3D() && prefers3D(SPARK_3D_KEY));
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLCanvasElement>(null);
  const handle = useRef<{ update(d: { stickers: Sticker3D[] }): void; dispose(): void } | null>(null);
  const key = JSON.stringify(list);

  // Draw only for the Spark on screen (the viewer keeps neighbours mounted).
  const show3D = on && !failed && active && list.length > 0;

  useEffect(() => {
    if (!show3D) return;
    let cancelled = false;
    loadStickers()
      .then(({ create }) => {
        if (cancelled || !ref.current) return;
        handle.current = create(ref.current, { stickers: list });
        setReady(true);
      })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; handle.current?.dispose(); handle.current = null; setReady(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show3D, key]);

  if (list.length === 0) return null;
  const label = list.map((s) => STICKER_3D_META[s.id]?.label).filter(Boolean).join(', ');
  return (
    <div className="absolute inset-0 pointer-events-none z-[1]" role="img" aria-label={`Stickers: ${label}`}>
      {show3D && <canvas ref={ref} className="absolute inset-0 w-full h-full block" aria-hidden="true" />}
      {(!show3D || !ready) && list.map((s, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="absolute select-none drop-shadow-lg"
          style={{ left: `${s.x}%`, top: `${s.y}%`, transform: 'translate(-50%, -50%)', fontSize: `${Math.round(44 * s.size)}px` }}
        >
          {STICKER_3D_META[s.id]?.emoji}
        </span>
      ))}
    </div>
  );
}

export default Sticker3DLayer;
