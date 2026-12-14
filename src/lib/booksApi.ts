/**
 * SkrimChat Books — a book is a titled collection of article chapters.
 * Talks to the server's /books routes (see the signaling server's booksRegistry.ts).
 */
import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

export type BookStatus = "ongoing" | "completed";

export interface BookChapter {
  postId: string;
  chapterNumber: number;
  title: string | null;
  /** Characters in the chapter's body. */
  length: number;
  createdAt: string;
}

export interface Book {
  id: string;
  authorUserId: string;
  title: string;
  description: string | null;
  cover: { theme?: string; imageUrl?: string } | null;
  status: BookStatus;
  chapterCount: number;
  createdAt: string;
  updatedAt: string;
  chapters?: BookChapter[];
}

export class BooksApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const base = getSignalingHttpUrl();
  if (!base) throw new BooksApiError("Not connected to the server.", 0);
  const token = (useAuthStore.getState() as any).accessToken;
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data: any = null;
  try { data = await res.json(); } catch { /* empty */ }
  if (!res.ok || !data?.success) throw new BooksApiError(data?.error || `Request failed (HTTP ${res.status})`, res.status);
  return data as T;
}

export const createBook = async (input: { title: string; description?: string; cover?: Book["cover"] }) =>
  (await call<{ book: Book }>("POST", "/skrim-books", { ...input, cover: input.cover || undefined })).book;

/** An author's books (default: your own). */
export const listBooks = async (authorId?: string) =>
  (await call<{ books: Book[] }>("GET", `/skrim-books${authorId ? `?authorId=${encodeURIComponent(authorId)}` : ""}`)).books;

/** "Written on SkrimChat": recently updated books that have chapters. */
export const listShelf = async () => (await call<{ books: Book[] }>("GET", "/skrim-books/shelf")).books;

export const getBook = async (id: string) => (await call<{ book: Book }>("GET", `/skrim-books/${encodeURIComponent(id)}`)).book;

export const updateBook = async (id: string, patch: { title?: string; description?: string | null; cover?: Book["cover"]; status?: BookStatus }) =>
  (await call<{ book: Book }>("PATCH", `/skrim-books/${encodeURIComponent(id)}`, patch)).book;

export const deleteBook = async (id: string) => { await call("DELETE", `/skrim-books/${encodeURIComponent(id)}`); };

export const addChapter = async (bookId: string, postId: string) =>
  call<{ chapterNumber: number; book: Book }>("POST", `/skrim-books/${encodeURIComponent(bookId)}/chapters`, { postId });

export const removeChapter = async (bookId: string, postId: string) =>
  (await call<{ book: Book }>("DELETE", `/skrim-books/${encodeURIComponent(bookId)}/chapters/${encodeURIComponent(postId)}`)).book;

/** Reading time for a chapter from its length (~1,000 characters a minute). */
export const chapterReadMinutes = (length: number) => Math.max(1, Math.round(length / 1000));
