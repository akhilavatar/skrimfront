import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Play, Plus, Loader2 } from 'lucide-react';
import { listCreatorGames, CREATOR_GAME_CATEGORIES, type CreatorGame } from '../../lib/creatorGamesApi';
import { CreatorGameArt } from './CreatorGameArt';

/**
 * Creator round 7: "Made by creators" in Discover's games. Every account is
 * a creator, so anyone can make a game; only approved games show here.
 * Creator games don't earn coins (their scores come from the game itself).
 * Round 10: cards look like the built-in games below (cover picture or a
 * coloured card, name, creator, plays and likes, Play Now): 4 to a row on a
 * computer, a row you swipe on a phone.
 * Jan 2027: with a category (a Discover filter like Indian or Puzzle) it
 * shows only creator games of that kind.
 */
export function CreatorGamesShelf({ category }: { category?: string } = {}) {
  const kind = category ? CREATOR_GAME_CATEGORIES.find((c) => c.id === category) : undefined;
  const navigate = useNavigate();
  const [sort, setSort] = useState<'popular' | 'new'>('popular');
  const [games, setGames] = useState<CreatorGame[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setGames(null);
    setFailed(false);
    listCreatorGames({ sort, limit: 12, ...(category ? { category } : {}) })
      .then((g) => { if (active) setGames(g); })
      .catch(() => { if (active) { setGames([]); setFailed(true); } });
    return () => { active = false; };
  }, [sort, category]);

  return (
    <section aria-label={kind ? `${kind.label} games made by creators` : "Made by creators"} className="mb-8">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-lg font-black text-white">{kind ? `${kind.label} · made by creators` : "Made by creators"}</h3>
          <p className="text-[11px] text-white/50">Games anyone on SkrimChat can make. These don't earn coins.</p>
        </div>
        <div className="flex gap-1" role="tablist" aria-label="Sort creator games">
          {(['popular', 'new'] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={sort === s}
              onClick={() => setSort(s)}
              className={`min-h-11 px-3 rounded-full text-xs font-bold ${sort === s ? 'bg-neon-purple/25 text-white border border-neon-purple/50' : 'bg-white/5 text-white/60 border border-white/10'}`}
            >
              {s === 'popular' ? 'Popular' : 'New'}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 pb-1 md:mx-0 md:px-0 md:grid md:grid-cols-3 lg:grid-cols-4 md:overflow-visible">
        {games === null ? (
          <div className="w-full flex justify-center py-6 md:col-span-full"><Loader2 className="w-6 h-6 animate-spin text-neon-purple" aria-label="Loading creator games" /></div>
        ) : (
          <>
            {games.map((g) => {
              const by = g.creator?.username ? `@${g.creator.username}` : g.creator?.displayName || 'a creator';
              return (
                <div
                  key={g.gameId}
                  className="shrink-0 w-[70%] sm:w-[45%] md:w-auto snap-start bg-[#12121C] border border-white/5 rounded-2xl overflow-hidden group hover:border-neon-blue/50 hover:shadow-[0_0_20px_rgba(0,240,255,0.15)] transition-all flex flex-col"
                >
                  <button type="button" onClick={() => navigate(`/games/c/${g.gameId}`)} aria-label={`Open ${g.title}`} className="block w-full text-left">
                    <CreatorGameArt coverUrl={g.coverUrl} category={g.category} title={g.title} className="w-full h-[120px] md:h-[140px]" />
                  </button>
                  <div className="p-3.5 flex-1 flex flex-col">
                    <h4 className="text-white font-bold text-sm tracking-tight mb-1.5 truncate">{g.title}</h4>
                    <div className="flex flex-wrap items-center gap-1.5 mb-3">
                      <span className="text-xs font-extrabold text-purple-300 bg-purple-500/10 border border-purple-500/20 px-1.5 py-0.5 rounded-md max-w-full truncate">by {by}</span>
                      <span className="text-[11px] text-white/50 flex items-center gap-2">
                        <span className="flex items-center gap-0.5"><Play className="w-3 h-3" aria-hidden="true" />{g.plays.toLocaleString()}</span>
                        <span className="flex items-center gap-0.5"><Heart className="w-3 h-3" aria-hidden="true" />{g.likes.toLocaleString()}</span>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/games/c/${g.gameId}`)}
                      className="mt-auto w-full bg-white/5 group-hover:bg-neon-blue text-white group-hover:text-black border border-white/10 group-hover:border-neon-blue min-h-11 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" /> Play Now
                    </button>
                  </div>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => navigate('/creator?tab=Games')}
              className="shrink-0 w-[70%] sm:w-[45%] md:w-auto snap-start rounded-2xl border border-dashed border-white/20 bg-white/[0.02] flex flex-col items-center justify-center gap-2 text-white/60 hover:text-white hover:border-neon-purple/60 min-h-[230px] md:min-h-[250px]"
            >
              <span className="w-14 h-14 rounded-full bg-neon-purple/20 flex items-center justify-center"><Plus className="w-7 h-7" aria-hidden="true" /></span>
              <span className="text-sm font-bold text-center px-3">{games.length === 0 ? (kind ? `Make the first ${kind.label} game` : 'Make the first game') : 'Make your own game'}</span>
              <span className="text-[11px] text-white/40 text-center px-4">Upload a web game as a zip. Add cover.png for its picture.</span>
            </button>
          </>
        )}
      </div>
      {failed && <p className="text-[11px] text-white/40 mt-2">Couldn't load creator games right now.</p>}
    </section>
  );
}
