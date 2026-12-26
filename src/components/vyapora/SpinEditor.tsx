/**
 * 3D round V1 — the seller's "360° spin" for a saved listing. Record a short
 * video walking round the item (or pick photos in order); the phone turns it
 * into frames, uploads them, and the server checks each one like a photo.
 * Shown only when the server has switched spins on (catalog.spin.enabled).
 */
import React, { useRef, useState } from 'react';
import { RotateCw, Loader2, Trash2, Video, Images } from 'lucide-react';
import { setListingSpin, removeListingSpin, uploadSpinFrame, type Catalog, type Listing } from '../../lib/vyaporaApi';
import { framesFromVideo, framesFromPhotos } from '../../lib/vyapora/spinFrames';

export function SpinEditor({ catalog, listing, onChanged }: { catalog: Catalog; listing: Listing; onChanged: (l: Listing) => void }) {
  const cfg = catalog.spin;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const videoIn = useRef<HTMLInputElement>(null);
  const photosIn = useRef<HTMLInputElement>(null);
  if (!cfg?.enabled) return null;
  const spin = listing.spin;
  const target = Math.min(cfg.maxFrames, 24);

  const upload = async (frames: Blob[]) => {
    setBusy(`Uploading 0 of ${frames.length}…`);
    const urls: string[] = [];
    for (let i = 0; i < frames.length; i++) {
      urls.push(await uploadSpinFrame(frames[i], i));
      setBusy(`Uploading ${i + 1} of ${frames.length}…`);
    }
    setBusy('Checking the frames…');
    const saved = await setListingSpin(listing.id, urls);
    onChanged(saved);
    if (saved.spin?.status === 'rejected') setError("Some of the spin couldn't be used, so it won't be shown. Try again with only the item in view.");
    else if (saved.spin?.status === 'pending') setError('The spin is still being checked. Buyers will see it once it is approved.');
  };

  const fromVideo = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      setBusy('Making frames…');
      const frames = await framesFromVideo(file, target, 720, (n) => setBusy(`Making frames… ${n} of ${target}`));
      await upload(frames);
    } catch (e: any) {
      setError(e?.message || "Couldn't make the spin.");
    } finally {
      setBusy(null);
    }
  };
  const fromPhotos = async (files: FileList | null) => {
    if (!files) return;
    setError(null);
    const list = Array.from(files).filter((f) => f.type.startsWith('image/')).slice(0, cfg.maxFrames);
    if (list.length < cfg.minFrames) { setError(`Pick at least ${cfg.minFrames} photos, taken as you walk round the item.`); return; }
    try {
      setBusy('Preparing photos…');
      await upload(await framesFromPhotos(list, 720, (n) => setBusy(`Preparing photos… ${n} of ${list.length}`)));
    } catch (e: any) {
      setError(e?.message || "Couldn't make the spin.");
    } finally {
      setBusy(null);
    }
  };
  const remove = async () => {
    setError(null);
    setBusy('Removing…');
    try { onChanged(await removeListingSpin(listing.id)); } catch (e: any) { setError(e?.message || "Couldn't remove the spin."); } finally { setBusy(null); }
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-3 flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <RotateCw className="w-4 h-4 text-amber-300" aria-hidden="true" />
        <p className="text-sm font-bold flex-1">360° spin</p>
        {spin && (
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${spin.status === 'approved' ? 'bg-green-500/20 text-green-300' : spin.status === 'pending' ? 'bg-yellow-500/20 text-yellow-200' : 'bg-red-500/20 text-red-300'}`}>
            {spin.status === 'approved' ? 'Showing to buyers' : spin.status === 'pending' ? 'Being checked' : 'Not allowed'}
          </span>
        )}
      </div>
      <p className="text-[11px] text-white/50">
        Let buyers turn your item round before they enquire. Put the item on a plain surface and record about 10 seconds while you walk once round it, or take {cfg.minFrames} to {cfg.maxFrames} photos as you go. The spin must show the real item you're selling.
      </p>
      {busy ? (
        <p className="text-xs text-white/70 flex items-center gap-2" role="status"><Loader2 className="w-4 h-4 animate-spin" /> {busy}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => videoIn.current?.click()} className="min-h-11 px-3 rounded-xl bg-white/10 text-xs font-bold inline-flex items-center gap-1.5"><Video className="w-4 h-4" /> {spin ? 'Redo with a video' : 'Record a video'}</button>
          <button type="button" onClick={() => photosIn.current?.click()} className="min-h-11 px-3 rounded-xl bg-white/10 text-xs font-bold inline-flex items-center gap-1.5"><Images className="w-4 h-4" /> Use photos</button>
          {spin && <button type="button" onClick={remove} className="min-h-11 px-3 rounded-xl bg-red-500/15 text-red-300 text-xs font-bold inline-flex items-center gap-1.5"><Trash2 className="w-4 h-4" /> Remove</button>}
        </div>
      )}
      <input ref={videoIn} type="file" accept="video/*" capture="environment" className="hidden" onChange={(e) => { void fromVideo(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={photosIn} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { void fromPhotos(e.target.files); e.target.value = ''; }} />
      {error && <p className="text-xs text-amber-300">{error}</p>}
    </div>
  );
}

export default SpinEditor;
