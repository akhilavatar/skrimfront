import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, Megaphone } from 'lucide-react';
import { formatCompact } from '../../hooks/useCountUp';
import { getContent, type CreatorContentSubTab, type CreatorContentSort } from '../../lib/creatorAnalyticsApi';
import { resolveCreatorContentItems, type ResolvedCreatorContentItem } from '../../lib/creatorContentResolve';
import { SKRIM_REACTIONS, ALL_REACTION_IDS, reactionInfo } from '../../lib/mock/mockData';

/** reactionCounts is keyed by reaction id ('pulse', 'blaze', ...), not emoji — map back to the real emoji for display, same set SKRIM_REACTIONS defines everywhere else reactions render. */
const EMOJI_BY_REACTION_ID: Record<string, string> = Object.fromEntries(ALL_REACTION_IDS.map((id) => [id, reactionInfo(id)?.emoji || '⚡']));

const SORT_LABELS: Record<CreatorContentSort, string> = {
  views: 'Most views',
  recent: 'Most recent',
  reactions: 'Most reactions',
  comments: 'Most comments',
  reshares: 'Most reshares',
};

const SUB_TAB_LABELS: Record<CreatorContentSubTab, string> = { reels: 'Reels', posts: 'Posts', stories: 'Stories' };
const EMPTY_LABELS: Record<CreatorContentSubTab, string> = { reels: 'No Reels posted yet', posts: 'No Posts posted yet', stories: 'No Stories posted yet' };

interface ContentTabProps {
  initialSelectedId?: string | null;
  onBoost: (contentId: string) => void;
}

export function ContentTab({ initialSelectedId, onBoost }: ContentTabProps) {
  const [subTab, setSubTab] = useState<CreatorContentSubTab>('reels');
  const [sort, setSort] = useState<CreatorContentSort>('views');
  const [sortOpen, setSortOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(initialSelectedId || null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<ResolvedCreatorContentItem[]>([]);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const raw = await getContent({ type: subTab, sort, limit: 30 });
        if (!active) return;
        const resolved = await resolveCreatorContentItems(raw);
        if (!active) return;
        setItems(resolved);
      } catch (err) {
        console.warn('Creator content fetch failed:', err);
        if (active) setError("Couldn't load your content right now.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [subTab, sort]);

  return (
    <div className="p-4 flex flex-col gap-4">
      {/* Sub-tabs */}
      <div className="flex gap-2">
        {(Object.keys(SUB_TAB_LABELS) as CreatorContentSubTab[]).map((t) => (
          <button
            key={t}
            onClick={() => setSubTab(t)}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${
              subTab === t ? 'bg-neon-purple text-white' : 'bg-skrim-surface text-gray-400'
            }`}
          >
            {SUB_TAB_LABELS[t]}
          </button>
        ))}
      </div>

      {/* Sort dropdown */}
      <div className="relative self-end">
        <button
          onClick={() => setSortOpen(!sortOpen)}
          className="flex items-center gap-1.5 text-xs font-semibold text-gray-400 bg-skrim-surface px-3 py-1.5 rounded-lg border border-white/5"
        >
          {SORT_LABELS[sort]} <ChevronDown className="w-3.5 h-3.5" />
        </button>
        {sortOpen && (
          <div className="absolute right-0 top-full mt-1 bg-skrim-surface-2 border border-white/10 rounded-xl shadow-xl z-20 overflow-hidden w-48">
            {(Object.keys(SORT_LABELS) as CreatorContentSort[]).map((opt) => (
              <button
                key={opt}
                onClick={() => { setSort(opt); setSortOpen(false); }}
                className={`block w-full text-left px-4 py-2.5 text-xs font-medium ${sort === opt ? 'text-neon-purple bg-white/5' : 'text-gray-300'}`}
              >
                {SORT_LABELS[opt]}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-neon-purple animate-spin mb-4" />
          <p className="text-xs text-gray-500 font-mono tracking-wider">RETRIEVING POST INSIGHTS...</p>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center text-center py-16">
          <p className="text-sm text-gray-500">{error}</p>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-center py-16">
          <p className="text-sm text-gray-500 mb-4">{EMPTY_LABELS[subTab]}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((c) => (
            <ContentCard
              key={c.id}
              item={c}
              expanded={expandedId === c.id}
              onToggle={() => setExpandedId(expandedId === c.id ? null : c.id)}
              onBoost={() => onBoost(c.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ContentCard({ item, expanded, onToggle, onBoost }: { item: ResolvedCreatorContentItem; expanded: boolean; onToggle: () => void; onBoost: () => void }) {
  const reactionEntries = item.reactionCounts
    ? Object.entries(item.reactionCounts).filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1])
    : [];

  return (
    <div className="bg-skrim-surface rounded-2xl border border-white/5 overflow-hidden">
      <div className="p-3 flex gap-3">
        {item.thumbnail ? (
          <img src={item.thumbnail} alt="" className="w-16 h-16 rounded-xl object-cover shrink-0" />
        ) : (
          <div className="w-16 h-16 rounded-xl bg-white/5 shrink-0 flex items-center justify-center text-white/20 text-xs">Aa</div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-white truncate">{item.caption || '(no caption)'}</p>
          <p className="text-[11px] text-gray-500 mb-1.5">{new Date(item.createdAt).toLocaleDateString()}</p>
          <div className="grid grid-cols-4 gap-1 text-center">
            <Stat label="Views" value={formatCompact(item.views)} />
            <Stat label="Sparks" value={formatCompact(item.sparks)} />
            <Stat label="Comments" value={formatCompact(item.comments)} />
            <Stat label="Reshares" value={formatCompact(item.reshares)} />
          </div>
        </div>
      </div>
      <button
        onClick={onToggle}
        className="w-full py-2 text-[11px] font-bold text-neon-blue border-t border-white/5 flex items-center justify-center gap-1"
      >
        View Detailed <ChevronDown className={`w-3 h-3 transition-transform ${expanded ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden border-t border-white/5">
            <div className="p-4 flex flex-col gap-4">
              {reactionEntries.length > 0 && (
                <div>
                  <h4 className="text-[11px] font-bold text-gray-400 uppercase mb-2">Reactions Breakdown</h4>
                  <div className="flex gap-4 flex-wrap">
                    {reactionEntries.map(([reactionId, count], i) => (
                      <span key={reactionId} className={`flex items-center gap-1.5 ${i === 0 ? 'text-base font-bold text-white' : 'text-sm text-gray-400'}`}>
                        {EMOJI_BY_REACTION_ID[reactionId] || reactionId} {count}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <button
                onClick={onBoost}
                className="w-full py-3 bg-neon-purple text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2 mt-1"
              >
                <Megaphone className="w-4 h-4" /> Boost this content
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-[12px] font-bold text-white">{value}</span>
      <span className="text-[9px] text-gray-500 uppercase">{label}</span>
    </div>
  );
}
