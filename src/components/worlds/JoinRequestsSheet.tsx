/**
 * Improvements round 3 (WLD-I01): the owner's join-request inbox as a sheet,
 * opened from "Requests (n)" in a World's header or from the "asked to join"
 * notification. Approve, Deny, and Approve all.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { getPendingRequests, approveJoinRequest, denyJoinRequest } from '../../hooks/useWorldMembership';
import { warmAuthorDirectory, getCachedAuthor } from '../../lib/pulseContentApi';
import { friendlyError } from '../../lib/friendlyError';
import { flashToast } from '../../lib/flashToast';

export function JoinRequestsSheet({ worldId, worldName, onClose, onCountChange }: {
  worldId: string;
  worldName: string;
  onClose: () => void;
  onCountChange?: (n: number) => void;
}) {
  const [requests, setRequests] = useState<{ id: string }[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const reqs = await getPendingRequests(worldId);
      await warmAuthorDirectory(reqs.map((r: any) => r.id)).catch(() => undefined);
      setRequests(reqs);
      setError(null);
      onCountChange?.(reqs.length);
    } catch (e) {
      setError(friendlyError(e, "Couldn't load join requests."));
    }
  }, [worldId, onCountChange]);

  useEffect(() => { load(); }, [load]);

  const act = async (id: string, approve: boolean) => {
    setBusy(id);
    try {
      if (approve) await approveJoinRequest(worldId, id); else await denyJoinRequest(worldId, id);
      setRequests((prev) => {
        const next = (prev || []).filter((r) => r.id !== id);
        onCountChange?.(next.length);
        return next;
      });
    } catch (e) {
      flashToast(friendlyError(e, approve ? "Couldn't approve. Try again." : "Couldn't deny. Try again."));
    } finally {
      setBusy(null);
    }
  };

  const approveAll = async () => {
    const list = requests || [];
    setBusy('all');
    let failed = 0;
    for (const r of list) {
      try { await approveJoinRequest(worldId, r.id); } catch { failed++; }
    }
    setBusy(null);
    await load();
    flashToast(failed ? `Approved ${list.length - failed}. ${failed} didn't go through.` : `Approved ${list.length}`);
  };

  return createPortal(
    <div className="fixed inset-0 z-[9998] flex items-end justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={`Join requests for ${worldName}`}
        className="w-full max-w-md max-h-[80vh] overflow-y-auto bg-skrim-surface-2 border border-white/10 rounded-t-3xl p-5 pb-[calc(env(safe-area-inset-bottom)+20px)]"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-white font-bold text-lg">Join requests{requests && requests.length > 0 ? ` (${requests.length})` : ''}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-white/10">
            <X className="w-5 h-5 text-white" />
          </button>
        </div>
        {error ? (
          <div className="text-center py-4">
            <p className="text-sm text-red-400 mb-3">{error}</p>
            <button type="button" onClick={load} className="min-h-11 px-4 rounded-full bg-white/10 text-white text-sm font-bold">Try again</button>
          </div>
        ) : requests === null ? (
          <div className="flex flex-col gap-2">{[0, 1].map((i) => <div key={i} className="h-14 rounded-xl bg-white/5 animate-pulse" />)}</div>
        ) : requests.length === 0 ? (
          <p className="text-sm text-skrim-muted text-center py-6">No one is waiting to join right now.</p>
        ) : (
          <>
            {requests.length > 1 && (
              <button type="button" disabled={busy !== null} onClick={approveAll}
                className="w-full min-h-11 mb-3 rounded-full bg-neon-purple text-black text-sm font-bold disabled:opacity-50">
                {busy === 'all' ? 'Approving…' : `Approve all ${requests.length}`}
              </button>
            )}
            <ul className="flex flex-col gap-2">
              {requests.map((req) => {
                const who = getCachedAuthor(req.id);
                const name = who?.displayName || (who?.username ? `@${who.username}` : 'SkrimChat user');
                return (
                  <li key={req.id} className="flex items-center justify-between gap-3 bg-white/5 border border-white/5 p-3 rounded-xl">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-sm font-bold text-white shrink-0 overflow-hidden">
                        {who?.avatarUrl ? <img src={who.avatarUrl} alt="" className="w-10 h-10 object-cover" /> : name.replace('@', '').slice(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">{name}</p>
                        {who?.username && who.displayName && <p className="text-xs text-skrim-muted truncate">@{who.username}</p>}
                      </div>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button type="button" disabled={busy !== null} onClick={() => act(req.id, true)}
                        className="min-h-11 px-4 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold disabled:opacity-50">Approve</button>
                      <button type="button" disabled={busy !== null} onClick={() => act(req.id, false)}
                        className="min-h-11 px-4 rounded-full bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-bold disabled:opacity-50">Deny</button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
