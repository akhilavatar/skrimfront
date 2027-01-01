import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Play, Plus, Loader2, Users, Smartphone } from 'lucide-react';
import { listCreatorGames, COUPLES_CATEGORY, playsOnOnePhone, playsOnline, type CreatorGame } from '../../lib/creatorGamesApi';
import { amAdult } from '../../lib/truthdare/partyApi';
import { CreatorGameArt } from '../creatorGames/CreatorGameArt';
import { SKRIM_COUPLES_GAMES } from '../../lib/couplesGames/skrimCouplesGames';
import { CouplesInvitesList } from './CouplesInvitesList';

/**
 * Couples round 1: the Couples tab under Games. Games made by Skrim at the
 * top, then Couples games made by creators (each one checked by a reviewer
 * before it goes live). Only for accounts that are 18 or over by their date
 * of birth, the same check as Truth or Dare's Couples pack; the server
 * checks it too.
 */
export function CouplesGamesPanel() {
  const navigate = useNavigate();
  const [adult, setAdult] = useState<boolean | null>(null);
  const [sort, setSort] = useState<'popular' | 'new'>('popular');
  const [games, setGames] = useState<CreatorGame[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void amAdult().then((a) => { if (active) setAdult(a); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!adult) return;
    let active = true;
    setGames(null);
    setFailed(false);
    listCreatorGames({ category: COUPLES_CATEGORY, sort, limit: 24 })
      .then((g) => { if (active) setGames(g); })
      .catch(() => { if (active) { setGames([]); setFailed(true); } });
    return () => { active = false; };
  }, [adult, sort]);

  if (adult === null) {
    return <div className="flex justify-center py-10"><Loader2 className="w-7 h-7 animate-spin text-pink-400" aria-label="Loading Couples games" /></div>;
  }
  if (!adult) {
    return (
      <div className="rounded-2xl bg-pink-500/10 border border-pink-500/30 p-5 text-center" data-testid="couples-not-adult">
        <p className="text-3xl" aria-hidden="true">💞</p>
        <p className="text-white font-bold mt-2">Couples games are for accounts that are 18 or over</p>
        <p className="text-xs text-pink-100/70 mt-1">They show here once your profile has a date of birth showing 18 or over.</p>
      </div>
    );
  }

  const modeLine = (g: CreatorGame) => {
    const one = playsOnOnePhone(g.twoPlayer);
    const online = playsOnline(g.twoPlayer);
    if (one && online) return 'One phone or online';
    if (online) return 'Online with your partner';
    if (one) return 'Two on one phone';
    return 'One player';
  };

  return (
    <div data-testid="couples-panel">
      <div className="rounded-2xl bg-gradient-to-br from-pink-500/15 to-rose-500/10 border border-pink-500/30 p-4 mb-6">
        <h3 className="text-lg font-black text-white">💞 Couples</h3>
        <p className="text-xs text-pink-100/80 mt-1">Games for two: play on one phone together, or invite your partner from your chats. Sweet and flirty, never explicit.</p>
      </div>

      {/* Couples round 2: invites from your partner and games you're in. */}
      <CouplesInvitesList />

      <section aria-label="Couples games from Skrim" className="mb-8">
        <h4 className="text-white font-bold mb-3">From Skrim</h4>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {SKRIM_COUPLES_GAMES.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => { g.beforeOpen?.(); navigate(g.path); }}
              className="text-left bg-[#12121C] border border-white/5 rounded-2xl overflow-hidden hover:border-pink-400/60 transition-all flex flex-col"
            >
              <div className={`w-full h-[110px] bg-gradient-to-br ${g.gradient} flex items-center justify-center text-5xl`} aria-hidden="true">{g.emoji}</div>
              <div className="p-3">
                <p className="text-white font-bold text-sm truncate">{g.title}</p>
                <p className="text-[11px] text-white/50 mt-0.5 line-clamp-2">{g.blurb}</p>
                <p className="text-[11px] text-pink-200 mt-1 flex items-center gap-1">
                  {g.online ? <Users className="w-3 h-3" aria-hidden="true" /> : <Smartphone className="w-3 h-3" aria-hidden="true" />}
                  {g.online ? 'One phone or online' : 'Two on one phone'}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      <section aria-label="Couples games by creators" className="mb-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h4 className="text-white font-bold">Made by creators</h4>
            <p className="text-[11px] text-white/50">Every one is checked by a reviewer first. These don't earn coins.</p>
          </div>
          <div className="flex gap-1" role="tablist" aria-label="Sort Couples games">
            {(['popular', 'new'] as const).map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={sort === s}
                onClick={() => setSort(s)}
                className={`min-h-11 px-3 rounded-full text-xs font-bold ${sort === s ? 'bg-pink-500/25 text-white border border-pink-400/50' : 'bg-white/5 text-white/60 border border-white/10'}`}
              >
                {s === 'popular' ? 'Popular' : 'New'}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {games === null ? (
            <div className="col-span-full flex justify-center py-6"><Loader2 className="w-6 h-6 animate-spin text-pink-400" aria-label="Loading creator Couples games" /></div>
          ) : (
            <>
              {games.map((g) => (
                <div key={g.gameId} className="bg-[#12121C] border border-white/5 rounded-2xl overflow-hidden flex flex-col">
                  <button type="button" onClick={() => navigate(`/games/c/${g.gameId}`)} aria-label={`Open ${g.title}`} className="block w-full text-left">
                    <CreatorGameArt coverUrl={g.coverUrl} category={g.category} title={g.title} className="w-full h-[110px]" />
                  </button>
                  <div className="p-3 flex-1 flex flex-col">
                    <p className="text-white font-bold text-sm truncate">{g.title}</p>
                    <p className="text-[11px] text-pink-200 mt-0.5">{modeLine(g)}</p>
                    <p className="text-[11px] text-white/50 flex items-center gap-2 mt-1">
                      <span className="flex items-center gap-0.5"><Play className="w-3 h-3" aria-hidden="true" />{g.plays.toLocaleString()}</span>
                      <span className="flex items-center gap-0.5"><Heart className="w-3 h-3" aria-hidden="true" />{g.likes.toLocaleString()}</span>
                    </p>
                    <button type="button" onClick={() => navigate(`/games/c/${g.gameId}`)} className="mt-2 min-h-11 rounded-xl bg-white/5 border border-white/10 text-white text-xs font-bold hover:bg-pink-500 hover:border-pink-500">
                      Play
                    </button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => navigate('/creator?tab=Games')}
                className="rounded-2xl border border-dashed border-white/20 flex flex-col items-center justify-center gap-2 text-white/60 hover:text-white hover:border-pink-400/60 min-h-[200px]"
              >
                <span className="w-12 h-12 rounded-full bg-pink-500/20 flex items-center justify-center"><Plus className="w-6 h-6" aria-hidden="true" /></span>
                <span className="text-sm font-bold text-center px-3">{games.length === 0 ? 'Make the first Couples game' : 'Make a Couples game'}</span>
                <span className="text-[11px] text-white/40 text-center px-4">Pick the Couples kind when you make it.</span>
              </button>
            </>
          )}
        </div>
        {failed && <p className="text-[11px] text-white/40 mt-2">Couldn't load Couples games right now.</p>}
      </section>
    </div>
  );
}
