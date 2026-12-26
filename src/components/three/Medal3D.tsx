/**
 * 3D round I2 — a badge shown as a 3D medal you can turn. Loads three.js only
 * when it appears. Shows `fallback` (the usual flat badge) on reduced motion,
 * slow phones, no WebGL, a load error, or when Identity 3D is turned off.
 * Used once per open sheet or pop-up, never in long lists.
 */
import React, { useEffect, useRef, useState } from 'react';
import { can3D, prefers3D, IDENTITY_3D_KEY } from '../../lib/threeD';

const loadMedal = () => import('../../lib/three/medal');

export function Medal3D({ icon, color, name, size = 120, drop = false, fallback, prefKey = IDENTITY_3D_KEY, label }: { icon: string; color: string; name: string; size?: number; drop?: boolean; fallback: React.ReactNode; prefKey?: string; label?: string }) {
  const [on] = useState(() => can3D() && prefers3D(prefKey));
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!on) return;
    let cancelled = false;
    let handle: { dispose(): void } | null = null;
    loadMedal()
      .then(({ create }) => { if (!cancelled && ref.current) handle = create(ref.current, { icon, color, drop }); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; handle?.dispose(); };
  }, [on, icon, color, drop]);

  if (!on || failed) return <>{fallback}</>;
  return (
    <canvas
      ref={ref}
      className="block touch-none rounded-full"
      style={{ width: size, height: size }}
      role="img"
      aria-label={label ?? `${name} badge`}
    />
  );
}

export default Medal3D;
