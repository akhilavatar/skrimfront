/**
 * 3D round V1 — making a 360° spin on the seller's phone. A short video of
 * the item turning becomes 24 still frames (or the seller picks photos). Each
 * frame is shrunk to about 720 px before upload, so a spin is roughly 1.5 MB.
 * Nothing leaves the phone until the seller taps Save.
 */

/** Evenly spaced moments to grab from a video, skipping the very start and end (often shaky). */
export function frameTimes(duration: number, n: number): number[] {
  if (!Number.isFinite(duration) || duration <= 0 || n <= 0) return [];
  const start = Math.min(0.2, duration * 0.05);
  const end = Math.max(start, duration - Math.min(0.2, duration * 0.05));
  if (n === 1) return [start];
  return Array.from({ length: n }, (_, i) => start + ((end - start) * i) / (n - 1));
}

/** Size to draw a frame at, keeping its shape, at most `maxSide` on the long side. */
export function fitSize(w: number, h: number, maxSide = 720): { w: number; h: number } {
  if (!w || !h) return { w: maxSide, h: maxSide };
  const k = Math.min(1, maxSide / Math.max(w, h));
  return { w: Math.round(w * k), h: Math.round(h * k) };
}

function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((ok, bad) => canvas.toBlob((b) => (b ? ok(b) : bad(new Error("Couldn't make a frame."))), 'image/jpeg', 0.78));
}

/** Grabs `n` frames from a video file, in order. */
export async function framesFromVideo(file: File, n: number, maxSide = 720, onProgress?: (done: number) => void): Promise<Blob[]> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;
  try {
    await new Promise<void>((ok, bad) => {
      video.onloadedmetadata = () => ok();
      video.onerror = () => bad(new Error("This video can't be read on this phone. Try photos instead."));
    });
    const { w, h } = fitSize(video.videoWidth, video.videoHeight, maxSide);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext('2d')!;
    const out: Blob[] = [];
    for (const t of frameTimes(video.duration, n)) {
      await new Promise<void>((ok) => { video.onseeked = () => ok(); video.currentTime = t; });
      g.drawImage(video, 0, 0, w, h);
      out.push(await toJpeg(canvas));
      onProgress?.(out.length);
    }
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Shrinks picked photos to frames, in the order picked. */
export async function framesFromPhotos(files: File[], maxSide = 720, onProgress?: (done: number) => void): Promise<Blob[]> {
  const out: Blob[] = [];
  for (const f of files) {
    const bmp = await createImageBitmap(f);
    const { w, h } = fitSize(bmp.width, bmp.height, maxSide);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
    out.push(await toJpeg(canvas));
    onProgress?.(out.length);
  }
  return out;
}
