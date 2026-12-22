import React, { useEffect, useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import { getCreatorGameLeaderboard, type CreatorGameLeaderboard } from '../../lib/creatorGamesApi';
import { DEFAULT_AVATAR } from '../../lib/defaultAvatar';

/** Creator round 7: one creator game's own leaderboard (scores as the game reported them). */
export function GameLeaderboardSheet({ gameId, title, onClose }: { gameId: string; title: string; onClose: () => void }) {
  const [board, setBoard] = useState<CreatorGameLeaderboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    getCreatorGameLeaderboard(gameId).then(setBoard).catch((e) => setError(e?.message || "Couldn't load the leaderboard."));
  }, [gameId]);

  return (
    <div className="fixed inset-0 z-[300] flex items-end justify-center">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/70" />
      <div role="dialog" aria-label={`${title} leaderboard`} className="relative w-full max-w-md max-h-[80vh] overflow-y-auto bg-skrim-surface-3 rounded-t-3xl border-t border-white/10 p-5 pb-8">
        <div className="flex items-center justify-between mb-1">
          <h2 className="font-bold text-white">🏆 {title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-white/60"><X className="w-4 h-4" /></button>
        </div>
        <p className="text-[11px] text-gray-400 mb-4">Best scores as the game reported them. They don't earn coins.</p>
        {error ? <p className="text-sm text-gray-300">{error}</p> : !board ? (
          <div className="flex justify-center py-6"><Loader2 className="w-6 h-6 animate-spin text-neon-purple" aria-label="Loading" /></div>
        ) : board.entries.length === 0 ? (
          <p className="text-sm text-gray-300">No scores yet. Play to be the first.</p>
        ) : (
          <ol className="space-y-2">
            {board.entries.map((e, i) => (
              <li key={i} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${e.isMe ? 'bg-neon-purple/15 border border-neon-purple/40' : 'bg-white/5'}`}>
                <span className="w-6 text-center font-bold text-gray-300">{e.rank}</span>
                <img src={e.avatarUrl || DEFAULT_AVATAR} alt="" className="w-8 h-8 rounded-full object-cover" />
                <span className="flex-1 truncate text-sm text-white">{e.isMe ? 'You' : e.displayName || (e.username ? `@${e.username}` : 'A player')}</span>
                <span className="font-bold text-neon-blue text-sm">{e.score.toLocaleString()}</span>
              </li>
            ))}
          </ol>
        )}
        {board?.me && !board.entries.some((e) => e.isMe) && (
          <p className="mt-3 text-xs text-gray-300">You: #{board.me.rank} with {board.me.score.toLocaleString()}</p>
        )}
      </div>
    </div>
  );
}
