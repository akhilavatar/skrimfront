import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Eye, Users, Radar, Heart, TrendingUp, TrendingDown, Lightbulb, Flame, ChevronRight } from 'lucide-react';
import { useCountUp, formatCompact } from '../../hooks/useCountUp';
import { getOverview, getContent, type AnalyticsRange, type CreatorOverview } from '../../lib/creatorAnalyticsApi';
import { resolveCreatorContentItems, type ResolvedCreatorContentItem } from '../../lib/creatorContentResolve';

const METRIC_META = {
  views: { label: 'Views', icon: Eye },
  followers: { label: 'Followers', icon: Users },
  reach: { label: 'Reach', icon: Radar },
  engagement: { label: 'Engagement', icon: Heart },
} as const;

/** This task's range selector offers 24h/7d/30d/90d/custom; the real backend only supports 7d/30d (creatorAnalyticsSchemas.ts's analyticsRangeQuerySchema). Clamped to the nearest real option rather than fabricating a 24h/90d aggregate the server doesn't compute. */
function toApiRange(rangeLabel: string): AnalyticsRange {
  return rangeLabel === '30d' || rangeLabel === '90d' || rangeLabel === 'custom' ? '30d' : '7d';
}

function MetricCard({ id, label, value, isPercent, trendPct, empty }: { id: keyof typeof METRIC_META; label: string; value: number; isPercent?: boolean; trendPct: number | null; empty?: boolean }) {
  const Icon = METRIC_META[id].icon;
  const count = useCountUp(value, 800, isPercent ? 2 : 0);
  const display = empty ? '—' : isPercent ? `${count.toFixed(1)}%` : formatCompact(count);

  return (
    <div className="bg-skrim-surface p-4 rounded-2xl border border-white/5 text-left">
      <div className="flex items-center gap-2 text-gray-400 mb-2">
        <Icon className="w-4 h-4" />
        <span className="text-xs uppercase font-bold tracking-wider">{label}</span>
      </div>
      <div className="text-2xl font-bold text-white">{display}</div>
      {trendPct === null ? (
        <div className="text-[10px] mt-1 text-gray-600">No trend data yet</div>
      ) : (
        <div className={`text-[10px] mt-1 flex items-center gap-1 font-bold ${trendPct >= 0 ? 'text-green-400' : 'text-red-400'}`}>
          {trendPct >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
          {Math.abs(trendPct)}%
        </div>
      )}
    </div>
  );
}

interface OverviewTabProps {
  rangeLabel: string;
  onViewAllContent: () => void;
  onSelectContent: (id: string) => void;
  hasData: boolean;
  onCreatePost: () => void;
}

export function OverviewTab({ rangeLabel, onViewAllContent, onSelectContent, hasData, onCreatePost }: OverviewTabProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<CreatorOverview | null>(null);
  const [topContent, setTopContent] = useState<ResolvedCreatorContentItem[]>([]);

  useEffect(() => {
    let active = true;
    const apiRange = toApiRange(rangeLabel);
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [ov, items] = await Promise.all([getOverview(apiRange), getContent({ sort: 'views', limit: 3 })]);
        if (!active) return;
        setOverview(ov);
        const resolved = await resolveCreatorContentItems(items);
        if (!active) return;
        setTopContent(resolved);
      } catch (err) {
        console.warn('Creator overview fetch failed:', err);
        if (active) setError("Couldn't load your overview right now.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [rangeLabel]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center text-center py-24 px-6">
        <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-neon-blue animate-spin mb-4" />
        <p className="text-sm text-gray-500 font-mono tracking-wider">LOADING OVERVIEW...</p>
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="flex flex-col items-center justify-center text-center py-20 px-6">
        <span className="text-4xl mb-3">⚠️</span>
        <p className="text-sm text-gray-500">{error || "Couldn't load your overview."}</p>
      </div>
    );
  }

  if (!hasData) {
    return (
      <div className="flex flex-col items-center justify-center text-center py-20 px-6">
        <span className="text-5xl mb-4">📊</span>
        <h3 className="text-lg font-bold text-white mb-1">Your dashboard is warming up</h3>
        <p className="text-sm text-gray-500 mb-6">Post content to start seeing your stats here</p>
        <button onClick={onCreatePost} className="px-6 py-3 bg-neon-purple text-white font-bold rounded-xl shadow-neon-purple text-sm">
          Create your first post
        </button>
      </div>
    );
  }

  const insights: string[] = [];
  if (overview.reach > 0) insights.push(`You reached ${overview.reach.toLocaleString()} unique people in the last ${overview.range === '7d' ? '7 days' : '30 days'}.`);
  if (overview.totalViews > 0 && overview.engagementRate != null) insights.push(`${overview.engagementRate.toFixed(1)}% engagement rate this period, from ${overview.totalViews.toLocaleString()} views.`);
  if (insights.length === 0) insights.push('No activity yet this period — post something to start building real stats.');

  return (
    <motion.div key={rangeLabel} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="p-4 flex flex-col gap-6">
      {/* Key metrics 2x2 */}
      <div className="grid grid-cols-2 gap-3">
        <MetricCard id="views" label={METRIC_META.views.label} value={overview.totalViews} trendPct={null} />
        <MetricCard id="followers" label={METRIC_META.followers.label} value={overview.followerCount} trendPct={overview.followerGrowthPct} />
        <MetricCard id="reach" label={METRIC_META.reach.label} value={overview.reach} trendPct={null} />
        <MetricCard id="engagement" label={METRIC_META.engagement.label} value={overview.engagementRate ?? 0} empty={overview.engagementRate == null} isPercent trendPct={null} />
      </div>

      {/* Quick insights — derived directly from the real numbers above, never a fabricated pattern ("performs better on weekends" etc. had no real backing and is gone). */}
      <div className="flex flex-col gap-2">
        {insights.map((text, i) => (
          <div key={i} className="bg-skrim-surface border-l-2 border-neon-purple rounded-xl p-3 flex gap-2 items-start">
            <Lightbulb className="w-4 h-4 text-neon-purple shrink-0 mt-0.5" />
            <p className="text-[13px] text-gray-300 leading-snug">{text}</p>
          </div>
        ))}
      </div>

      {/* Top performing content — real, from GET /creator/content, resolved against real post/spark/vibe rows for thumbnail/caption. */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold uppercase text-gray-400">Top Performing Content</h3>
          <button onClick={onViewAllContent} className="text-[11px] font-bold text-neon-blue flex items-center gap-0.5">
            View all content <ChevronRight className="w-3 h-3" />
          </button>
        </div>
        {topContent.length === 0 ? (
          <p className="text-xs text-gray-500 py-4 text-center">No content with views yet.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {topContent.map((c, i) => (
              <button
                key={c.id}
                onClick={() => onSelectContent(c.id)}
                className="bg-skrim-surface rounded-2xl border border-white/5 p-3 flex gap-3 items-center text-left active:scale-[0.98] transition-transform"
              >
                {c.thumbnail ? (
                  <img src={c.thumbnail} alt="" className="w-14 h-14 rounded-xl object-cover shrink-0" />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-white/5 shrink-0 flex items-center justify-center text-white/20 text-xs">Aa</div>
                )}
                <div className="flex-1 min-w-0">
                  {i === 0 && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-orange-400 mb-1">
                      <Flame className="w-3 h-3" /> Top performer
                    </span>
                  )}
                  <p className="text-sm font-semibold text-white truncate">{c.caption || '(no caption)'}</p>
                  <div className="flex gap-3 mt-1 text-[11px] text-gray-500">
                    <span>{formatCompact(c.views)} views</span>
                    <span>{c.sparks} reactions</span>
                    <span>{c.comments} comments</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
