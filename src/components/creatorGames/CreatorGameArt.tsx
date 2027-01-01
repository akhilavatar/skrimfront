import React, { useState } from 'react';
import { categoryEmoji } from '../../lib/creatorGamesApi';
import { resolvePlayUrl } from '../../lib/creatorGames/player';
import { getSignalingHttpUrl } from '../../lib/getSignalingUrl';

/** Creator round 10: a colour for each kind of game, used when a game has no cover. */
export const CATEGORY_GRADIENTS: Record<string, string> = {
  // The kinds creators pick now (Jan 2027).
  indian: 'from-orange-500 to-green-700',
  classic: 'from-fuchsia-500 to-violet-700',
  social: 'from-cyan-400 to-blue-700',
  // Older kinds, kept so a game from before the move still gets its colour.
  casual: 'from-pink-500 to-purple-700',
  puzzle: 'from-sky-500 to-indigo-700',
  action: 'from-red-500 to-orange-600',
  arcade: 'from-fuchsia-500 to-violet-700',
  racing: 'from-amber-400 to-red-600',
  sports: 'from-green-500 to-emerald-700',
  strategy: 'from-slate-500 to-indigo-800',
  word: 'from-yellow-400 to-orange-600',
  quiz: 'from-cyan-400 to-blue-700',
  adventure: 'from-teal-500 to-green-700',
  kids: 'from-lime-400 to-teal-600',
  other: 'from-purple-600 to-indigo-800',
  couples: 'from-rose-500 to-pink-700',
};

export const gradientFor = (category: string) => CATEGORY_GRADIENTS[category] ?? CATEGORY_GRADIENTS.other;

/**
 * Creator round 10: a creator game's picture. Shows the cover from the
 * game's zip (cover.png / cover.jpg) when it has one, and otherwise a
 * coloured card for its kind with a big emoji and the game's name.
 */
export function CreatorGameArt({ coverUrl, category, title, className = '' }: { coverUrl: string | null | undefined; category: string; title: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  const src = coverUrl ? resolvePlayUrl(coverUrl, getSignalingHttpUrl() || null) : null;
  return (
    <div className={`relative overflow-hidden bg-gradient-to-br ${gradientFor(category)} flex items-center justify-center ${className}`}>
      {src && !broken ? (
        <img src={src} alt="" className="absolute inset-0 w-full h-full object-cover" loading="lazy" onError={() => setBroken(true)} />
      ) : (
        <>
          <div className="absolute inset-0 flex items-center justify-center opacity-40 blur-xl pointer-events-none select-none text-[90px]" aria-hidden="true">
            {categoryEmoji(category)}
          </div>
          <div className="relative z-10 flex flex-col items-center gap-1 px-3 text-center">
            <span className="text-[52px] md:text-[60px] leading-none drop-shadow-2xl select-none" aria-hidden="true">{categoryEmoji(category)}</span>
            <span className="text-white font-black text-sm drop-shadow line-clamp-2">{title}</span>
          </div>
        </>
      )}
    </div>
  );
}
