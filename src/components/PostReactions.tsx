/**
 * Compact reactions for Pulse feed cards.
 *
 *  <ReactButton>      replaces the ⚡ bolt. Tap = pulse (or remove your
 *                     reaction). Long-press (phone) or hover (computer) opens
 *                     a picker with all reactions and their names. Shows the
 *                     reaction you picked.
 *  <ReactionSummary>  only when a post has reactions: the top 3 emojis and
 *                     the total. Tap it to see who reacted (real people).
 *
 * This replaces the always-visible row of 8 chips with "0" counts.
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Zap, X, Loader2, ChevronLeft } from 'lucide-react';
import { SKRIM_REACTIONS, REACTION_FACES, reactionInfo, reactionGroupOf, groupReactionCounts } from '../lib/mock/mockData';
import { listReactors, resolvePulseAuthorDisplay } from '../lib/pulseContentApi';
import { useAuthStore } from '../store/authStore';

const label = (id: string) => {
  const n = reactionInfo(id)?.name || id;
  return n === 'OMG' ? 'OMG' : n.charAt(0) + n.slice(1).toLowerCase();
};
const FACES = REACTION_FACES as Record<string, ReadonlyArray<{ id: string; emoji: string }>>;

const HINT_KEY = 'skrimchat_reaction_hint_seen';
let hintClaimed = false; // only one card in the feed shows the first-time hint

export function reactionTotal(reactions?: Record<string, number> | null): number {
  return Object.values(reactions || {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
}

/**
 * The reactions that have votes, most first (ties keep the standard order).
 * Feels/Mad faces count together; the emoji shown is the face most used.
 */
export function topReactions(reactions?: Record<string, number> | null, max = 3): Array<{ group: string; emoji: string; count: number }> {
  const order = SKRIM_REACTIONS.map(r => r.id as string);
  const grouped = groupReactionCounts(reactions);
  return Object.entries(grouped)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1] || order.indexOf(a[0]) - order.indexOf(b[0]))
    .slice(0, max)
    .map(([group, count]) => {
      const faces = FACES[group];
      const best = faces
        ? [...faces].sort((x, y) => (Number(reactions?.[y.id]) || 0) - (Number(reactions?.[x.id]) || 0))[0].emoji
        : reactionInfo(group)!.emoji;
      return { group, emoji: best, count };
    });
}

// ─── React button + picker ──────────────────────────────────────────────────

export function ReactButton({
  postId,
  myReactionId,
  onReact,
  tone = 'dark',
  size = 'md',
}: {
  postId: string;
  myReactionId?: string | null;
  /** (postId, reactionId | null) — null removes your reaction. */
  onReact: (postId: string, reactionId: string | null) => void;
  /** 'light' = on a light/coloured card background. */
  tone?: 'dark' | 'light';
  size?: 'md' | 'lg';
}) {
  const [open, setOpen] = useState(false);
  const [faceGroup, setFaceGroup] = useState<string | null>(null); // face chooser (unused while every reaction has one emoji)
  const menuRef = useRef<HTMLDivElement>(null);
  // The picker is drawn on top of the page (not inside the post, which clips
  // its contents) and positioned just above the button, kept on screen.
  const [pos, setPos] = useState<{ left: number; bottom: number } | null>(null);
  const [showHint, setShowHint] = useState(() => {
    try {
      if (hintClaimed || localStorage.getItem(HINT_KEY)) return false;
      hintClaimed = true;
      return true;
    } catch {
      return false;
    }
  });
  const wrapRef = useRef<HTMLDivElement>(null);
  const pressTimer = useRef<number | undefined>(undefined);
  const hoverTimer = useRef<number | undefined>(undefined);
  const closeTimer = useRef<number | undefined>(undefined);
  const suppressClick = useRef(false);
  const reduce = useReducedMotion();
  const mineInfo = reactionInfo(myReactionId);
  const mine = mineInfo ? myReactionId! : null;

  // Pop the button (and float a small copy of the emoji up) whenever the
  // reaction changes to a new one — not on first load.
  const prevMine = useRef(mine);
  const [pop, setPop] = useState(0);
  useEffect(() => {
    if (mine && mine !== prevMine.current) setPop(k => k + 1);
    prevMine.current = mine;
  }, [mine]);
  const coarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

  const dismissHint = () => {
    if (!showHint) return;
    setShowHint(false);
    try { localStorage.setItem(HINT_KEY, '1'); } catch { /* ignore */ }
  };
  const openPicker = () => { setFaceGroup(null); setOpen(true); dismissHint(); };

  useLayoutEffect(() => {
    if (!open) { setPos(null); return; }
    const place = () => {
      const btn = wrapRef.current?.getBoundingClientRect();
      if (!btn) return;
      const width = menuRef.current?.offsetWidth || 0;
      const vw = window.innerWidth;
      const margin = 8;
      const left = Math.max(margin, Math.min(btn.left, vw - margin - width));
      setPos({ left, bottom: window.innerHeight - btn.top + 8 });
    };
    place();
    requestAnimationFrame(place); // again once the picker's width is known
  }, [open, faceGroup]);

  // The picker is pinned to the screen, so close it if the feed scrolls.
  useEffect(() => {
    if (!open) return;
    const onScroll = (e: Event) => { if (!menuRef.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('scroll', onScroll, true);
    return () => window.removeEventListener('scroll', onScroll, true);
  }, [open]);

  // Close on outside tap / Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!wrapRef.current?.contains(t) && !menuRef.current?.contains(t)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => () => {
    window.clearTimeout(pressTimer.current);
    window.clearTimeout(hoverTimer.current);
    window.clearTimeout(closeTimer.current);
  }, []);

  const choose = (id: string) => {
    // Feels and Mad: first pick the reaction, then which face.
    if (FACES[id] && faceGroup !== id) { setFaceGroup(id); return; }
    setOpen(false);
    setFaceGroup(null);
    onReact(postId, id === mine ? null : id);
  };

  const iconSize = size === 'lg' ? 'w-6 h-6' : 'w-5 h-5';
  const idle = tone === 'light' ? 'text-black/45 group-hover:text-neon-purple' : 'text-white/50 group-hover:text-neon-purple';

  return (
    <div
      ref={wrapRef}
      className="relative"
      onMouseEnter={() => { if (coarse) return; window.clearTimeout(closeTimer.current); hoverTimer.current = window.setTimeout(openPicker, 450); }}
      onMouseLeave={() => { window.clearTimeout(hoverTimer.current); closeTimer.current = window.setTimeout(() => setOpen(false), 250); }}
    >
      <button
        type="button"
        aria-label={mine ? `Your reaction: ${label(mine)}. Tap to remove, hold for more reactions` : 'Pulse this post. Hold for more reactions'}
        aria-haspopup="menu"
        aria-expanded={open}
        className="group flex items-center gap-1.5 select-none"
        style={{ WebkitTouchCallout: 'none' }}
        onContextMenu={e => e.preventDefault()}
        onPointerDown={e => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          suppressClick.current = false;
          pressTimer.current = window.setTimeout(() => { suppressClick.current = true; openPicker(); }, 450);
        }}
        onPointerUp={() => window.clearTimeout(pressTimer.current)}
        onPointerLeave={() => window.clearTimeout(pressTimer.current)}
        onClick={e => {
          e.stopPropagation();
          if (suppressClick.current) { suppressClick.current = false; return; }
          setOpen(false);
          onReact(postId, mine ? null : 'pulse');
        }}
        onKeyDown={e => {
          // Keyboard: Shift+Enter or ArrowUp opens the picker.
          if ((e.key === 'Enter' && e.shiftKey) || e.key === 'ArrowUp') { e.preventDefault(); openPicker(); }
        }}
      >
        <motion.span
          key={pop}
          className="relative inline-flex"
          initial={pop && !reduce ? { scale: 0.4 } : false}
          animate={pop && !reduce ? { scale: [0.4, 1.45, 0.9, 1.1, 1] } : { scale: 1 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        >
          {mine && mine !== 'pulse' ? (
            <span className={`${size === 'lg' ? 'text-[22px]' : 'text-lg'} leading-none drop-shadow`}>{mineInfo!.emoji}</span>
          ) : (
            <Zap className={`${iconSize} transition-all ${mine === 'pulse' ? 'text-neon-purple fill-neon-purple' : idle}`} />
          )}
          {pop > 0 && !reduce && mineInfo && (
            <motion.span
              key={`float-${pop}`}
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 text-base leading-none"
              initial={{ y: 0, opacity: 1, scale: 0.8 }}
              animate={{ y: -34, opacity: 0, scale: 1.3 }}
              transition={{ duration: 0.75, ease: 'easeOut' }}
            >
              {mineInfo.emoji}
            </motion.span>
          )}
        </motion.span>
        {mine && (
          // On coloured posts the reaction's own colour can vanish (yellow on yellow), so use dark text there.
          <span className={`text-xs font-bold ${tone === 'light' ? 'text-black/75' : ''}`} style={tone === 'light' ? undefined : { color: mineInfo!.color }}>{label(mine)}</span>
        )}
      </button>

      {typeof document !== 'undefined' && createPortal(
      <AnimatePresence>
        {open && (
          <motion.div
            ref={menuRef}
            role="menu"
            aria-label="Choose a reaction"
            style={{ position: 'fixed', left: pos?.left ?? -9999, bottom: pos?.bottom ?? 0, visibility: pos ? 'visible' : 'hidden' }}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            className="z-[100000] flex w-max max-w-[calc(100vw-1rem)] flex-wrap justify-center gap-0.5 rounded-[26px] border border-white/10 bg-[#141020]/95 p-1.5 shadow-[0_12px_40px_-8px_rgba(0,0,0,0.8)] backdrop-blur"
            onMouseEnter={() => window.clearTimeout(closeTimer.current)}
            onClick={e => e.stopPropagation()}
          >
            {faceGroup ? (
              <>
                <button type="button" aria-label="Back to all reactions" onClick={() => setFaceGroup(null)} className="grid place-items-center rounded-full px-1.5 text-white/60 hover:bg-white/10 hover:text-white">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                {FACES[faceGroup].map((f, i) => (
                  <button
                    key={f.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={mine === f.id}
                    aria-label={`${label(faceGroup)} ${f.emoji}`}
                    autoFocus={i === 0}
                    onClick={() => choose(f.id)}
                    className={`group/r flex flex-col items-center rounded-full px-2 pt-1 pb-0.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-neon-purple ${mine === f.id ? 'bg-white/15' : 'hover:bg-white/10'}`}
                  >
                    <span className="text-[24px] leading-none transition-transform group-hover/r:-translate-y-1 group-hover/r:scale-125">{f.emoji}</span>
                    <span className="mt-0.5 text-[9px] font-bold tracking-wide text-white/60">{label(faceGroup)}</span>
                  </button>
                ))}
              </>
            ) : SKRIM_REACTIONS.map((r, i) => (
              <button
                key={r.id}
                type="button"
                role="menuitemradio"
                aria-checked={reactionGroupOf(mine) === r.id}
                aria-label={FACES[r.id] ? `${label(r.id)} (choose a face)` : label(r.id)}
                title={label(r.id)}
                autoFocus={i === 0}
                onClick={() => choose(r.id)}
                className={`group/r relative flex flex-col items-center rounded-full px-1.5 pt-1 pb-0.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-neon-purple ${reactionGroupOf(mine) === r.id ? 'bg-white/15' : 'hover:bg-white/10'}`}
              >
                <span className="text-[22px] leading-none transition-transform group-hover/r:-translate-y-1 group-hover/r:scale-125">{r.id === reactionGroupOf(mine) ? mineInfo!.emoji : r.emoji}</span>
                <span className="mt-0.5 whitespace-nowrap text-[9px] font-bold tracking-wide text-white/60">{label(r.id)}{FACES[r.id] ? ' ›' : ''}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      , document.body)}

      {showHint && !open && (
        <div className="absolute bottom-full left-0 z-30 mb-2 flex items-center gap-2 whitespace-nowrap rounded-full bg-neon-purple px-3 py-1.5 text-[11px] font-semibold text-white shadow-lg">
          {coarse ? 'Hold ⚡ for more reactions' : 'Hover over ⚡ for more reactions'}
          <button type="button" aria-label="Dismiss tip" onClick={e => { e.stopPropagation(); dismissHint(); }} className="hit-44 relative rounded-full p-0.5 hover:bg-white/20">
            <X className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Summary + who reacted ──────────────────────────────────────────────────

export function ReactionSummary({
  reactions,
  contentType = 'pulse_post',
  contentId,
}: {
  reactions?: Record<string, number> | null;
  contentType?: 'pulse_post' | 'spark' | 'vibe';
  contentId?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const total = reactionTotal(reactions);
  const top = topReactions(reactions, 3);
  if (total <= 0) return null;

  return (
    <>
      <button
        type="button"
        onClick={e => { e.stopPropagation(); setOpen(true); }}
        aria-label={`${total} ${total === 1 ? 'reaction' : 'reactions'}. See who reacted`}
        className="inline-flex items-center gap-1.5 rounded-full bg-black/55 py-1 pl-1.5 pr-2.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-black/70"
      >
        <span className="flex -space-x-1">
          {top.map(t => (
            <span key={t.group} className="grid h-5 w-5 place-items-center rounded-full bg-[#1b1626] text-[13px] ring-2 ring-black/40">{t.emoji}</span>
          ))}
        </span>
        {total.toLocaleString()}
      </button>
      <WhoReactedSheet open={open} onClose={() => setOpen(false)} reactions={reactions || {}} contentType={contentType} contentId={contentId} />
    </>
  );
}

function WhoReactedSheet({ open, onClose, reactions, contentType, contentId }: {
  open: boolean;
  onClose: () => void;
  reactions: Record<string, number>;
  contentType: 'pulse_post' | 'spark' | 'vibe';
  contentId?: string | null;
}) {
  const reduce = useReducedMotion();
  const [rows, setRows] = useState<Array<{ id: string; type: string; name: string; handle: string; avatar: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<string>('all');
  const used = useMemo(() => topReactions(reactions, 8), [reactions]);

  useEffect(() => {
    if (!open) return;
    setFilter('all');
    if (!contentId) { setRows([]); setError('Not available for this post yet.'); return; }
    let active = true;
    setLoading(true);
    setError('');
    listReactors(contentType, contentId)
      .then(list => {
        if (!active) return;
        const me = (useAuthStore.getState().user as any)?.id || '';
        setRows(list.map(r => {
          const d = resolvePulseAuthorDisplay(r.userId, me);
          return { id: r.userId, type: r.reactionType, name: r.userId === me ? 'You' : d.displayName, handle: d.handle, avatar: d.avatar };
        }));
      })
      .catch(() => active && setError("Couldn't load who reacted. Try again."))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [open, contentType, contentId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const shown = filter === 'all' ? rows : rows.filter(r => reactionGroupOf(r.type) === filter);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100000] flex items-end sm:items-center justify-center" onClick={e => e.stopPropagation()}>
          <motion.div className="absolute inset-0 bg-black/70 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Who reacted"
            className="relative flex max-h-[75vh] w-full flex-col rounded-t-[28px] border border-white/10 bg-[#110D19] text-white sm:w-[420px] sm:rounded-[28px] pb-[env(safe-area-inset-bottom)]"
            initial={reduce ? { opacity: 0 } : { y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { y: 30, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
          >
            <div className="flex items-center justify-between px-5 pt-4 pb-2">
              <h3 className="text-base font-bold">Reactions</h3>
              <button type="button" onClick={onClose} aria-label="Close" className="grid h-11 w-11 place-items-center rounded-full hover:bg-white/10"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex gap-1.5 overflow-x-auto px-4 pb-3 no-scrollbar">
              <button type="button" onClick={() => setFilter('all')} className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${filter === 'all' ? 'bg-neon-purple text-white' : 'bg-white/5 text-white/70 hover:bg-white/10'}`}>
                All {reactionTotal(reactions)}
              </button>
              {used.map(t => (
                <button key={t.group} type="button" onClick={() => setFilter(t.group)} className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold ${filter === t.group ? 'bg-neon-purple text-white' : 'bg-white/5 text-white/70 hover:bg-white/10'}`}>
                  <span>{t.emoji}</span>{t.count}
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto border-t border-white/5 px-4 py-2">
              {loading && <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-white/50" /></div>}
              {!loading && error && <p className="py-6 text-center text-sm text-white/50">{error}</p>}
              {!loading && !error && shown.length === 0 && <p className="py-6 text-center text-sm text-white/50">No one yet.</p>}
              {!loading && !error && shown.map(r => (
                <div key={`${r.id}_${r.type}`} className="flex items-center gap-3 py-2">
                  <div className="relative">
                    <img src={r.avatar} alt="" className="h-10 w-10 rounded-full object-cover" />
                    <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-[#110D19] text-xs">{reactionInfo(r.type)?.emoji}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{r.name}</p>
                    <p className="truncate text-xs text-white/45">{r.handle}</p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
