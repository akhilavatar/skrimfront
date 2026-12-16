import { LinkPreview } from '../types';

const URL_REGEX = /https?:\/\/(www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_+.~#?&/=]*)/gi;

export function extractFirstUrl(text: string): string | null {
  const matches = text.match(URL_REGEX);
  return matches ? matches[0] : null;
}

/**
 * Low round 2 (CON-B62): there is no link-preview server yet, so the preview
 * only shows what the link itself says: the site's address and the link.
 * The old made-up titles, descriptions and pictures are gone, and nothing is
 * fetched from the link (that keeps the sender's address away from the site).
 */
export function linkPreviewFromUrl(url: string): LinkPreview {
  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname.replace(/^www\./, '');
    return { url, title: hostname, description: url, siteName: hostname, favicon: '🔗' };
  } catch {
    return { url, title: url, favicon: '🔗' };
  }
}

export async function fetchLinkPreview(url: string): Promise<LinkPreview> {
  return linkPreviewFromUrl(url);
}
