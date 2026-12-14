/**
 * Books page (/books, /books/:username) — uploaded PDF publications and
 * reading bookmarks, saved on the SkrimChat server (the PDF itself goes to
 * the media store). Replaces lib/mock/mockBooks.ts, which shipped 3 sample
 * books with links that never worked and kept uploads on one phone.
 */
import { uploadToS3 } from './services/s3Upload';
import { getProfileByUsername } from './userProfileApi';
import { useAuthStore } from '../store/authStore';
import {
  listMyPublications, listUserPublications, createPublication, deletePublication,
  listBookmarks, createBookmark, deleteBookmark as deleteBookmarkRemote,
  type ServerPublication,
} from './identityExtrasApi';

export interface Book {
  id: string;
  ownerUserId: string;
  ownerUsername: string;
  ownerDisplayName: string;
  title: string;
  author: string;
  fileName: string;
  sizeBytes: number;
  uploadedAt: number;
  pdfUrl: string;
  description?: string;
  coverColor: string;
  /** Page text, read from the PDF when you open it (for the text reader). */
  content?: string[];
}

export interface Bookmark {
  id: string;
  bookId: string;
  pageIndex: number;
  label: string;
  createdAt: number;
}

function toBook(p: ServerPublication, ownerUsername: string, ownerDisplayName: string): Book {
  return {
    id: p.id,
    ownerUserId: p.ownerUserId,
    ownerUsername,
    ownerDisplayName,
    title: p.title,
    author: p.author,
    fileName: p.fileName,
    sizeBytes: p.sizeBytes,
    uploadedAt: new Date(p.createdAt).getTime(),
    pdfUrl: p.fileUrl,
    description: p.description || undefined,
    coverColor: p.coverColor || 'from-purple-950 via-violet-950 to-black text-purple-100 border-violet-900/30',
  };
}

/** Your shelf (no username) or someone else's (their @username). */
export async function loadBooks(username?: string | null): Promise<Book[]> {
  const me = useAuthStore.getState().user as any;
  const clean = (username || '').replace(/^@/, '').toLowerCase();
  const myName = String(me?.username || '').replace(/^@/, '').toLowerCase();
  if (!clean || clean === myName || clean === me?.id) {
    const list = await listMyPublications();
    return list.map(p => toBook(p, '@' + myName, me?.displayName || me?.name || myName));
  }
  const profile = await getProfileByUsername(clean);
  const list = await listUserPublications(profile.userId);
  return list.map(p => toBook(p, '@' + (profile.username || clean), profile.displayName || profile.username || clean));
}

/** Upload the PDF, then save it to your shelf. Throws if either step fails. */
export async function uploadBook(file: File, meta: { title: string; author: string; description?: string; coverColor: string }): Promise<Book> {
  const me = useAuthStore.getState().user as any;
  const upload = await uploadToS3(file, 'books-media', me?.id || 'me', file.name || 'publication.pdf');
  const created = await createPublication({
    title: meta.title.slice(0, 200),
    author: meta.author.slice(0, 200),
    description: meta.description,
    fileUrl: upload.url,
    fileName: file.name.slice(0, 255),
    sizeBytes: file.size,
    coverColor: meta.coverColor,
  });
  const myName = String(me?.username || '').replace(/^@/, '');
  return toBook(created, '@' + myName, me?.displayName || myName);
}

export async function removeBook(id: string): Promise<void> {
  await deletePublication(id);
}

export async function getBookmarks(bookId: string): Promise<Bookmark[]> {
  const list = await listBookmarks(bookId);
  return list.map(b => ({ id: b.id, bookId: b.publicationId, pageIndex: b.pageIndex, label: b.label, createdAt: new Date(b.createdAt).getTime() }));
}

export async function addBookmark(bookId: string, pageIndex: number, label: string): Promise<Bookmark> {
  const b = await createBookmark(bookId, pageIndex, label);
  return { id: b.id, bookId: b.publicationId, pageIndex: b.pageIndex, label: b.label, createdAt: new Date(b.createdAt).getTime() };
}

export async function deleteBookmark(id: string): Promise<void> {
  await deleteBookmarkRemote(id);
}
