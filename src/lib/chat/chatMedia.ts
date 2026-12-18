/**
 * Round 1 (CON-I06): "Media, links & docs" for one chat, built from the
 * messages saved on this phone. View-once items are left out on purpose.
 */
export interface MediaItem { messageId: string; kind: 'photo' | 'video'; uri?: string; color?: string; emoji?: string; createdAt?: number }
export interface LinkItem { messageId: string; url: string; host: string; createdAt?: number }
export interface DocItem { messageId: string; name: string; size?: string; createdAt?: number }
/** Round 4 (CON-I30): voice notes for the group gallery. */
export interface VoiceItem { messageId: string; duration: number; mine: boolean; createdAt?: number }

const URL_RE = /\bhttps?:\/\/[^\s<>"')]+/gi;

export function extractLinks(text: string): string[] {
  if (!text) return [];
  const found = text.match(URL_RE) || [];
  return Array.from(new Set(found.map((u) => u.replace(/[.,!?;:]+$/, ''))));
}

function hostOf(url: string): string {
  try { return new URL(url).host.replace(/^www\./, ''); } catch { return url; }
}

export function collectChatMedia(messages: any[]): { media: MediaItem[]; links: LinkItem[]; docs: DocItem[]; voice: VoiceItem[] } {
  const voice: VoiceItem[] = [];
  const media: MediaItem[] = [];
  const links: LinkItem[] = [];
  const docs: DocItem[] = [];
  for (const m of messages) {
    if (!m || m.recalled || m.isSystem || m.type === 'system') continue;
    if ((m.type === 'photo' || m.type === 'video') && !m.viewOnce) {
      const a = m.type === 'photo' ? m.photo : m.video;
      media.push({ messageId: m.id, kind: m.type, uri: a?.uri, color: a?.color, emoji: a?.emoji, createdAt: m.createdAt });
    } else if (m.type === 'image' && m.imageUrl) {
      media.push({ messageId: m.id, kind: 'photo', uri: m.imageUrl, createdAt: m.createdAt });
    } else if (m.type === 'voice' && !m.viewOnce) {
      voice.push({ messageId: m.id, duration: Number(m.duration) || 0, mine: m.sender === 'me', createdAt: m.createdAt });
    } else if (m.type === 'file' && m.file?.name) {
      docs.push({ messageId: m.id, name: m.file.name, size: m.file.size, createdAt: m.createdAt });
    }
    if (m.type === 'text' && typeof m.text === 'string') {
      for (const url of extractLinks(m.text)) links.push({ messageId: m.id, url, host: hostOf(url), createdAt: m.createdAt });
    }
  }
  // Newest first, like other apps' media pages.
  return { media: media.reverse(), links: links.reverse(), docs: docs.reverse(), voice: voice.reverse() };
}
