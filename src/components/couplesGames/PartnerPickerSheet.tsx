import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Loader2, Search } from 'lucide-react';
import { listConversations, type ConversationSummary } from '../../lib/conversationsApi';
import { inviteToCouplesGame, couplesSessionPath } from '../../lib/couplesGames/couplesApi';

/**
 * Couples round 2: pick who to play with, from your one-to-one chats. The
 * invite goes to them (a push and a Signal); the game opens here and waits
 * until they join. Only one-to-one chats are listed: Couples games are for two.
 */
export function PartnerPickerSheet({ gameRef, title, onClose }: { gameRef: string; title: string; onClose: () => void }) {
  const navigate = useNavigate();
  const [chats, setChats] = useState<ConversationSummary[] | null>(null);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listConversations()
      .then((c) => { if (active) setChats(c.filter((x) => !x.isGroup && x.participants.length === 1)); })
      .catch(() => { if (active) { setChats([]); setError("Couldn't load your chats."); } });
    return () => { active = false; };
  }, []);

  const nameOf = (c: ConversationSummary) => {
    const p = c.participants[0];
    return p?.displayName || (p?.username ? `@${p.username}` : 'Someone');
  };
  const shown = (chats ?? []).filter((c) => {
    if (!q.trim()) return true;
    const p = c.participants[0];
    const needle = q.trim().toLowerCase();
    return (p?.displayName ?? '').toLowerCase().includes(needle) || (p?.username ?? '').toLowerCase().includes(needle);
  });

  const invite = async (c: ConversationSummary) => {
    setBusy(c.conversationId);
    setError(null);
    try {
      const session = await inviteToCouplesGame(gameRef, c.conversationId);
      onClose();
      navigate(couplesSessionPath(session), { replace: true });
    } catch (e) {
      setError((e as Error)?.message || "Couldn't send the invite.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-end md:items-center justify-center" role="dialog" aria-label="Play with your partner">
      <div className="w-full md:max-w-md max-h-[80vh] bg-skrim-surface-2 border border-white/10 rounded-t-3xl md:rounded-3xl flex flex-col">
        <div className="flex items-center justify-between px-4 h-14 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <p className="font-bold text-white text-sm">Play with your partner</p>
            <p className="text-[11px] text-gray-400 truncate">{title}</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="w-11 h-11 rounded-full flex items-center justify-center text-gray-300 hover:bg-white/10"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-3 shrink-0">
          <label className="flex items-center gap-2 min-h-11 rounded-xl bg-black/40 border border-white/10 px-3">
            <Search className="w-4 h-4 text-gray-400" aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your chats" className="flex-1 bg-transparent text-sm text-white outline-none" aria-label="Search your chats" />
          </label>
          <p className="text-[11px] text-gray-400 mt-2">They get an invite and join from their phone. Both of you need to be 18 or over.</p>
          {error && <p className="text-xs text-red-300 mt-2" role="alert">{error}</p>}
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-4">
          {chats === null ? (
            <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-pink-400" aria-label="Loading chats" /></div>
          ) : shown.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">{chats.length === 0 ? 'No one-to-one chats yet. Start a chat with your partner first.' : 'No chat matches that.'}</p>
          ) : (
            <ul className="space-y-1">
              {shown.map((c) => {
                const p = c.participants[0];
                return (
                  <li key={c.conversationId}>
                    <button type="button" disabled={busy !== null} onClick={() => void invite(c)} className="w-full min-h-14 flex items-center gap-3 px-2 rounded-xl hover:bg-white/5 text-left disabled:opacity-50">
                      {p?.avatarUrl ? <img src={p.avatarUrl} alt="" className="w-10 h-10 rounded-full object-cover" /> : <span className="w-10 h-10 rounded-full bg-pink-500/30 flex items-center justify-center text-white font-bold">{nameOf(c).replace('@', '').charAt(0).toUpperCase()}</span>}
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-bold text-white truncate">{nameOf(c)}</span>
                        {p?.username && p.displayName && <span className="block text-[11px] text-gray-400 truncate">@{p.username}</span>}
                      </span>
                      {busy === c.conversationId ? <Loader2 className="w-4 h-4 animate-spin text-pink-300" /> : <span className="text-xs font-bold text-pink-300">Invite</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
