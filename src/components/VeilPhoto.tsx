import React, { useEffect, useState } from 'react';
import { openVeilPhoto, type VeilPhotoRef } from '../lib/veil/veilPhotos';
import { watermarkLabel, watermarkTileUrl } from '../lib/veil/watermark';
import { useCurrentUser } from '../hooks/useCurrentUser';

/**
 * Connect & Veil round 6: a Veil photo. Downloaded and decrypted on this
 * phone into a short-lived local picture (never saved). There is no save or
 * share button, and long-press / right-click / drag are blocked. (A
 * screenshot can't be stopped on the web.)
 */
export function VeilPhoto({ photo, hidden }: { photo: VeilPhotoRef; hidden?: boolean }) {
  // The viewer's own @username and today's date, faint across the photo.
  const currentUser = useCurrentUser();
  const tile = React.useMemo(() => watermarkTileUrl(watermarkLabel((currentUser as any)?.username)), [currentUser]);
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let made: string | null = null;
    setFailed(false);
    openVeilPhoto(photo)
      .then((url) => { made = url; if (cancelled) URL.revokeObjectURL(url); else setSrc(url); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; if (made) URL.revokeObjectURL(made); };
  }, [photo.url, photo.keyB64, photo.ivB64, photo.mimeType]);

  const block = (e: React.SyntheticEvent) => e.preventDefault();

  if (failed) {
    return <div className="mb-1.5 w-56 h-32 rounded-lg bg-[rgba(255,255,255,0.04)] flex items-center justify-center text-[12px] text-skrim-muted">Photo is gone</div>;
  }
  return (
    <div
      className="relative mb-1.5 w-56 max-w-full rounded-lg overflow-hidden bg-[rgba(255,255,255,0.04)] select-none"
      style={{ WebkitTouchCallout: 'none' } as React.CSSProperties}
      onContextMenu={block}
      onDragStart={block}
      data-testid="veil-photo"
    >
      {src ? (
        <img
          src={src}
          alt="Veil photo"
          draggable={false}
          className={`block w-full h-auto pointer-events-none transition ${hidden ? 'blur-2xl opacity-40' : ''}`}
        />
      ) : (
        <div className="w-full h-40 flex items-center justify-center text-[12px] text-skrim-muted">Opening photo…</div>
      )}
      {src && (
        <div
          aria-hidden
          data-testid="veil-photo-watermark"
          className="absolute inset-0 pointer-events-none"
          style={{ backgroundImage: tile, backgroundRepeat: 'repeat' }}
        />
      )}
    </div>
  );
}
