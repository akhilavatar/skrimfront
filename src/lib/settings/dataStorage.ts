/**
 * Improvements round 2 (SET-I17, SET-I01): Data & Storage choices.
 *  - auto-play: always, only on Wi-Fi, or never (never = Data Saver)
 *  - photo quality for photos you upload: standard or high
 *  - pre-load the next Vibe so it starts at once
 * All kept on this phone.
 */
export type AutoPlayChoice = 'always' | 'wifi' | 'never';
export type PhotoQuality = 'standard' | 'high';

export const AUTOPLAY_KEY = 'skrimchat_autoplay';
export const PHOTO_QUALITY_KEY = 'skrimchat_photo_quality';
export const PRELOAD_NEXT_KEY = 'skrimchat_preload_next_vibe';
/** Older single switch: 'high' (auto-play) or 'data_saver'. */
export const LEGACY_DATA_MODE_KEY = 'skrimchat_data_mode';

export function readAutoPlay(get: (k: string) => string | null): AutoPlayChoice {
  const v = get(AUTOPLAY_KEY);
  if (v === 'always' || v === 'wifi' || v === 'never') return v;
  // Carry the old choice over.
  return get(LEGACY_DATA_MODE_KEY) === 'data_saver' ? 'never' : 'always';
}

export function readPhotoQuality(get: (k: string) => string | null): PhotoQuality {
  return get(PHOTO_QUALITY_KEY) === 'high' ? 'high' : 'standard';
}

export function readPreloadNext(get: (k: string) => string | null): boolean {
  return get(PRELOAD_NEXT_KEY) !== '0';
}

/** What kind of connection the phone reports, when it tells us. */
export type ConnectionKind = 'wifi' | 'cellular' | 'unknown';

export function connectionKind(conn: { type?: string; saveData?: boolean; effectiveType?: string } | undefined | null): ConnectionKind {
  if (!conn) return 'unknown';
  if (conn.type === 'wifi' || conn.type === 'ethernet') return 'wifi';
  if (conn.type === 'cellular') return 'cellular';
  if (conn.saveData) return 'cellular';
  return 'unknown';
}

/**
 * Data Saver is in effect when auto-play is "never", or "only on Wi-Fi"
 * while the phone says it is on mobile data (or asked to save data). When
 * the phone doesn't say, "only on Wi-Fi" plays as normal.
 */
export function dataSaverActive(choice: AutoPlayChoice, kind: ConnectionKind): boolean {
  if (choice === 'never') return true;
  if (choice === 'wifi') return kind === 'cellular';
  return false;
}

export function photoUploadSize(q: PhotoQuality): { maxWidth: number; quality: number } {
  return q === 'high' ? { maxWidth: 2048, quality: 0.92 } : { maxWidth: 1080, quality: 0.85 };
}

/** "12.3 MB" style size. */
export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0 KB';
  const units = ['KB', 'MB', 'GB'];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v >= 10 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}
