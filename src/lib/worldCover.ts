/**
 * Improvements round 9 (WLD-I06): ready-made World covers (a gradient with
 * an emoji) and smaller cover photos before upload. Both make a normal
 * image file, so the cover is stored and shown like any other photo.
 */

export interface CoverPreset { id: string; label: string; colors: [string, string]; emoji: string }

export const COVER_PRESETS: CoverPreset[] = [
  { id: 'sunset', label: 'Sunset', colors: ['#FF6B6B', '#B026FF'], emoji: '🌅' },
  { id: 'ocean', label: 'Ocean', colors: ['#00C6FF', '#0072FF'], emoji: '🌊' },
  { id: 'forest', label: 'Forest', colors: ['#11998E', '#38EF7D'], emoji: '🌿' },
  { id: 'gaming', label: 'Gaming', colors: ['#7F00FF', '#E100FF'], emoji: '🎮' },
  { id: 'music', label: 'Music', colors: ['#F7971E', '#FFD200'], emoji: '🎵' },
  { id: 'study', label: 'Study', colors: ['#4568DC', '#B06AB3'], emoji: '📚' },
  { id: 'cricket', label: 'Cricket', colors: ['#56AB2F', '#A8E063'], emoji: '🏏' },
  { id: 'night', label: 'Night', colors: ['#141E30', '#243B55'], emoji: '✨' },
];

const COVER_W = 1200;
const COVER_H = 400;

function canvasToFile(canvas: HTMLCanvasElement, name: string, type: string, quality?: number): Promise<File | null> {
  return new Promise((resolve) => {
    if (!canvas.toBlob) return resolve(null);
    canvas.toBlob((blob) => resolve(blob ? new File([blob], name, { type }) : null), type, quality);
  });
}

/** Draws a preset as a 1200×400 picture. Returns null where the phone can't draw. */
export async function makePresetCover(preset: CoverPreset): Promise<File | null> {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = COVER_W;
    canvas.height = COVER_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const g = ctx.createLinearGradient(0, 0, COVER_W, COVER_H);
    g.addColorStop(0, preset.colors[0]);
    g.addColorStop(1, preset.colors[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, COVER_W, COVER_H);
    ctx.font = '180px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(preset.emoji, COVER_W / 2, COVER_H / 2 + 10);
    return await canvasToFile(canvas, `cover-${preset.id}.png`, 'image/png');
  } catch {
    return null;
  }
}

/** How big a resized picture should be, keeping its shape, at most maxWidth wide. */
export function fitWithin(width: number, height: number, maxWidth: number): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  if (width <= maxWidth) return { width, height };
  return { width: maxWidth, height: Math.round((height * maxWidth) / width) };
}

/**
 * Shrinks a photo to at most 1600 px wide as a JPEG before upload. Keeps
 * the original when it is already small, isn't a still photo (like a GIF),
 * or the phone can't resize it.
 */
export async function compressPhotoFile(file: File, maxWidth = 1600, quality = 0.82): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml') return file;
  try {
    const url = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    URL.revokeObjectURL(url);
    const size = fitWithin(img.naturalWidth, img.naturalHeight, maxWidth);
    if (!size.width) return file;
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, size.width, size.height);
    const out = await canvasToFile(canvas, file.name.replace(/\.[^.]+$/, '') + '.jpg', 'image/jpeg', quality);
    return out && out.size < file.size ? out : file;
  } catch {
    return file;
  }
}
