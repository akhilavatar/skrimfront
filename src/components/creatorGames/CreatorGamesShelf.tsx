import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Play, Plus, Loader2 } from 'lucide-react';
import { listCreatorGames, categoryEmoji, type CreatorGame } from '../../lib/creatorGamesApi';

/**
 * Creator round 7: "Made by creators" in Discover's games. Every account is
 * a creator, so anyone can make a game; only approved games show here.
 * Creator games don't earn coins (their scores come from the game itself).
 */
export function CreatorGamesShelf() {
  const navigate = useNavigate();
  const [sort, setSort] = useState<'popular' | 'new'>('popular');
  const [games, setGames] = useState<CreatorGame[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setGames(null);
    setFailed(false);
    listCreatorGames({ sort, limit: 20 })
      .then((g) => { if (active) setGames(g); })
      .catch(() => { if (active) { setGames([]); setFailed(true); } });
    return () => { active = false; };
  }, [sort]);

  return (
    <section aria-label="Made by creators" className="mb-8">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-lg font-black text-white">Made by creators</h3>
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

      <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
        {games === null ? (
          <div className="w-full flex justify-center py-6"><Loader2 className="w-6 h-6 animate-spin text-neon-purple" aria-label="Loading creator games" /></div>
        ) : (
          <>
            {games.map((g) => (
              <button
                key={g.gameId}
                type="button"
                onClick={() => navigate(`/games/c/${g.gameId}`)}
                className="shrink-0 w-36 text-left rounded-2xl bg-white/5 border border-white/10 overflow-hidden hover:border-neon-purple/60 transition active:scale-95"
              >
                <div className="h-24 bg-gradient-to-br from-neon-purple/30 to-neon-blue/20 flex items-center justify-center text-4xl relative">
                  {g.coverUrl ? <img src={g.coverUrl} alt="" className="absolute inset-0 w-full h-full object-cover" loading="lazy" /> : <span aria-hidden="true">{categoryEmoji(g.category)}</span>}
                </div>
                <div className="p-2.5">
                  <p className="text-sm font-bold text-white truncate">{g.title}</p>
                  <p className="text-[11px] text-white/50 truncate">{g.creator?.displayName || (g.creator?.username ? `@${g.creator.username}` : 'A creator')}</p>
                  <p className="text-[10px] text-white/40 mt-1 flex items-center gap-2">
                    <span className="flex items-center gap-0.5"><Play className="w-3 h-3" aria-hidden="true" />{g.plays.toLocaleString()}</span>
                    <span className="flex items-center gap-0.5"><Heart className="w-3 h-3" aria-hidden="true" />{g.likes.toLocaleString()}</span>
                  </p>
                </div>
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigate('/creator?tab=Games')}
              className="shrink-0 w-36 rounded-2xl border border-dashed border-white/20 flex flex-col items-center justify-center gap-2 text-white/60 hover:text-white hover:border-neon-purple/60 min-h-[160px]"
            >
              <Plus className="w-6 h-6" aria-hidden="true" />
              <span className="text-xs font-bold text-center px-2">{games.length === 0 ? 'Make the first game' : 'Make your own game'}</span>
            </button>
          </>
        )}
      </div>
      {failed && <p className="text-[11px] text-white/40 mt-2">Couldn't load creator games right now.</p>}
    </section>
  );
}
