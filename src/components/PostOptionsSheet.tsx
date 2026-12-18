/**
 * The "..." menu on Pulse feed cards.
 *   Your own post:  Edit text, Pin, Comment settings, Delete (with confirmation)
 *   Someone else's: Report
 * Cards render <PostMoreButton post={post} />; the screen provides what the
 * button opens through <PostMoreContext.Provider>.
 */
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { MoreHorizontal, Pencil, Trash2, MessageSquareOff, Flag, ChevronLeft, Loader2, BookOpen, Link2, UserPlus, UserMinus, EyeOff, VolumeX, Ban, Megaphone, Pin, PinOff, BarChart3 } from 'lucide-react';
import { isPostPinned, togglePinPost } from '../lib/mock/mockSocialGraph';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { getFollowStatus, followUser, unfollowUser } from '../lib/userProfileApi';
import { shareLinkFor } from '../lib/shareLinks';

export const PostMoreContext = createContext<((post: any) => void) | null>(null);

export function PostMoreButton({ post, iconClassName = 'w-5 h-5 text-white/30' }: { post: any; iconClassName?: string }) {
  const open = useContext(PostMoreContext);
  return (
    <button
      type="button"
      aria-label="Post options"
      onClick={(e) => {
        e.stopPropagation();
        open?.(post);
      }}
      className="-m-1.5 p-1.5 rounded-full hover:bg-white/10 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-neon-purple"
    >
      <MoreHorizontal className={iconClassName} />
    </button>
  );
}

type Mode = 'menu' | 'edit' | 'delete' | 'report' | 'mute' | 'block';
const REPORT_REASONS: Array<{ id: 'spam' | 'harassment' | 'inappropriate' | 'other'; label: string }> = [
  { id: 'spam', label: 'Spam or misleading' },
  { id: 'harassment', label: 'Harassment or bullying' },
  { id: 'inappropriate', label: 'Inappropriate content' },
  { id: 'other', label: 'Something else' },
];

export interface PostOptionsSheetProps {
  post: any | null;
  isOwn: boolean;
  onClose: () => void;
  onSaveEdit: (post: any, text: string) => Promise<void>;
  onDelete: (post: any) => Promise<void>;
  onReport: (post: any, reason: 'spam' | 'harassment' | 'inappropriate' | 'other') => Promise<void>;
  /** Someone else's post: hide just this post from your feed. */
  onHide?: (post: any) => void;
  /** Someone else's post: their posts stop showing in your feed (server-side mute). */
  onMute?: (post: any) => Promise<void>;
  /** Someone else's post: block them (server-side; also removes follows both ways). */
  onBlock?: (post: any) => Promise<void>;
  onCommentSettings?: (post: any) => void;
  /** Own articles: add to / remove from a book. */
  onBookAction?: (post: any) => void;
  /** Own posts: start an ad for this post (Medium round 12, JRN-B05). */
  onPromote?: (post: any) => void;
  /** Own posts: see views, reach, saves and shares (round 6, PUL-P-I05). */
  onInsights?: (post: any) => void;
}

function postText(post: any): string {
  // Articles: edit the full body (markdown), not the feed preview.
  if (post?.type === 'longform') return String(post?.body ?? '');
  return String(post?.text ?? post?.caption ?? '');
}

export function PostOptionsSheet({ post, isOwn, onClose, onSaveEdit, onDelete, onReport, onCommentSettings, onBookAction, onHide, onMute, onBlock, onPromote, onInsights }: PostOptionsSheetProps) {
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<Mode>('menu');
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const textRef = useRef<HTMLTextAreaElement>(null);
  // IDN-B18: pin/unpin your own post from its ⋯ menu.
  const me = useCurrentUser();
  const myUsername: string = (me as { username?: string } | null)?.username || '';
  const pinId: string = String(post?.serverPostId || '');
  const [pinned, setPinned] = useState<boolean | null>(null);
  useEffect(() => {
    setPinned(null);
    if (!post || !isOwn || !pinId || !myUsername) return;
    let alive = true;
    isPostPinned(myUsername, pinId).then(v => { if (alive) setPinned(v); }).catch(() => {});
    return () => { alive = false; };
  }, [post, isOwn, pinId, myUsername]);

  useEffect(() => {
    if (post) {
      setMode('menu');
      setDraft(postText(post));
      setBusy(false);
      setError('');
    }
  }, [post]);

  useEffect(() => {
    if (mode === 'edit') window.setTimeout(() => textRef.current?.focus(), 60);
  }, [mode]);

  // Follow state for the author of someone else's post (real follow graph).
  const authorId: string | null = post?.authorUserId || null;
  const authorName: string = post?.handle || post?.user || 'this person';
  const [following, setFollowing] = useState<boolean | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  useEffect(() => {
    setFollowing(null);
    setLinkCopied(false);
    if (!post || isOwn || !authorId) return;
    let alive = true;
    getFollowStatus(authorId).then(s => { if (alive) setFollowing(s.isFollowing); }).catch(() => {});
    return () => { alive = false; };
  }, [post, isOwn, authorId]);

  const copyLink = async () => {
    const id = String(post?.serverPostId || post?.id || '');
    try { await navigator.clipboard.writeText(shareLinkFor('post', id)); setLinkCopied(true); window.setTimeout(onClose, 700); }
    catch { setError("Couldn't copy the link."); }
  };
  const toggleFollow = () => run(async () => {
    if (!authorId) return;
    if (following) await unfollowUser(authorId); else await followUser(authorId);
  });

  useEffect(() => {
    if (!post) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [post, busy, onClose]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      onClose();
    } catch (e: any) {
      setError(e?.message ? `That didn't work: ${e.message}` : "That didn't work. Check your connection and try again.");
      setBusy(false);
    }
  };

  const hasMedia = !!(post?.image || post?.images?.length || post?.videoSrc || post?.image1);
  const canSave = !busy && draft.trim() !== postText(post).trim() && (hasMedia || draft.trim().length > 0);

  const row = (icon: React.ReactNode, label: string, onClick: () => void, danger = false) => (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left text-[15px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-neon-purple ${danger ? 'text-red-400 hover:bg-red-500/10' : 'text-white hover:bg-white/5'}`}
    >
      {icon}
      {label}
    </button>
  );

  const back = (title: string) => (
    <div className="mb-3 flex items-center gap-2">
      <button type="button" onClick={() => setMode('menu')} disabled={busy} aria-label="Back" className="min-w-11 min-h-11 grid place-items-center rounded-full text-white/70 hover:bg-white/10 disabled:opacity-40">
        <ChevronLeft className="h-5 w-5" />
      </button>
      <h3 className="text-base font-bold text-white">{title}</h3>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {post && (
        <div className="fixed inset-0 z-[100000] flex items-end sm:items-center justify-center" onClick={(e) => e.stopPropagation()}>
          <motion.div className="absolute inset-0 bg-black/70 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => !busy && onClose()} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Post options"
            className="relative w-full sm:w-[420px] rounded-t-[28px] sm:rounded-[28px] border border-white/10 bg-[#110D19] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-white shadow-[0_30px_80px_-20px_rgba(176,38,255,0.45)]"
            initial={reduce ? { opacity: 0 } : { y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { y: 30, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
          >
            <div className="sm:hidden mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />

            {mode === 'menu' && (
              <div className="flex flex-col">
                {isOwn ? (
                  <>
                    {row(<Pencil className="h-5 w-5 text-neon-purple" />, hasMedia ? 'Edit caption' : 'Edit text', () => setMode('edit'))}
                    {onBookAction && post?.type === 'longform' && row(<BookOpen className="h-5 w-5 text-neon-purple" />, post.book ? `Remove from "${post.book.title || 'book'}"` : 'Add to a book', () => { onBookAction(post); onClose(); })}
                    {pinId && pinned !== null && row(pinned ? <PinOff className="h-5 w-5 text-neon-purple" /> : <Pin className="h-5 w-5 text-neon-purple" />, pinned ? 'Unpin from profile' : 'Pin to profile', () => run(async () => { await togglePinPost(myUsername, pinId); }))}
                    {onCommentSettings && row(<MessageSquareOff className="h-5 w-5 text-neon-purple" />, 'Comment settings', () => { onCommentSettings(post); onClose(); })}
                    {onInsights && post?.serverPostId && row(<BarChart3 className="h-5 w-5 text-neon-blue" />, 'See numbers', () => { onClose(); onInsights(post); })}
                    {onPromote && post?.serverPostId && (hasMedia ? row(<Megaphone className="h-5 w-5 text-neon-purple" />, 'Promote', () => { onClose(); onPromote(post); })
                      : <p className="px-4 py-2 text-xs text-white/40">Only posts with a photo or video can be promoted.</p>)}
                    {row(<Link2 className="h-5 w-5 text-neon-blue" />, linkCopied ? 'Link copied ✓' : 'Copy link', copyLink)}
                    {row(<Trash2 className="h-5 w-5" />, 'Delete post', () => setMode('delete'), true)}
                  </>
                ) : (
                  <>
                    {row(<Link2 className="h-5 w-5 text-neon-blue" />, linkCopied ? 'Link copied ✓' : 'Copy link', copyLink)}
                    {authorId && following !== null && row(
                      following ? <UserMinus className="h-5 w-5 text-neon-purple" /> : <UserPlus className="h-5 w-5 text-neon-purple" />,
                      following ? `Unfollow ${authorName}` : `Follow ${authorName}`, toggleFollow)}
                    {onHide && row(<EyeOff className="h-5 w-5 text-white/70" />, 'Hide this post', () => { onHide(post); onClose(); })}
                    {onMute && authorId && row(<VolumeX className="h-5 w-5 text-white/70" />, `Mute ${authorName}`, () => setMode('mute'))}
                    {onBlock && authorId && row(<Ban className="h-5 w-5" />, `Block ${authorName}`, () => setMode('block'), true)}
                    {row(<Flag className="h-5 w-5" />, 'Report post', () => setMode('report'), true)}
                  </>
                )}
                {error && mode === 'menu' && <p className="mt-2 px-2 text-sm text-red-400">{error}</p>}
                <button type="button" onClick={onClose} className="mt-2 rounded-2xl bg-white/5 py-3 text-sm font-semibold text-white/70 hover:bg-white/10">
                  Cancel
                </button>
              </div>
            )}

            {mode === 'edit' && (
              <div>
                {back(hasMedia ? 'Edit caption' : 'Edit text')}
                <textarea
                  ref={textRef}
                  value={draft}
                  maxLength={4000}
                  onChange={(e) => setDraft(e.target.value)}
                  rows={5}
                  className="w-full resize-none rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-[15px] leading-relaxed text-white outline-none focus:border-neon-purple/60"
                />
                <div className="mt-1 text-right text-xs text-white/40">{draft.length}/4000</div>
                {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
                <button
                  type="button"
                  disabled={!canSave}
                  onClick={() => run(() => onSaveEdit(post, draft))}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-neon-purple to-neon-pink py-3 text-sm font-bold text-white disabled:opacity-40"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save changes
                </button>
              </div>
            )}

            {mode === 'mute' && (
              <div>
                {back(`Mute ${authorName}?`)}
                <p className="mb-4 px-1 text-sm leading-relaxed text-white/60">Their posts stop showing in your feed. They won't be told, and you can unmute them from their profile or Privacy settings.</p>
                {error && <p className="mb-3 text-sm text-red-400">{error}</p>}
                <button type="button" disabled={busy} onClick={() => run(() => onMute!(post))}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white/10 py-3 text-sm font-bold text-white hover:bg-white/15 disabled:opacity-50">
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Mute
                </button>
              </div>
            )}

            {mode === 'block' && (
              <div>
                {back(`Block ${authorName}?`)}
                <p className="mb-4 px-1 text-sm leading-relaxed text-white/60">They won't be able to see your posts or message you, and you won't see theirs. Any follow between you is removed. They won't be told.</p>
                {error && <p className="mb-3 text-sm text-red-400">{error}</p>}
                <button type="button" disabled={busy} onClick={() => run(() => onBlock!(post))}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-red-500 py-3 text-sm font-bold text-white hover:bg-red-600 disabled:opacity-50">
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Block
                </button>
              </div>
            )}

            {mode === 'delete' && (
              <div>
                {back('Delete this post?')}
                <p className="mb-4 px-1 text-sm leading-relaxed text-white/60">It will be removed for everyone, along with its reactions and comments. This can't be undone.</p>
                {error && <p className="mb-3 text-sm text-red-400">{error}</p>}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(() => onDelete(post))}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-red-500 py-3 text-sm font-bold text-white hover:bg-red-600 disabled:opacity-50"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Delete post
                </button>
              </div>
            )}

            {mode === 'report' && (
              <div>
                {back('Why are you reporting this?')}
                <div className="flex flex-col">
                  {REPORT_REASONS.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      disabled={busy}
                      onClick={() => run(() => onReport(post, r.id))}
                      className="rounded-2xl px-4 py-3.5 text-left text-[15px] font-medium text-white hover:bg-white/5 disabled:opacity-40"
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
                {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
