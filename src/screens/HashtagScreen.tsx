import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Play, EyeOff, Eye } from 'lucide-react';
import { listPosts, listVibes, pulsePostViewToLegacyShape, vibeViewToLegacyShape } from '../lib/pulseContentApi';
import { resolveMyUserId } from '../lib/mock/skrimAlgorithm';
import { addHiddenWord, removeHiddenWord } from '../lib/privacyApi';
import { useHiddenWords, isHiddenWordListed, addHiddenWordLocal, removeHiddenWordLocal } from '../lib/hiddenWordsLocal';
import { actionToast } from '../lib/actionToast';
import { flashToast } from '../lib/flashToast';

/**
 * #hashtag page — REAL posts and Vibes that use the tag (server search:
 * whole tag, any case). Rewritten Nov 2026: the old page only looked at
 * Vibes, and when nothing matched it made up results (random Vibes
 * relabelled with the tag, invented view counts, "Join N creators").
 */

const TAG_RE = /(#[\p{L}\p{M}\p{N}_]+)/gu;

function CaptionWithHashtags({ caption, className }: { caption: string; className?: string }) {
  const navigate = useNavigate();
  if (!caption) return null;
  return (
    <p className={className}>
      {caption.split(TAG_RE).map((part, i) =>
        part.startsWith('#') ? (
          <span
            key={i}
            className="font-bold text-neon-blue hover:underline cursor-pointer"
            onClick={(e) => { e.stopPropagation(); navigate(`/hashtag/${encodeURIComponent(part.slice(1))}`); }}
          >
            {part}
          </span>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </p>
  );
}

const total = (r: Record<string, number> | undefined) => Object.values(r || {}).reduce((a, b) => a + (b || 0), 0);

export default function HashtagScreen() {
  const { tag } = useParams();
  const navigate = useNavigate();
  const clean = decodeURIComponent(tag || '').replace(/^#/, '');
  const hashtag = `#${clean}`;
  const valid = /^[\p{L}\p{M}\p{N}_]{1,64}$/u.test(clean);

  const [tab, setTab] = useState<'posts' | 'vibes'>('posts');
  const [posts, setPosts] = useState<any[]>([]);
  const [vibes, setVibes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Improvement round 3 (PUL-P-I02): mute a hashtag from its own page.
  const hiddenWords = useHiddenWords();
  const muted = valid && isHiddenWordListed(hashtag, hiddenWords);
  const [muteBusy, setMuteBusy] = useState(false);

  const unmute = async () => {
    setMuteBusy(true);
    try {
      await removeHiddenWord(hashtag.toLowerCase());
      removeHiddenWordLocal(hashtag);
      flashToast(`${hashtag} shows in your feeds again`);
    } catch {
      flashToast(`Couldn't unmute ${hashtag}. Try again.`);
    } finally {
      setMuteBusy(false);
    }
  };

  const mute = async () => {
    setMuteBusy(true);
    try {
      await addHiddenWord(hashtag.toLowerCase());
      addHiddenWordLocal(hashtag);
      actionToast({ message: `Posts with ${hashtag} are hidden from your feeds`, actionLabel: 'Undo', onAction: () => { void unmute(); } });
    } catch {
      flashToast(`Couldn't mute ${hashtag}. Try again.`);
    } finally {
      setMuteBusy(false);
    }
  };

  useEffect(() => {
    if (!valid) { setLoading(false); return; }
    let alive = true;
    setLoading(true);
    setError(null);
    const me = resolveMyUserId();
    Promise.allSettled([listPosts({ hashtag: clean, limit: 50 }), listVibes({ hashtag: clean, limit: 50 })]).then(([p, v]) => {
      if (!alive) return;
      if (p.status === 'rejected' && v.status === 'rejected') setError("Couldn't load this hashtag. Check your connection and try again.");
      setPosts(p.status === 'fulfilled' ? p.value.filter(x => !x.sealed).map(x => ({ view: x, shaped: pulsePostViewToLegacyShape(x, me) })) : []);
      setVibes(v.status === 'fulfilled' ? v.value.map(x => vibeViewToLegacyShape(x, me)) : []);
      if (p.status === 'fulfilled' && p.value.length === 0 && v.status === 'fulfilled' && v.value.length > 0) setTab('vibes');
      setLoading(false);
    });
    return () => { alive = false; };
  }, [clean, valid]);

  return (
    <div className="w-full h-full bg-[#0A0A12] flex flex-col overflow-y-auto pb-24">
      <div className="sticky top-0 z-50 bg-[#0A0A12]/80 backdrop-blur-xl border-b border-white/5 p-4 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="min-w-11 min-h-11 inline-flex items-center justify-center p-2 bg-white/5 hover:bg-white/10 rounded-full transition-colors shrink-0" aria-label="Back">
          <ChevronLeft className="w-6 h-6 text-white" />
        </button>
        <h1 className="text-lg font-bold text-white truncate flex-1">{hashtag}</h1>
        {valid && (
          <button
            onClick={() => (muted ? unmute() : mute())}
            disabled={muteBusy}
            aria-pressed={muted}
            className="min-h-11 px-3 inline-flex items-center gap-1.5 rounded-full bg-white/5 hover:bg-white/10 text-white/80 text-[13px] font-semibold shrink-0 disabled:opacity-50"
          >
            {muted ? <Eye size={16} /> : <EyeOff size={16} />}
            {muted ? 'Unmute' : `Mute ${hashtag.length > 14 ? '' : hashtag}`.trim()}
          </button>
        )}
      </div>

      {loading ? (
        <div className="p-4 flex flex-col items-center justify-center flex-1">
          <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-white animate-spin" />
        </div>
      ) : !valid ? (
        <div className="p-8 text-center text-white/60 text-sm">That isn't a valid hashtag.</div>
      ) : error ? (
        <div className="p-8 flex flex-col items-center justify-center text-center flex-1">
          <p className="text-red-400 font-bold mb-2">Couldn't load {hashtag}</p>
          <p className="text-white/60 text-xs mb-4">{error}</p>
          <button onClick={() => window.location.reload()} className="min-h-11 px-4 py-2 bg-purple-600 rounded-xl text-xs font-bold text-white">Retry</button>
        </div>
      ) : (
        <div className="flex flex-col">
          <div className="px-4 py-6 text-center flex flex-col items-center">
            <h2 className="text-3xl font-black text-white mb-2">{hashtag}</h2>
            <p className="text-white/60 text-sm font-medium">
              <span className="text-white">{posts.length}{posts.length === 50 ? '+' : ''}</span> post{posts.length === 1 ? '' : 's'} • <span className="text-white">{vibes.length}{vibes.length === 50 ? '+' : ''}</span> vibe{vibes.length === 1 ? '' : 's'}
            </p>
          </div>

          <div className="sticky top-[68px] z-40 bg-[#0A0A12]/90 backdrop-blur-xl border-y border-white/5 flex mb-4">
            {(['posts', 'vibes'] as const).map(t => (
              <button key={t} onClick={() => setTab(t)}
                className={`flex-1 py-3 text-sm font-bold flex items-center justify-center gap-1.5 transition-colors relative ${tab === t ? 'text-white' : 'text-white/50'}`}>
                {t === 'posts' ? '⚡ Posts' : '🎬 Vibes'}
                {tab === t && <div className="absolute bottom-0 left-0 w-full h-[2px] bg-neon-purple shadow-[0_0_10px_rgba(176,38,255,0.5)]" />}
              </button>
            ))}
          </div>

          {tab === 'posts' && (posts.length === 0 ? (
            <div className="mx-4 p-8 text-center bg-white/5 border border-white/10 rounded-2xl">
              <p className="text-white font-bold mb-1">No posts with {hashtag} yet</p>
              <p className="text-white/50 text-sm">Be the first — add {hashtag} to your next Pulse.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-3 px-4">
              {posts.map(({ view, shaped }) => (
                <button key={view.id} onClick={() => navigate(`/?id=${encodeURIComponent(view.id)}`)}
                  className="text-left bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl p-4 transition-colors">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-white font-bold text-sm">{shaped.user}</span>
                    <span className="text-white/40 text-xs">{shaped.handle} · {shaped.time}</span>
                  </div>
                  {shaped.image && <img src={shaped.image} alt="" className="w-full max-h-64 object-cover rounded-xl mb-2" />}
                  <CaptionWithHashtags caption={view.caption} className="text-white/90 text-sm leading-relaxed whitespace-pre-wrap line-clamp-6" />
                  <div className="flex gap-4 mt-2 text-white/40 text-xs">
                    <span>⚡ {total(view.reactionCounts)}</span>
                    <span>💬 {view.commentCount || 0}</span>
                  </div>
                </button>
              ))}
            </div>
          ))}

          {tab === 'vibes' && (vibes.length === 0 ? (
            <div className="mx-4 p-8 text-center bg-white/5 border border-white/10 rounded-2xl">
              <p className="text-white font-bold mb-1">No Vibes with {hashtag} yet</p>
              <p className="text-white/50 text-sm">Add {hashtag} to a Vibe's caption to show it here.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-px bg-white/5">
              {vibes.map(vibe => (
                <div key={vibe.id} onClick={() => navigate(`/vibes?id=${encodeURIComponent(vibe.id)}`)}
                  className="aspect-[3/4] bg-skrim-surface-4 relative overflow-hidden group cursor-pointer">
                  {vibe.thumbnail ? (
                    <img src={vibe.thumbnail} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-3 text-white text-sm font-bold text-center" style={{ background: vibe.bgColor || '#1a1030' }}>
                      {vibe.caption?.slice(0, 80)}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
                  {vibe.videoSrc && <Play className="absolute top-2 right-2 w-4 h-4 text-white/80" />}
                  <div className="absolute bottom-2 left-2 right-2">
                    <span className="text-white/80 text-[10px] font-bold">{vibe.handle}</span>
                    <CaptionWithHashtags caption={vibe.caption} className="text-white/90 text-[10px] font-medium leading-snug line-clamp-1 drop-shadow-md" />
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
