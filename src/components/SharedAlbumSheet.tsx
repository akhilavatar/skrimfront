import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2, X } from 'lucide-react';
import { openAlbumPhoto, type AlbumPhoto } from '../lib/chat/sharedAlbum';
import { useEscapeKey } from '../hooks/useEscapeKey';

/** Connect & Veil round 9: one decrypted album photo (local picture only). */
function AlbumThumb({ photo, onOpen }: { photo: AlbumPhoto; onOpen: (src: string) => void }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    let made: string | null = null;
    openAlbumPhoto(photo)
      .then((u) => { made = u; if (cancelled) URL.revokeObjectURL(u); else setSrc(u); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; if (made) URL.revokeObjectURL(made); };
  }, [photo.url, photo.keyB64, photo.ivB64, photo.mimeType]);
  return (
    <button
      className="relative aspect-square rounded-lg overflow-hidden bg-white/5"
      onClick={() => src && onOpen(src)}
      aria-label={`Photo added by ${photo.addedBy === 'me' ? 'you' : 'them'}`}
    >
      {src ? <img src={src} alt="" className="w-full h-full object-cover" /> : (
        <span className="text-[11px] text-white/40">{failed ? "Can't open" : '…'}</span>
      )}
    </button>
  );
}

/**
 * Connect & Veil round 9: the shared album of a 1:1 chat. Both people add
 * photos and both see the same album.
 */
export function SharedAlbumSheet({ photos, peerName, busy, onAdd, onRemove, onClose }: {
  photos: AlbumPhoto[];
  peerName: string;
  busy: boolean;
  onAdd: (file: File) => void;
  onRemove: (photoId: string) => void;
  onClose: () => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [viewing, setViewing] = useState<{ src: string; id: string } | null>(null);
  useEscapeKey(true, () => (viewing ? setViewing(null) : onClose()));

  return (
    <div className="fixed inset-0 z-[10010] flex flex-col justify-end" data-testid="shared-album-sheet">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="sheet-panel w-full relative bg-[#0A0A0A]/95 backdrop-blur-xl border-t border-white/10 rounded-t-3xl p-5 max-h-[80vh] overflow-y-auto flex flex-col gap-3">
        <div className="flex justify-between items-center">
          <h2 className="text-white text-lg font-bold">Shared album</h2>
          <button aria-label="Close" onClick={onClose} className="hit-44 w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/70 hover:text-white">✕</button>
        </div>
        <p className="text-xs text-white/50">You and {peerName} both add photos here and both see them.</p>
        <button
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="min-h-11 rounded-xl border border-[#00F0FF]/40 bg-[#00F0FF]/10 text-[#00F0FF] text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <ImagePlus size={18} aria-hidden /> {busy ? 'Adding…' : 'Add a photo'}
        </button>
        <input ref={inputRef} type="file" accept="image/*" className="hidden" aria-hidden tabIndex={-1}
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onAdd(f); }} />
        {photos.length === 0 ? (
          <p className="text-sm text-white/60 py-6 text-center">No photos yet. Add one, or hold a photo in the chat and tap "Add to album".</p>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {[...photos].reverse().map((p) => <AlbumThumb key={p.id} photo={p} onOpen={(src) => setViewing({ src, id: p.id })} />)}
          </div>
        )}
      </div>

      {viewing && (
        <div className="fixed inset-0 z-[10020] bg-black/95 flex flex-col" onClick={() => setViewing(null)}>
          <div className="flex justify-between p-3" onClick={(e) => e.stopPropagation()}>
            <button aria-label="Remove from album" className="hit-44 text-white/70 hover:text-white p-2" onClick={() => { onRemove(viewing.id); setViewing(null); }}>
              <Trash2 size={20} />
            </button>
            <button aria-label="Close" className="hit-44 text-white/70 hover:text-white p-2" onClick={() => setViewing(null)}><X size={22} /></button>
          </div>
          <div className="flex-1 flex items-center justify-center p-4">
            <img src={viewing.src} alt="Album photo" className="max-w-full max-h-full object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
