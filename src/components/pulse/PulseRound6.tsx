/**
 * Improvements round 6 (Pulse): small pieces the Pulse screen uses.
 *  - ComposerEmojiButton (PUL-I02): emoji with your recent ones first.
 *  - LinkCard (PUL-P-I05): title, picture and site of a link, with Remove.
 *  - PostingBar (PUL-P-I10): "Posting…" with Undo for 5 seconds.
 *  - PostInsightsSheet (PUL-P-I07): views, reach, saves and shares of your post.
 *  - SaveFolderSheet (PUL-P-I08): pick or make a folder for a saved post.
 *  - PulseSearchSheet (PUL-P-I04): Posts / People / Tags, recent searches, trending tags.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Smile, X, Link2, Eye, Users, Bookmark, Share2, Search, Hash, FolderPlus, Check, Clock } from '../ui/icons';
import { IconButton } from '../ui/IconButton';
import { isTrustedMediaUrl } from '../../lib/mediaHosts';
import type { PulseLinkPreview } from '../../lib/pulseContentApi';
import {
  QUICK_EMOJI, RECENT_EMOJI_KEY, RECENT_PULSE_SEARCH_KEY, SUGGESTED_FOLDERS, cleanFolderName, compactCount,
  linkDomain, pushRecent, readList, writeList,
} from '../../lib/pulse/round6';
import { getPostInsights, getTrendingTags, searchPulse, type PostInsights, type PulseSearchResult } from '../../lib/pulse/pulseExtrasApi';

/** One glass look shared by Pulse's floating pieces (PUL-P-I10). */
export const GLASS = 'bg-black/60 backdrop-blur-xl border border-white/10';

function BottomSheet({ open, onClose, title, children, testId }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; testId?: string }) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            role="dialog" aria-modal="true" aria-label={title} data-testid={testId}
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="fixed bottom-0 inset-x-0 mx-auto w-full sm:max-w-[560px] z-[130] bg-[#0d0010] rounded-t-3xl border-t border-white/10 max-h-[85vh] flex flex-col"
          >
            <div className="flex items-center justify-between px-4 pt-3 pb-2">
              <h2 className="text-white font-bold text-base">{title}</h2>
              <IconButton icon={X} label="Close" variant="plain" onClick={onClose} />
            </div>
            <div className="flex-1 overflow-y-auto px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">{children}</div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// ── Emoji (PUL-I02) ─────────────────────────────────────────────────────────
export function ComposerEmojiButton({ onPick }: { onPick: (emoji: string) => void }) {
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState<string[]>(() => readList(RECENT_EMOJI_KEY));
  const pick = (e: string) => {
    const next = pushRecent(recent, e);
    setRecent(next);
    writeList(RECENT_EMOJI_KEY, next);
    onPick(e);
  };
  return (
    <div className="relative">
      <button
        type="button" aria-expanded={open} aria-label="Add emoji" onClick={() => setOpen((v) => !v)}
        className={`min-h-11 w-full flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-full transition-colors text-xs font-semibold ${open ? 'text-neon-purple bg-neon-purple/10' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}
      >
        <Smile className="w-5 h-5" /> Emoji
      </button>
      {open && (
        <div data-testid="composer-emoji-panel" className={`absolute bottom-full left-0 mb-2 w-[272px] max-w-[85vw] rounded-2xl p-2 z-10 ${GLASS}`}>
          {recent.length > 0 && (
            <>
              <p className="text-[11px] text-white/50 px-1 pb-1">Recent</p>
              <div className="grid grid-cols-8 gap-0.5 pb-1 mb-1 border-b border-white/10">
                {recent.map((e) => <button key={`r-${e}`} type="button" onClick={() => pick(e)} className="h-8 rounded-lg hover:bg-white/10 text-xl" aria-label={`Add ${e}`}>{e}</button>)}
              </div>
            </>
          )}
          <div className="grid grid-cols-8 gap-0.5">
            {QUICK_EMOJI.map((e) => <button key={e} type="button" onClick={() => pick(e)} className="h-8 rounded-lg hover:bg-white/10 text-xl" aria-label={`Add ${e}`}>{e}</button>)}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Link card (PUL-P-I05) ───────────────────────────────────────────────────
export function LinkCard({ preview, onRemove, loading }: { preview: PulseLinkPreview | null; onRemove?: () => void; loading?: boolean }) {
  if (loading) {
    return <div data-testid="link-card-loading" className="rounded-2xl border border-white/10 bg-white/5 p-3 text-xs text-white/50">Getting link preview…</div>;
  }
  if (!preview) return null;
  // Only pictures from the app's own media hosts load; others show a link icon.
  const img = preview.imageUrl && isTrustedMediaUrl(preview.imageUrl) ? preview.imageUrl : null;
  const domain = preview.siteName || linkDomain(preview.url);
  const body = (
    <div className="flex items-stretch gap-3 min-w-0">
      {img ? (
        <img src={img} alt="" loading="lazy" decoding="async" className="w-20 h-20 rounded-xl object-cover shrink-0" />
      ) : (
        <div className="w-14 h-14 rounded-xl bg-white/10 flex items-center justify-center shrink-0"><Link2 className="w-6 h-6 text-white/60" /></div>
      )}
      <div className="min-w-0 flex-1 py-0.5">
        <p className="text-white text-sm font-semibold line-clamp-2">{preview.title}</p>
        {preview.description && <p className="text-white/60 text-xs line-clamp-2 mt-0.5">{preview.description}</p>}
        <p className="text-white/40 text-[11px] mt-1 truncate">{domain}</p>
      </div>
    </div>
  );
  return (
    <div data-testid="link-card" className="relative rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur-xl p-2.5">
      {onRemove ? body : <a href={preview.url} target="_blank" rel="noopener noreferrer nofollow" className="block">{body}</a>}
      {onRemove && (
        <button type="button" onClick={onRemove} className="mt-2 text-xs font-semibold text-white/60 hover:text-white min-h-11 px-2" data-testid="link-card-remove">
          Remove preview
        </button>
      )}
    </div>
  );
}

// ── Posting bar (PUL-P-I10) ─────────────────────────────────────────────────
export function PostingBar({ phase, onUndo }: { phase: 'waiting' | 'posting' | null; onUndo?: () => void }) {
  return (
    <AnimatePresence>
      {phase && (
        <motion.div
          role="status" aria-live="polite" data-testid="posting-bar"
          initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
          className={`fixed left-1/2 -translate-x-1/2 bottom-[calc(var(--bottom-nav-h,64px)+12px)] z-[140] rounded-full px-4 py-2 flex items-center gap-3 text-sm text-white ${GLASS}`}
        >
          <span className="w-2 h-2 rounded-full bg-neon-purple animate-pulse" aria-hidden />
          <span>{phase === 'waiting' ? 'Posting in a moment…' : 'Posting…'}</span>
          {phase === 'waiting' && onUndo && (
            <button type="button" onClick={onUndo} className="min-h-11 px-2 font-bold text-neon-purple" data-testid="posting-undo">Undo</button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ── Own-post numbers (PUL-P-I07) ────────────────────────────────────────────
export function PostInsightsSheet({ postId, onClose }: { postId: string | null; onClose: () => void }) {
  const [data, setData] = useState<PostInsights | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!postId) return;
    let alive = true;
    setData(null); setError(null);
    getPostInsights(postId).then((d) => { if (alive) setData(d); }).catch(() => { if (alive) setError("Couldn't load your numbers. Try again in a moment."); });
    return () => { alive = false; };
  }, [postId]);
  const rows: Array<{ icon: typeof Eye; label: string; value?: number; hint: string }> = [
    { icon: Eye, label: 'Views', value: data?.views, hint: 'Times your post was opened' },
    { icon: Users, label: 'Reach', value: data?.reach, hint: 'Different people who saw it' },
    { icon: Bookmark, label: 'Saves', value: data?.saves, hint: 'People who saved it' },
    { icon: Share2, label: 'Shares', value: data?.shares, hint: 'Reposts and re-shares to Sparks' },
  ];
  return (
    <BottomSheet open={!!postId} onClose={onClose} title="Your post's numbers" testId="post-insights">
      {error ? <p className="text-sm text-red-300 py-4">{error}</p> : (
        <div className="grid grid-cols-2 gap-2 py-2">
          {rows.map(({ icon: Icon, label, value, hint }) => (
            <div key={label} className="rounded-2xl bg-white/5 border border-white/10 p-3">
              <div className="flex items-center gap-1.5 text-white/60 text-xs"><Icon className="w-4 h-4" />{label}</div>
              <p className="text-white text-2xl font-bold mt-1" data-testid={`insight-${label.toLowerCase()}`}>{value === undefined ? '…' : compactCount(value)}</p>
              <p className="text-white/40 text-[11px] mt-0.5">{hint}</p>
            </div>
          ))}
        </div>
      )}
      <p className="text-white/40 text-xs pb-2">Only you can see these.</p>
    </BottomSheet>
  );
}

// ── Save folders (PUL-P-I08) ────────────────────────────────────────────────
export function SaveFolderSheet({ open, folders, current, onPick, onClose }: { open: boolean; folders: string[]; current?: string; onPick: (folder: string) => void; onClose: () => void }) {
  const [name, setName] = useState('');
  const all = useMemo(() => Array.from(new Set([...folders, ...SUGGESTED_FOLDERS])), [folders]);
  const submit = () => { const n = cleanFolderName(name); if (n) { onPick(n); setName(''); } };
  return (
    <BottomSheet open={open} onClose={onClose} title="Save to a folder" testId="save-folder-sheet">
      <div className="flex flex-col gap-1 py-1">
        <button type="button" onClick={() => onPick('')} className="min-h-11 flex items-center justify-between px-3 rounded-xl hover:bg-white/5 text-white text-sm">
          <span className="flex items-center gap-2"><Bookmark className="w-4 h-4" />Saved (no folder)</span>
          {!current && <Check className="w-4 h-4 text-neon-purple" />}
        </button>
        {all.map((f) => (
          <button key={f} type="button" onClick={() => onPick(f)} className="min-h-11 flex items-center justify-between px-3 rounded-xl hover:bg-white/5 text-white text-sm">
            <span className="flex items-center gap-2"><FolderPlus className="w-4 h-4 text-white/60" />{f}</span>
            {current === f && <Check className="w-4 h-4 text-neon-purple" />}
          </button>
        ))}
      </div>
      <div className="flex gap-2 py-3">
        <input
          value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="New folder name"
          onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
          className="flex-1 min-h-11 bg-white/5 border border-white/10 rounded-xl px-3 text-white text-sm outline-none focus:border-neon-purple/50"
        />
        <button type="button" onClick={submit} disabled={!cleanFolderName(name)} className="min-h-11 px-4 rounded-xl bg-neon-purple text-white text-sm font-bold disabled:opacity-40">Save</button>
      </div>
      <p className="text-white/40 text-xs pb-2">Tapping the bookmark saves to the folder you used last. Press and hold it to pick another.</p>
    </BottomSheet>
  );
}

// ── Pulse search (PUL-P-I04) ────────────────────────────────────────────────
type Tab = 'posts' | 'people' | 'tags';
export function PulseSearchSheet({ open, onClose, onOpenPost, onOpenPerson, onOpenTag, toLegacy }: {
  open: boolean;
  onClose: () => void;
  onOpenPost: (post: any) => void;
  onOpenPerson: (person: { userId: string; username?: string | null }) => void;
  onOpenTag: (tag: string) => void;
  toLegacy: (view: any) => any;
}) {
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<Tab>('posts');
  const [res, setRes] = useState<PulseSearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recent, setRecent] = useState<string[]>(() => readList(RECENT_PULSE_SEARCH_KEY));
  const [trending, setTrending] = useState<Array<{ tag: string; count: number }>>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => inputRef.current?.focus(), 50);
    getTrendingTags().then(setTrending).catch(() => setTrending([]));
  }, [open]);

  useEffect(() => {
    const term = q.trim();
    if (!open || term.length < 2) { setRes(null); setError(null); return; }
    let alive = true;
    setLoading(true);
    const t = setTimeout(() => {
      searchPulse(term)
        .then((r) => { if (alive) { setRes(r); setError(null); } })
        .catch(() => { if (alive) setError("Search didn't work just now. Try again."); })
        .finally(() => { if (alive) setLoading(false); });
    }, 300);
    return () => { alive = false; clearTimeout(t); };
  }, [q, open]);

  const remember = (term: string) => {
    const next = pushRecent(recent, term.trim());
    setRecent(next);
    writeList(RECENT_PULSE_SEARCH_KEY, next);
  };
  const counts = { posts: res?.posts.length ?? 0, people: res?.people.length ?? 0, tags: res?.tags.length ?? 0 };

  return (
    <BottomSheet open={open} onClose={onClose} title="Search Pulse" testId="pulse-search">
      <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 min-h-11">
        <Search className="w-4 h-4 text-white/50" />
        <input
          ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} maxLength={80}
          onKeyDown={(e) => { if (e.key === 'Enter' && q.trim().length >= 2) remember(q); }}
          placeholder="Posts, people or #tags" aria-label="Search Pulse"
          className="flex-1 bg-transparent text-white text-sm outline-none"
        />
        {q && <button type="button" onClick={() => setQ('')} aria-label="Clear search" className="hit-44 text-white/50"><X className="w-4 h-4" /></button>}
      </div>

      {q.trim().length < 2 ? (
        <div className="py-3 flex flex-col gap-4">
          {recent.length > 0 && (
            <div>
              <div className="flex items-center justify-between">
                <p className="text-white/50 text-xs font-semibold">Recent</p>
                <button type="button" className="text-xs text-white/50 min-h-11 px-2" onClick={() => { setRecent([]); writeList(RECENT_PULSE_SEARCH_KEY, []); }}>Clear</button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recent.map((r) => (
                  <button key={r} type="button" onClick={() => setQ(r)} className="flex items-center gap-1.5 min-h-9 px-3 rounded-full bg-white/5 border border-white/10 text-white/80 text-xs">
                    <Clock className="w-3.5 h-3.5" />{r}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div>
            <p className="text-white/50 text-xs font-semibold mb-2">Trending tags this week</p>
            {trending.length === 0 ? <p className="text-white/40 text-xs">No tags yet this week.</p> : (
              <div className="flex flex-wrap gap-2">
                {trending.map((t) => (
                  <button key={t.tag} type="button" onClick={() => { remember(`#${t.tag}`); onOpenTag(t.tag); }} className="min-h-9 px-3 rounded-full bg-neon-purple/10 border border-neon-purple/30 text-neon-purple text-xs font-semibold">
                    #{t.tag} <span className="text-white/40 font-normal">{compactCount(t.count)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          <div role="tablist" className="flex gap-1 py-3">
            {(['posts', 'people', 'tags'] as Tab[]).map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} type="button" onClick={() => setTab(t)}
                className={`min-h-9 px-3 rounded-full text-xs font-semibold ${tab === t ? 'bg-white text-black' : 'bg-white/5 text-white/70'}`}>
                {t === 'posts' ? 'Posts' : t === 'people' ? 'People' : 'Tags'} {res ? counts[t] : ''}
              </button>
            ))}
          </div>
          {error && <p className="text-red-300 text-sm py-2">{error}</p>}
          {loading && !res && <p className="text-white/50 text-sm py-2">Searching…</p>}
          {res && counts[tab] === 0 && <p className="text-white/50 text-sm py-2">Nothing found for “{q.trim()}”.</p>}
          {res && tab === 'posts' && res.posts.map((v) => {
            const p = toLegacy(v);
            return (
              <button key={v.id} type="button" onClick={() => { remember(q); onOpenPost(p); }} className="w-full text-left flex gap-3 py-2 border-b border-white/5">
                <img src={p.avatar} alt="" className="w-9 h-9 rounded-full object-cover shrink-0" />
                <div className="min-w-0">
                  <p className="text-white text-sm font-semibold truncate">{p.user} <span className="text-white/40 font-normal">{p.time}</span></p>
                  <p className="text-white/70 text-sm line-clamp-2">{p.text || p.caption || p.title}</p>
                </div>
              </button>
            );
          })}
          {res && tab === 'people' && res.people.map((u) => (
            <button key={u.userId} type="button" onClick={() => { remember(q); onOpenPerson(u); }} className="w-full text-left flex items-center gap-3 min-h-11 py-2 border-b border-white/5">
              {u.avatarUrl ? <img src={u.avatarUrl} alt="" className="w-9 h-9 rounded-full object-cover" /> : <div className="w-9 h-9 rounded-full bg-white/10" />}
              <div className="min-w-0">
                <p className="text-white text-sm font-semibold truncate">{u.displayName || u.username || 'Member'}</p>
                {u.username && <p className="text-white/50 text-xs truncate">@{u.username}</p>}
              </div>
            </button>
          ))}
          {res && tab === 'tags' && res.tags.map((t) => (
            <button key={t.tag} type="button" onClick={() => { remember(`#${t.tag}`); onOpenTag(t.tag); }} className="w-full text-left flex items-center gap-3 min-h-11 py-2 border-b border-white/5">
              <div className="w-9 h-9 rounded-full bg-neon-purple/15 flex items-center justify-center"><Hash className="w-4 h-4 text-neon-purple" /></div>
              <div><p className="text-white text-sm font-semibold">#{t.tag}</p><p className="text-white/50 text-xs">{compactCount(t.count)} posts</p></div>
            </button>
          ))}
        </>
      )}
    </BottomSheet>
  );
}
