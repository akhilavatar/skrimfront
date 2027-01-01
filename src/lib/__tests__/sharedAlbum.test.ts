import { describe, it, expect, vi } from 'vitest';

vi.mock('../mediaHosts', () => ({ isTrustedMediaUrl: (u: unknown) => typeof u === 'string' && u.startsWith('https://media.example/') }));
vi.mock('../services/s3Upload', () => ({ uploadToS3: vi.fn() }));

import { applyAlbumEvent, isAlbumEvent } from '../chat/sharedAlbum';

const photo = { url: 'https://media.example/chat-media/h1/al_1/photo.bin', keyB64: 'k', ivB64: 'i', mimeType: 'image/jpeg' };

describe('shared album (Connect & Veil round 9)', () => {
  it('adds a photo once and removes it', () => {
    let list = applyAlbumEvent([], { kind: 'attachment', attachmentType: 'album', action: 'add', photoId: 'p1', photo }, 'them', 5);
    expect(list).toEqual([{ id: 'p1', ...photo, addedBy: 'them', at: 5 }]);
    expect(applyAlbumEvent(list, { kind: 'attachment', attachmentType: 'album', action: 'add', photoId: 'p1', photo }, 'me', 6)).toBe(list);
    list = applyAlbumEvent(list, { kind: 'attachment', attachmentType: 'album', action: 'remove', photoId: 'p1' }, 'me', 7);
    expect(list).toEqual([]);
  });
  it('refuses photos from outside the app storage and non-images', () => {
    expect(isAlbumEvent({ attachmentType: 'album', action: 'add', photoId: 'p1', photo: { ...photo, url: 'https://evil.example/x' } })).toBe(false);
    expect(isAlbumEvent({ attachmentType: 'album', action: 'add', photoId: 'p1', photo: { ...photo, mimeType: 'text/html' } })).toBe(false);
    expect(isAlbumEvent({ attachmentType: 'album', action: 'remove', photoId: 'p1' })).toBe(true);
  });
});
