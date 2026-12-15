/**
 * "Written on SkrimChat" — the Library shelf of books people write here
 * (chapters of articles), shown above the PDF collection. Tap a book to open
 * its page; tap a chapter to read it in the article reader.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, CheckCircle2, PenLine } from 'lucide-react';
import { listShelf, listBooks, type Book } from '../lib/booksApi';
import { coverBackground } from './ArticleKit';
import { BookSheet } from './BookSheet';
import { resolvePulseAuthorDisplay, warmAuthorDirectory } from '../lib/pulseContentApi';
import { useAuthStore } from '../store/authStore';

/** With `authorId`, shows that person's own books (their /books page); without, your shelf. */
export function SkrimShelf({ authorId }: { authorId?: string } = {}) {
  const navigate = useNavigate();
  const [books, setBooks] = useState<Book[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [, setNamesReady] = useState(0);

  useEffect(() => {
    let active = true;
    const load = () => (authorId ? listBooks(authorId) : listShelf())
      .then(async b => { if (!active) return; setBooks(b); await warmAuthorDirectory(b.map(x => x.authorUserId)); active && setNamesReady(n => n + 1); })
      .catch(() => active && setBooks([]));
    load();
    window.addEventListener('skrimchat_books_changed', load);
    return () => { active = false; window.removeEventListener('skrimchat_books_changed', load); };
  }, [authorId]);

  const me = (useAuthStore.getState().user as any)?.id || '';

  return (
    <section className="space-y-3" aria-label="Written on SkrimChat">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-gray-400">
          <PenLine className="h-4 w-4 text-neon-pink" /> Written on SkrimChat
        </h2>
        {books && books.length > 0 && <span className="text-xs text-white/40">{books.length} {books.length === 1 ? 'book' : 'books'}</span>}
      </div>

      {books === null ? (
        <div className="flex gap-4 overflow-hidden">{[0, 1, 2].map(i => <div key={i} className="h-[230px] w-[160px] shrink-0 animate-pulse rounded-2xl bg-white/5" />)}</div>
      ) : books.length === 0 && authorId ? (
        <p className="text-xs text-white/45">No books written here yet.</p>
      ) : books.length === 0 ? (
        <button onClick={() => navigate('/')} className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-white/15 p-4 text-left hover:border-neon-purple/50">
          <BookOpen className="h-6 w-6 shrink-0 text-neon-purple" />
          <span>
            <span className="block text-sm font-semibold text-white">No books written here yet</span>
            <span className="block text-xs text-white/45">Write an article on Pulse and tap “Add to a book” to start the first one.</span>
          </span>
        </button>
      ) : (
        <div className="-mx-1 flex gap-4 overflow-x-auto px-1 pb-2 no-scrollbar">
          {books.map(b => {
            const author = resolvePulseAuthorDisplay(b.authorUserId, me);
            return (
              <button key={b.id} onClick={() => setOpenId(b.id)} className="group w-[160px] shrink-0 text-left">
                <div className="relative h-[220px] overflow-hidden rounded-2xl shadow-[0_18px_40px_-18px_rgba(0,0,0,0.9)] ring-1 ring-white/10 transition-transform duration-300 group-hover:-translate-y-1" style={coverBackground(b.cover)}>
                  <div className="absolute inset-y-0 left-0 w-2 bg-black/25" aria-hidden />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
                  <span className={`absolute left-3 top-3 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-widest backdrop-blur ${b.status === 'completed' ? 'bg-emerald-500/80 text-white' : 'bg-black/45 text-white'}`}>
                    {b.status === 'completed' ? <><CheckCircle2 className="h-3 w-3" /> Completed</> : '● Ongoing'}
                  </span>
                  <div className="absolute inset-x-3 bottom-3">
                    <p className="line-clamp-3 text-[15px] font-black leading-snug text-white drop-shadow">{b.title}</p>
                    <p className="mt-1 truncate text-[11px] text-white/75">by {author.displayName}</p>
                  </div>
                </div>
                <p className="mt-2 text-[11px] text-white/45">{b.chapterCount} {b.chapterCount === 1 ? 'chapter' : 'chapters'}</p>
              </button>
            );
          })}
        </div>
      )}

      <BookSheet
        bookId={openId}
        onClose={() => setOpenId(null)}
        onOpenChapter={(postId) => { setOpenId(null); navigate(`/?article=${encodeURIComponent(postId)}`); }}
      />
    </section>
  );
}
