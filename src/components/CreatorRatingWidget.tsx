import React, { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { getCreatorRating, rateCreator, removeCreatorRating, UserStatsApiError, CreatorRatingSummary } from '../lib/userStatsApi';

/**
 * Real 1-5 star creator rating widget (POST/GET/DELETE
 * /creator-ratings/:userId, userStatsApi.ts). No prior star-rating input
 * existed anywhere in this app to reuse — every other `Star` icon usage in
 * the codebase (SkrimGamesSection.tsx's game rating, OtherUserProfileScreen's
 * own "Close Friends" toggle, etc.) is decorative/read-only, not a
 * clickable input — so this is a new, small, self-contained component.
 */
interface CreatorRatingWidgetProps {
  /** The real signaling userId being rated — never a mock/synthetic id. */
  userId: string;
}

export function CreatorRatingWidget({ userId }: CreatorRatingWidgetProps) {
  const [summary, setSummary] = useState<CreatorRatingSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hoverStar, setHoverStar] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getCreatorRating(userId)
      .then((s) => {
        if (active) setSummary(s);
      })
      .catch((err) => {
        if (active) setError(err instanceof UserStatsApiError ? err.message : "Couldn't load this creator's rating.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  const handleRate = async (rating: number) => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await rateCreator(userId, rating);
      setSummary(result);
    } catch (err) {
      setError(err instanceof UserStatsApiError ? err.message : "Couldn't submit your rating.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await removeCreatorRating(userId);
      setSummary(result);
    } catch (err) {
      setError(err instanceof UserStatsApiError ? err.message : "Couldn't remove your rating.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-skrim-surface border border-white/5 rounded-xl p-4 mb-4 flex items-center justify-center h-[86px]">
        <div className="w-5 h-5 rounded-full border-2 border-white/20 border-t-neon-purple animate-spin" />
      </div>
    );
  }

  const displayStars = hoverStar ?? summary?.myRating ?? 0;
  const hasRatings = !!summary && summary.totalRatings > 0;

  return (
    <div className="bg-skrim-surface border border-white/5 rounded-xl p-4 mb-4">
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-[11px] text-gray-400 font-bold uppercase tracking-wider">Rate this Creator</span>
        {hasRatings ? (
          <span className="text-xs font-bold text-white flex items-center gap-1">
            <Star className="w-3.5 h-3.5 text-neon-purple fill-neon-purple" />
            {summary!.averageRating!.toFixed(1)}
            <span className="text-gray-500 font-normal">({summary!.totalRatings})</span>
          </span>
        ) : (
          <span className="text-xs text-gray-500 font-medium">Not yet rated</span>
        )}
      </div>

      <div className="flex items-center gap-1" onMouseLeave={() => setHoverStar(null)}>
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            disabled={submitting}
            onClick={() => handleRate(star)}
            onMouseEnter={() => setHoverStar(star)}
            className="p-0.5 disabled:opacity-50 active:scale-90 transition-transform"
            aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
          >
            <Star className={`w-6 h-6 transition-colors ${star <= displayStars ? 'text-neon-purple fill-neon-purple drop-shadow-[0_0_6px_rgba(176,38,255,0.6)]' : 'text-gray-600'}`} />
          </button>
        ))}
        {summary?.myRating != null && (
          <button
            type="button"
            onClick={handleRemove}
            disabled={submitting}
            className="ml-2 text-[10px] text-gray-500 hover:text-red-400 font-medium underline disabled:opacity-50"
          >
            Remove
          </button>
        )}
      </div>

      {summary?.myRating != null && (
        <p className="text-[10px] text-neon-purple mt-1.5 font-medium">You rated this creator {summary.myRating}/5</p>
      )}
      {error && <p className="text-[10px] text-red-400 mt-1.5">{error}</p>}
    </div>
  );
}
