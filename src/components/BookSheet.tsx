/**
 * SkrimChat Books UI
 *  - <BookSheet>   the book page: cover, title, author, description,
 *                  Ongoing/Completed, and the chapters in order. Tap a
 *                  chapter to read it. The author can mark it Completed
 *                  and remove chapters (they become standalone articles).
 *  - <BookPicker>  "Add to a book": choose one of your books or start a new one.
 */
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BookOpen, ChevronLeft, ChevronRight, Loader2, Plus, X, CheckCircle2 } from 'lucide-react';
import { addChapter, chapterReadMinutes, createBook, getBook, listBooks, removeChapter, updateBook, type Book } from '../lib/booksApi';
import { coverBackground, readArticleProgress } from './ArticleKit';
import { resolvePulseAuthorDisplay, warmAuthorDirectory } from '../lib/pulseContentApi';
import { useAuthStore } from '../store/authStore';
import { requestNextChapter } from '../lib/books/round11';

const myId = () => (useAuthStore.getState().user as any)?.id || '';
const toast = (msg: string) => window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: msg }));

export function BookSheet({ bookId, onClose, onOpenChapter, currentPostId }: {
  bookId: string | null;
  onClose: () => void;
  /** Open a chapter (an article post id) in the reader. */
  onOpenChapter: (postId: string) => void;
  /** The chapter you came from, highlighted in the list. */
  currentPostId?: string | null;
}) {
  const reduce = useReducedMotion();
  const [book, setBook] = useState<Book | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [author, setAuthor] = useState<{ name: string; handle: string; avatar: string } | null>(null);

  useEffect(() => {
    if (!bookId) return;
    let active = true;
    setBook(null); setError(''); setAuthor(null);
    getBook(bookId)
      .then(async b => {
        if (!active) return;
        setBook(b);
        await warmAuthorDirectory([b.authorUserId]);
        const d = resolvePulseAuthorDisplay(b.authorUserId, myId());
        if (active) setAuthor({ name: d.displayName, handle: d.handle, avatar: d.avatar });
      })
      .catch(e => active && setError(e?.message || "Couldn't open this book."));
    return () => { active = false; };
  }, [bookId]);

  const isMine = !!book && book.authorUserId === myId();
  const totalMin = (book?.chapters || []).reduce((s, c) => s + chapterReadMinutes(c.length), 0);
  const nextUnread = (book?.chapters || []).find(c => readArticleProgress(c.postId) < 100);

  const toggleStatus = async () => {
    if (!book || busy) return;
    setBusy(true);
    try { setBook({ ...(await updateBook(book.id, { status: book.status === 'ongoing' ? 'completed' : 'ongoing' })), chapters: book.chapters }); }
    catch { toast("⚠️ Couldn't update the book"); }
    setBusy(false);
  };
  const remove = async (postId: string) => {
    if (!book || busy) return;
    setBusy(true);
    try { setBook(await removeChapter(book.id, postId)); toast('Chapter removed — it is now a standalone article'); window.dispatchEvent(new Event('skrimchat_books_changed')); }
    catch { toast("⚠️ Couldn't remove the chapter"); }
    setBusy(false);
  };

  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {bookId && (
        <motion.div
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, y: 24 }}
          transition={{ type: 'spring', damping: 28, stiffness: 300 }}
          className="fixed inset-0 z-[95] flex flex-col overflow-hidden bg-skrim-bg text-white"
          role="dialog" aria-modal="true" aria-label={book?.title || 'Book'}
        >
          <div className="relative flex items-center gap-3 border-b border-white/8 px-4 py-3 shrink-0">
            <button onClick={onClose} aria-label="Close book" className="-ml-1.5 rounded-full p-1.5 hover:bg-white/10"><ChevronLeft className="h-5 w-5" /></button>
            <span className="flex items-center gap-1.5 text-sm font-bold"><BookOpen className="h-4 w-4 text-neon-purple" /> Book</span>
          </div>

          <div className="flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-[680px] px-5 py-6">
              {error ? (
                <p className="py-16 text-center text-sm text-white/50">{error}</p>
              ) : !book ? (
                <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-white/40" /></div>
              ) : (
                <>
                  <div className="relative overflow-hidden rounded-3xl ring-1 ring-white/10" style={coverBackground(book.cover)}>
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                    <div className="relative flex min-h-[220px] flex-col justify-end p-5">
                      <span className={`mb-2 inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-widest backdrop-blur ${book.status === 'completed' ? 'bg-emerald-500/80 text-white' : 'bg-black/45 text-white'}`}>
                        {book.status === 'completed' ? <><CheckCircle2 className="h-3.5 w-3.5" /> Completed</> : '● Ongoing'}
                      </span>
                      <h1 className="text-[30px] font-black leading-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)]">{book.title}</h1>
                      {author && <p className="mt-1 text-sm text-white/80">by {author.name} <span className="text-white/50">{author.handle}</span></p>}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-white/50">
                    <span>{book.chapterCount} {book.chapterCount === 1 ? 'chapter' : 'chapters'}</span>
                    <span>·</span>
                    <span>{totalMin} min read</span>
                    {isMine && (
                      <button onClick={toggleStatus} disabled={busy} className="ml-auto rounded-full border border-white/15 px-3 py-1 font-semibold text-white/80 hover:bg-white/10 disabled:opacity-50">
                        {book.status === 'ongoing' ? 'Mark as completed' : 'Mark as ongoing'}
                      </button>
                    )}
                  </div>
                  {book.description && <p className="mt-3 text-[15px] leading-relaxed text-white/75">{book.description}</p>}

                  {/* Improve round 11 (COI-I08): write the next chapter straight from the book. */}
                  {isMine && book.status === 'ongoing' && (
                    <button
                      data-testid="book-write-next"
                      onClick={() => {
                        requestNextChapter(book.id);
                        onClose();
                        if (window.location.pathname !== '/') {
                          try { (window as any).__skrimNavigate?.('/'); } catch { /* ignore */ }
                        }
                      }}
                      className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 py-3 text-sm font-bold text-white/90 hover:bg-white/10"
                    >
                      <Plus className="h-4 w-4" /> Write next chapter · Chapter {book.chapterCount + 1}
                    </button>
                  )}

                  {nextUnread && (
                    <button onClick={() => onOpenChapter(nextUnread.postId)} className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-neon-purple to-neon-pink py-3 text-sm font-bold">
                      {readArticleProgress(book.chapters![0]?.postId) > 0 ? `Continue · Chapter ${nextUnread.chapterNumber}` : 'Start reading'} <ChevronRight className="h-4 w-4" />
                    </button>
                  )}

                  <h2 className="mt-6 mb-2 text-xs font-black uppercase tracking-widest text-white/40">Chapters</h2>
                  {(book.chapters || []).length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-white/10 py-8 text-center text-sm text-white/40">No chapters yet.</p>
                  ) : (
                    <ol className="flex flex-col gap-2">
                      {book.chapters!.map(c => {
                        const pct = readArticleProgress(c.postId);
                        const here = c.postId === currentPostId;
                        return (
                          <li key={c.postId} className={`flex items-center gap-3 rounded-2xl border px-3 py-3 ${here ? 'border-neon-purple/50 bg-neon-purple/10' : 'border-white/8 bg-white/[0.03]'}`}>
                            <button onClick={() => onOpenChapter(c.postId)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/8 text-sm font-black">{c.chapterNumber}</span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[15px] font-semibold">{c.title || `Chapter ${c.chapterNumber}`}</span>
                                <span className="block text-xs text-white/45">
                                  {chapterReadMinutes(c.length)} min read{pct >= 100 ? ' · Read ✓' : pct > 0 ? ` · ${pct}% read` : ''}
                                </span>
                              </span>
                            </button>
                            {isMine && (
                              <button onClick={() => remove(c.postId)} disabled={busy} aria-label={`Remove chapter ${c.chapterNumber} from the book`} className="rounded-full p-1.5 text-white/40 hover:bg-white/10 hover:text-white disabled:opacity-40">
                                <X className="h-4 w-4" />
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/**
 * "Add to a book": pick one of your books or start a new one.
 * mode "select" just returns the choice (used by the composer before posting);
 * mode "attach" adds an existing article right away (used by the ⋯ menu).
 */
export function BookPicker({ open, onClose, onChosen, postId, defaultNewTitle, cover }: {
  open: boolean;
  onClose: () => void;
  /** Called with the chosen book (already created if it was new). */
  onChosen: (book: Book, chapterNumber?: number) => void;
  /** When set, the article is added to the chosen book immediately. */
  postId?: string | null;
  defaultNewTitle?: string;
  cover?: Book['cover'];
}) {
  const reduce = useReducedMotion();
  const [books, setBooks] = useState<Book[] | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setBooks(null); setError(''); setNewTitle(defaultNewTitle || '');
    listBooks().then(setBooks).catch(() => { setBooks([]); setError("Couldn't load your books."); });
  }, [open, defaultNewTitle]);

  const choose = async (book: Book) => {
    if (busy) return;
    setBusy(true); setError('');
    try {
      if (postId) {
        const r = await addChapter(book.id, postId);
        onChosen(r.book, r.chapterNumber);
      } else onChosen(book);
      onClose();
    } catch (e: any) { setError(e?.message || "That didn't work. Try again."); }
    setBusy(false);
  };
  const createAndChoose = async () => {
    const t = newTitle.trim();
    if (!t || busy) return;
    setBusy(true); setError('');
    try { const b = await createBook({ title: t, cover: cover || undefined }); setBusy(false); await choose(b); return; }
    catch (e: any) { setError(e?.message || "Couldn't create the book."); }
    setBusy(false);
  };

  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100001] flex items-end justify-center sm:items-center" onClick={e => e.stopPropagation()}>
          <motion.div className="absolute inset-0 bg-black/70 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => !busy && onClose()} />
          <motion.div
            role="dialog" aria-modal="true" aria-label="Add to a book"
            className="relative w-full max-h-[80vh] overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#110D19] p-5 text-white sm:w-[440px] sm:rounded-[28px] pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
            initial={reduce ? { opacity: 0 } : { y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={reduce ? { opacity: 0 } : { y: 30, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
          >
            <h3 className="text-base font-bold">Add to a book</h3>
            <p className="mb-4 text-xs text-white/45">{postId ? 'It becomes the next chapter.' : 'Your article becomes the next chapter.'}</p>

            <div className="mb-4 flex gap-2">
              <input
                value={newTitle}
                onChange={e => setNewTitle(e.target.value.slice(0, 200))}
                onKeyDown={e => e.key === 'Enter' && createAndChoose()}
                placeholder="New book title"
                aria-label="New book title"
                className="min-w-0 flex-1 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm outline-none focus:border-neon-purple/60"
              />
              <button onClick={createAndChoose} disabled={!newTitle.trim() || busy} className="flex items-center gap-1 rounded-2xl bg-gradient-to-r from-neon-purple to-neon-pink px-4 text-sm font-bold disabled:opacity-40">
                <Plus className="h-4 w-4" /> New
              </button>
            </div>

            <p className="mb-2 text-[11px] font-black uppercase tracking-widest text-white/35">Your books</p>
            {books === null ? (
              <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-white/40" /></div>
            ) : books.length === 0 ? (
              <p className="py-4 text-center text-sm text-white/40">No books yet — start one above.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {books.map(b => (
                  <button key={b.id} onClick={() => choose(b)} disabled={busy} className="flex items-center gap-3 rounded-2xl border border-white/8 bg-white/[0.03] p-2.5 text-left hover:bg-white/[0.07] disabled:opacity-50">
                    <span className="h-12 w-10 shrink-0 rounded-lg ring-1 ring-white/10" style={coverBackground(b.cover)} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{b.title}</span>
                      <span className="block text-xs text-white/45">{b.chapterCount} {b.chapterCount === 1 ? 'chapter' : 'chapters'} · {b.status === 'completed' ? 'Completed' : 'Ongoing'}</span>
                    </span>
                    <span className="text-xs font-semibold text-neon-purple">Chapter {b.chapterCount + 1}</span>
                  </button>
                ))}
              </div>
            )}
            {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
