import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Loader2, Check, X, EyeOff, Eye, Play } from 'lucide-react';
import { useHideBottomTabs } from '../store/bottomTabsStore';
import { getSignalingHttpUrl } from '../lib/getSignalingUrl';
import {
  getGameReviewQueue, approveGameVersion, rejectGameVersion, hideCreatorGame, unhideCreatorGame, getCreatorGameReports,
  getRemovedCreatorGames, REPORT_REASONS, type ReviewQueue, type GameReport, type RemovedCreatorGame, CreatorGamesApiError,
  COUPLES_CATEGORY, COUPLES_REVIEW_CHECKLIST,
} from '../lib/creatorGamesApi';
import { resolvePlayUrl, sandboxFor } from '../lib/creatorGames/player';

/**
 * Creator round 6: the review list for creator games (reviewers only —
 * the server answers 404 to anyone else). Since round 9 only the versions
 * the automatic check couldn't judge wait here, and games removed after
 * player reports are listed at the bottom. Try each game in the locked
 * preview first.
 */
const reasonLabel = (id: string) => REPORT_REASONS.find((r) => r.id === id)?.label ?? id;

export default function CreatorGamesReviewScreen() {
  const navigate = useNavigate();
  useHideBottomTabs(true);
  const [queue, setQueue] = useState<ReviewQueue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notAllowed, setNotAllowed] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [reports, setReports] = useState<Record<string, GameReport[]>>({});
  const [removed, setRemoved] = useState<RemovedCreatorGame[] | null>(null);
  // Couples round 1: the ticked checklist boxes for each Couples version (versionId → box numbers).
  const [ticks, setTicks] = useState<Record<string, number[]>>({});
  const allTicked = (versionId: string) => (ticks[versionId] ?? []).length === COUPLES_REVIEW_CHECKLIST.length;
  const toggleTick = (versionId: string, i: number) => setTicks((t) => {
    const cur = t[versionId] ?? [];
    return { ...t, [versionId]: cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i] };
  });
  const serverBase = getSignalingHttpUrl() || null;

  const load = useCallback(() => {
    setError(null);
    getGameReviewQueue()
      .then(setQueue)
      .catch((e) => {
        if (e instanceof CreatorGamesApiError && e.status === 404) setNotAllowed(true);
        else setError(e?.message || "Couldn't load the review list.");
      });
    getRemovedCreatorGames().then(setRemoved).catch(() => setRemoved([]));
  }, []);
  useEffect(load, [load]);

  const act = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    setError(null);
    try { await fn(); setPreviewUrl(null); load(); } catch (e) { setError((e as Error)?.message || 'That didn\u2019t work. Try again.'); } finally { setBusy(null); }
  };

  const preview = (url: string) => setPreviewUrl(resolvePlayUrl(url, serverBase));

  return (
    <div className="w-full h-full flex flex-col bg-black text-white overflow-hidden">
      <header className="flex items-center gap-2 px-3 h-14 border-b border-white/10 shrink-0">
        <button type="button" aria-label="Back" onClick={() => navigate(-1)} className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-white/10">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="font-bold">Review creator games</h1>
      </header>

      <div className="flex-1 overflow-y-auto p-4 space-y-6 pb-24">
        {notAllowed ? (
          <p className="text-sm text-gray-300 text-center py-10">Only game reviewers can open this page.</p>
        ) : !queue ? (
          <div className="flex justify-center py-10"><Loader2 className="w-8 h-8 animate-spin text-neon-purple" aria-label="Loading" /></div>
        ) : (
          <>
            {error && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-2.5" role="alert">{error}</p>}

            {previewUrl && (
              <div className="rounded-2xl border border-white/10 overflow-hidden">
                <div className="flex items-center justify-between px-3 py-2 bg-white/5">
                  <span className="text-xs text-gray-300">Locked preview</span>
                  <button type="button" onClick={() => setPreviewUrl(null)} className="min-h-11 px-3 text-xs font-bold text-gray-300">Close</button>
                </div>
                <iframe title="Game preview" src={previewUrl} sandbox={sandboxFor(previewUrl, window.location.origin, serverBase)} referrerPolicy="no-referrer" className="w-full h-[60vh] border-0 bg-black" />
              </div>
            )}

            <section>
              <h2 className="text-xs font-bold uppercase text-gray-400 mb-3">Waiting for review ({queue.waiting.length})</h2>
              {queue.waiting.length === 0 && <p className="text-sm text-gray-500">Nothing waiting.</p>}
              <div className="space-y-3">
                {queue.waiting.map(({ game, version }) => (
                  <div key={version.versionId} className="rounded-2xl bg-white/5 border border-white/10 p-4">
                    <p className="font-bold">{game.title} <span className="text-xs text-gray-400">· version {version.versionNumber}</span></p>
                    {game.description && <p className="text-xs text-gray-400 mt-1 line-clamp-3">{game.description}</p>}
                    <p className="text-[11px] text-gray-500 mt-1">{version.fileCount} files · {(version.totalBytes / (1024 * 1024)).toFixed(1)} MB · {game.category}{game.status === 'live' ? ' · update to a live game' : ''}</p>
                    {version.checkNote && <p className="text-[11px] text-amber-200 mt-1">{version.checkNote}</p>}
                    {game.category === COUPLES_CATEGORY && (
                      <fieldset className="mt-3 rounded-xl bg-pink-500/10 border border-pink-500/30 p-3">
                        <legend className="text-xs font-bold text-pink-100 px-1">💞 Couples game: tick every box to approve</legend>
                        {COUPLES_REVIEW_CHECKLIST.map((item, i) => (
                          <label key={item} className="flex items-start gap-2 min-h-11 py-1 text-xs text-pink-100/90">
                            <input type="checkbox" className="mt-0.5 w-4 h-4" checked={(ticks[version.versionId] ?? []).includes(i)} onChange={() => toggleTick(version.versionId, i)} />
                            <span>{item}</span>
                          </label>
                        ))}
                      </fieldset>
                    )}
                    <button type="button" onClick={() => preview(version.playUrl)} className="mt-3 min-h-11 px-4 rounded-xl bg-white/10 text-sm font-bold inline-flex items-center gap-2">
                      <Play className="w-4 h-4" /> Try it
                    </button>
                    <textarea
                      value={notes[version.versionId] ?? ''}
                      onChange={(e) => setNotes((n) => ({ ...n, [version.versionId]: e.target.value.slice(0, 500) }))}
                      placeholder="Note for the creator (needed to send it back)"
                      className="mt-3 w-full min-h-16 rounded-xl bg-black/40 border border-white/10 p-3 text-sm"
                    />
                    <div className="mt-2 flex gap-2">
                      <button type="button" disabled={busy !== null || (game.category === COUPLES_CATEGORY && !allTicked(version.versionId))} onClick={() => act(version.versionId, () => approveGameVersion(version.versionId, notes[version.versionId]))} className="flex-1 min-h-11 rounded-xl bg-green-600/80 text-sm font-bold inline-flex items-center justify-center gap-1 disabled:opacity-40">
                        <Check className="w-4 h-4" /> Approve
                      </button>
                      <button type="button" disabled={busy !== null || !(notes[version.versionId] ?? '').trim()} onClick={() => act(version.versionId, () => rejectGameVersion(version.versionId, (notes[version.versionId] ?? '').trim()))} className="flex-1 min-h-11 rounded-xl bg-red-600/70 text-sm font-bold inline-flex items-center justify-center gap-1 disabled:opacity-40">
                        <X className="w-4 h-4" /> Send back
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <h2 className="text-xs font-bold uppercase text-gray-400 mb-3">Reported ({queue.reported.length})</h2>
              {queue.reported.length === 0 && <p className="text-sm text-gray-500">No reports.</p>}
              <div className="space-y-3">
                {queue.reported.map(({ game, reports: count }) => (
                  <div key={game.gameId} className="rounded-2xl bg-white/5 border border-white/10 p-4">
                    <p className="font-bold">{game.title}</p>
                    <p className="text-[11px] text-gray-400">{count} {count === 1 ? 'report' : 'reports'} · {game.status === 'hidden' ? 'hidden now' : 'still live'}</p>
                    {reports[game.gameId] ? (
                      <ul className="mt-2 space-y-1">
                        {reports[game.gameId].map((r, i) => (
                          <li key={i} className="text-xs text-gray-300">• {reasonLabel(r.reason)}{r.details ? `: ${r.details}` : ''}</li>
                        ))}
                      </ul>
                    ) : (
                      <button type="button" onClick={() => getCreatorGameReports(game.gameId).then((r) => setReports((m) => ({ ...m, [game.gameId]: r }))).catch(() => {})} className="mt-2 min-h-11 text-xs font-bold text-neon-blue underline">
                        Show reasons
                      </button>
                    )}
                    <div className="mt-2 flex gap-2 flex-wrap">
                      {game.playUrl && (
                        <button type="button" onClick={() => preview(game.playUrl!)} className="min-h-11 px-4 rounded-xl bg-white/10 text-sm font-bold inline-flex items-center gap-2"><Play className="w-4 h-4" /> Try it</button>
                      )}
                      {game.status === 'hidden' ? (
                        <button type="button" disabled={busy !== null} onClick={() => act(game.gameId, () => unhideCreatorGame(game.gameId))} className="min-h-11 px-4 rounded-xl bg-green-600/80 text-sm font-bold inline-flex items-center gap-2 disabled:opacity-40"><Eye className="w-4 h-4" /> Put it back</button>
                      ) : (
                        <>
                          <button type="button" disabled={busy !== null} onClick={() => act(game.gameId, () => unhideCreatorGame(game.gameId))} className="min-h-11 px-4 rounded-xl bg-white/10 text-sm font-bold disabled:opacity-40">Clear reports</button>
                          <button type="button" disabled={busy !== null} onClick={() => act(game.gameId, () => hideCreatorGame(game.gameId, 'Hidden by a reviewer after reports.'))} className="min-h-11 px-4 rounded-xl bg-red-600/70 text-sm font-bold inline-flex items-center gap-2 disabled:opacity-40"><EyeOff className="w-4 h-4" /> Hide</button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <h2 className="text-xs font-bold uppercase text-gray-400 mb-3">Removed after reports ({removed?.length ?? 0})</h2>
              {removed && removed.length === 0 && <p className="text-sm text-gray-500">No games removed.</p>}
              <div className="space-y-2">
                {(removed ?? []).map((r) => (
                  <div key={r.gameId} className="rounded-2xl bg-white/5 border border-white/10 p-3">
                    <p className="font-bold text-sm">{r.title}</p>
                    <p className="text-[11px] text-gray-400">
                      {r.ownerUsername ? `@${r.ownerUsername} · ` : ''}mostly {reasonLabel(r.reason).toLowerCase()} · {r.countedReports} counted {r.countedReports === 1 ? 'report' : 'reports'} from {r.players} {r.players === 1 ? 'player' : 'players'} · {new Date(r.removedAt).toLocaleDateString()}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
