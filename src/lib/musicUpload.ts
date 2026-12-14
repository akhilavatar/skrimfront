/**
 * Songs picked from "My Audio" start as a link that only works on this
 * device (blob: or data:). Before a Pulse, Spark or Vibe is saved, the song
 * file is uploaded so everyone else can hear it too.
 */
import { uploadToS3 } from './services/s3Upload';
import type { S3Category } from './s3Paths';

export interface PickedMusic {
  url: string;
  title: string;
  start_ms: number;
  duration_s?: number;
}

/** Audio types the upload server accepts. */
const ALLOWED: Record<string, { type: string; ext: string }> = {
  'audio/mpeg': { type: 'audio/mpeg', ext: 'mp3' },
  'audio/mp3': { type: 'audio/mpeg', ext: 'mp3' },
  'audio/mpeg3': { type: 'audio/mpeg', ext: 'mp3' },
  'audio/x-mpeg-3': { type: 'audio/mpeg', ext: 'mp3' },
  'audio/mp4': { type: 'audio/mp4', ext: 'm4a' },
  'audio/x-m4a': { type: 'audio/mp4', ext: 'm4a' },
  'audio/m4a': { type: 'audio/mp4', ext: 'm4a' },
  'audio/aac': { type: 'audio/mp4', ext: 'm4a' },
  'audio/wav': { type: 'audio/wav', ext: 'wav' },
  'audio/x-wav': { type: 'audio/wav', ext: 'wav' },
  'audio/wave': { type: 'audio/wav', ext: 'wav' },
  'audio/vnd.wave': { type: 'audio/wav', ext: 'wav' },
  'audio/ogg': { type: 'audio/ogg', ext: 'ogg' },
  'audio/webm': { type: 'audio/webm', ext: 'webm' },
};
const BY_EXT: Record<string, string> = { mp3: 'audio/mpeg', m4a: 'audio/mp4', mp4: 'audio/mp4', aac: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', webm: 'audio/webm' };

/** Largest song file accepted (keeps uploads quick on mobile data). */
export const MAX_SONG_BYTES = 25 * 1024 * 1024;

/** Server-accepted type + extension for an audio file, or null if it isn't a supported audio file. */
export function normalizeAudioType(mime: string, fileName = ''): { type: string; ext: string } | null {
  const hit = ALLOWED[String(mime || '').toLowerCase().split(';')[0].trim()];
  if (hit) return hit;
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  const byExt = BY_EXT[ext];
  return byExt ? ALLOWED[byExt] : null;
}

/** True if this link only works on this device and must be uploaded first. */
export function isLocalSongUrl(url?: string | null): boolean {
  return !!url && (url.startsWith('blob:') || url.startsWith('data:'));
}

/**
 * Returns the music with a shareable https link, uploading the song file
 * first when it only exists on this device. Throws if the upload fails.
 */
export async function ensureUploadedMusic<T extends PickedMusic | null | undefined>(
  music: T,
  category: S3Category,
  contentId: string,
): Promise<T> {
  if (!music || !isLocalSongUrl(music.url)) return music;
  const blob = await (await fetch(music.url)).blob();
  const norm = normalizeAudioType(blob.type, music.title) || { type: 'audio/mpeg', ext: 'mp3' };
  const file = new File([blob], `music.${norm.ext}`, { type: norm.type });
  const result = await uploadToS3(file, category, contentId, file.name);
  return { ...music, url: result.url } as T;
}
