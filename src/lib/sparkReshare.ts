// Re-share a Pulse post, Spark or Vibe as your own Spark — saved on the
// server (it used to be saved only on this phone, so nobody else ever saw
// it), linked back to the original so its author is notified.
import { createSpark, sparkViewToLegacyShape, type CreateSparkInput } from './pulseContentApi';
import { resolveMyUserId } from './mock/skrimAlgorithm';
import { saveRecord } from './services/mediaStorage';

export type ReshareSourceKind = 'pulse_post' | 'spark' | 'vibe';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isHttps = (u: unknown): u is string => typeof u === 'string' && /^https:\/\//.test(u);

/** The original's real server id, or null for something that isn't on the server. */
export function reshareSourceId(item: any, kind: ReshareSourceKind): string | null {
  const id =
    kind === 'spark' ? item?.serverSparkId :
    kind === 'vibe' ? (item?.serverVibeId || item?.id) :
    item?.serverPostId;
  return typeof id === 'string' && UUID_RE.test(id) ? id : null;
}

export async function reshareAsSpark(item: any, kind: ReshareSourceKind): Promise<any> {
  const sourceId = reshareSourceId(item, kind);
  if (!sourceId) throw new Error("This can't be re-shared yet.");

  const video = [item.video, item.videoSrc].find(isHttps);
  const image = [item.image, item.images?.[0], item.image1, kind === 'vibe' ? item.thumbnail : undefined].find(isHttps);
  const words = String(item.caption || item.text || '').trim().slice(0, 2000);
  const type: CreateSparkInput['type'] = video ? 'video' : image ? 'image' : 'text';

  const musicUrl = [item.music_url, item.audioUrl, item.music?.url].find(isHttps);
  const startMs = Number(item.music_start_ms ?? item.start_ms ?? item.music?.start_ms ?? 0) || 0;
  const durS = Number(item.music_duration_s ?? item.music?.duration_s ?? 0) || 0;

  const input: CreateSparkInput = {
    type,
    textContent: type === 'text' ? (words || '⚡') : (words || undefined),
    mediaUrl: video || image || undefined,
    backgroundTheme: item.backgroundTheme || item.bgColor || undefined,
    mood: typeof item.mood === 'string' && item.mood ? item.mood : undefined,
    resharedFromContentType: kind,
    resharedFromContentId: sourceId,
    ...(musicUrl
      ? { music: { url: musicUrl, title: String(item.music_title || item.music?.title || item.audio || 'Music').slice(0, 200), startMs: Math.max(0, Math.round(startMs)), ...(durS >= 1 ? { durationS: Math.round(durS) } : {}) } }
      : {}),
    ...(type === 'video' && kind === 'spark' && Number(item.duration) > 0 ? { mediaDurationS: Number(item.duration) } : {}),
  };

  const created = await createSpark(input);
  const spark = { ...sparkViewToLegacyShape(created, resolveMyUserId()), isRepost: true };
  try { await saveRecord('sparks', spark); } catch { /* the server copy is what matters */ }
  window.dispatchEvent(new CustomEvent('skrimchat_spark_reposted', { detail: spark }));
  return spark;
}
