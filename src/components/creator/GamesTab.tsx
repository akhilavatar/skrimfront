import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Upload, Play, Pencil, Trash2, Heart, Flag, Loader2, ChevronDown, ChevronUp, Download } from 'lucide-react';
import {
  listMyCreatorGames, createCreatorGame, updateCreatorGame, deleteCreatorGame, uploadCreatorGameVersion,
  gameStatusLabel, CREATOR_GAME_CATEGORIES, MAX_GAME_ZIP_BYTES, type CreatorGame, type CreatorGameInput,
  TWO_PLAYER_OPTIONS, COUPLES_CREATOR_RULES, COUPLES_CATEGORY, DEFAULT_GAME_CATEGORY, type TwoPlayerMode,
} from '../../lib/creatorGamesApi';
import { CreatorGameArt } from '../creatorGames/CreatorGameArt';

/**
 * Creator round 8: Creator Dashboard → Games. Every account is a creator,
 * so anyone can make a game here: give it a name, upload a zip with an
 * index.html, and it goes to review. Approved games show in Discover.
 */
const TONE: Record<string, string> = {
  gray: 'text-gray-300 bg-white/10',
  amber: 'text-amber-200 bg-amber-500/15',
  green: 'text-green-300 bg-green-500/15',
  red: 'text-red-300 bg-red-500/15',
};

const VERSION_WORDS: Record<string, string> = {
  in_review: 'waiting for review',
  approved: 'approved',
  rejected: 'sent back',
  superseded: 'replaced',
};

function GameForm({ initial, saving, onSave, onCancel }: {
  initial?: CreatorGame;
  saving: boolean;
  onSave: (input: CreatorGameInput) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [category, setCategory] = useState(
    // A kind from before Jan 2027 (say "casual") shows as Classic, as the server moved it.
    initial?.category && CREATOR_GAME_CATEGORIES.some((c) => c.id === initial.category) ? initial.category : DEFAULT_GAME_CATEGORY,
  );
  const [orientation, setOrientation] = useState<CreatorGameInput['orientation']>((initial?.orientation as CreatorGameInput['orientation']) ?? 'any');
  // Couples round 1: how many people the game is for.
  const [twoPlayer, setTwoPlayer] = useState<TwoPlayerMode>(initial?.twoPlayer ?? 'none');
  const couples = category === COUPLES_CATEGORY;
  // A live game can't move into Couples (the server refuses it), so it isn't offered.
  const couplesLocked = !!initial && initial.category !== COUPLES_CATEGORY && (initial.status === 'live' || initial.status === 'hidden');
  return (
    <div className="rounded-2xl bg-white/5 border border-white/10 p-4 space-y-3">
      <label className="block">
        <span className="text-xs font-bold text-gray-300">Name</span>
        <input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 80))} placeholder="My first game" className="mt-1 w-full min-h-11 rounded-xl bg-black/40 border border-white/10 px-3 text-sm text-white" />
      </label>
      <label className="block">
        <span className="text-xs font-bold text-gray-300">What's it about? (optional)</span>
        <textarea value={description} onChange={(e) => setDescription(e.target.value.slice(0, 1000))} className="mt-1 w-full min-h-20 rounded-xl bg-black/40 border border-white/10 p-3 text-sm text-white" />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="text-xs font-bold text-gray-300">Kind of game</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 w-full min-h-11 rounded-xl bg-black/40 border border-white/10 px-2 text-sm text-white">
            {CREATOR_GAME_CATEGORIES.filter((c) => c.id !== COUPLES_CATEGORY || !couplesLocked).map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.label}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="text-xs font-bold text-gray-300">Screen</span>
          <select value={orientation} onChange={(e) => setOrientation(e.target.value as CreatorGameInput['orientation'])} className="mt-1 w-full min-h-11 rounded-xl bg-black/40 border border-white/10 px-2 text-sm text-white">
            <option value="any">Any way</option>
            <option value="portrait">Upright</option>
            <option value="landscape">Sideways</option>
          </select>
        </label>
      </div>
      <label className="block">
        <span className="text-xs font-bold text-gray-300">Players</span>
        <select value={twoPlayer} onChange={(e) => setTwoPlayer(e.target.value as TwoPlayerMode)} className="mt-1 w-full min-h-11 rounded-xl bg-black/40 border border-white/10 px-2 text-sm text-white">
          {TWO_PLAYER_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
        {twoPlayer !== 'none' && (
          <span className="block text-[11px] text-gray-400 mt-1">
            {twoPlayer === 'same_phone' ? 'Use SkrimGames.passPhone() when it is the other person\u2019s turn.' : 'Use SkrimGames.sendMove() and SkrimGames.onMove() to play across two phones.'} The Skrim games script below has the details.
          </span>
        )}
      </label>
      {couples && (
        <div className="rounded-xl bg-pink-500/10 border border-pink-500/30 p-3" data-testid="couples-rules">
          <p className="text-xs font-bold text-pink-100">💞 Couples games: the rules</p>
          <ul className="mt-1 space-y-1">
            {COUPLES_CREATOR_RULES.map((r) => <li key={r} className="text-[11px] text-pink-100/80">• {r}</li>)}
          </ul>
          <p className="text-[11px] text-pink-100/60 mt-1">Couples games show in the Couples tab under Games, only to accounts that are 18 or over.</p>
        </div>
      )}
      {couplesLocked && <p className="text-[11px] text-gray-400">This game is already live, so it can't move into Couples. Make a new game for Couples.</p>}
      <div className="flex gap-2">
        <button type="button" disabled={saving || !title.trim()} onClick={() => onSave({ title: title.trim(), description: description.trim(), category, orientation, twoPlayer })} className="flex-1 min-h-11 rounded-xl bg-neon-purple text-white text-sm font-bold disabled:opacity-40">
          {saving ? 'Saving…' : initial ? 'Save' : 'Make game'}
        </button>
        <button type="button" onClick={onCancel} className="min-h-11 px-4 rounded-xl bg-white/10 text-sm font-bold text-gray-200">Cancel</button>
      </div>
    </div>
  );
}

export function GamesTab() {
  const navigate = useNavigate();
  const [games, setGames] = useState<CreatorGame[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [openVersions, setOpenVersions] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);
  const uploadFor = useRef<string | null>(null);

  const load = useCallback(() => {
    listMyCreatorGames().then((g) => { setGames(g); setError(null); }).catch((e) => setError(e?.message || "Couldn't load your games."));
  }, []);
  useEffect(load, [load]);

  const run = async (fn: () => Promise<unknown>, done?: string) => {
    setError(null); setNotice(null);
    try { await fn(); if (done) setNotice(done); load(); return true; } catch (e) { setError((e as Error)?.message || 'That didn\u2019t work. Try again.'); return false; }
  };

  const pickZip = (gameId: string) => {
    uploadFor.current = gameId;
    fileInput.current?.click();
  };
  const onZipChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const gameId = uploadFor.current;
    if (!file || !gameId) return;
    if (file.size > MAX_GAME_ZIP_BYTES) { setError('The zip can be up to 50 MB.'); return; }
    setUploading(gameId);
    await run(() => uploadCreatorGameVersion(gameId, file), 'Uploaded. Your game is waiting for review. Try it from here while you wait.');
    setUploading(null);
  };

  return (
    <div className="p-4 space-y-4">
      <input ref={fileInput} type="file" accept=".zip,application/zip" className="hidden" onChange={onZipChosen} aria-label="Choose your game's zip file" />

      <div className="rounded-2xl bg-gradient-to-br from-neon-purple/15 to-neon-blue/10 border border-neon-purple/30 p-4">
        <h2 className="font-bold text-white">Make a game for Discover</h2>
        <p className="text-xs text-gray-300 mt-1">
          Upload a web game as one zip (up to 50 MB) with an index.html at the top. Every game is checked automatically: clean games go live straight away, adult games are refused, and anything unclear waits for a reviewer. Put every file your game uses inside the zip, because games can't load files from other sites. Add a cover.png or cover.jpg at the top of the zip for the game's picture in Discover. Couples games (pick the Couples kind) go in the Couples tab under Games and are always checked by a reviewer first. Games removed after many player reports are deleted. Scores come from your game and don't earn coins.
        </p>
        <a href="/skrim-games-sdk.js" download className="mt-2 inline-flex items-center gap-1 min-h-11 text-xs font-bold text-neon-blue underline">
          <Download className="w-3.5 h-3.5" /> Get the Skrim games script (for scores)
        </a>
      </div>

      {error && <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg p-2.5" role="alert">{error}</p>}
      {notice && <p className="text-xs text-green-300 bg-green-500/10 border border-green-500/20 rounded-lg p-2.5" role="status">{notice}</p>}

      {creating ? (
        <GameForm saving={saving} onCancel={() => setCreating(false)} onSave={async (input) => {
          setSaving(true);
          const ok = await run(() => createCreatorGame(input), 'Game made. Now upload its zip.');
          setSaving(false);
          if (ok) setCreating(false);
        }} />
      ) : (
        <button type="button" onClick={() => setCreating(true)} className="w-full min-h-11 rounded-xl border border-dashed border-white/20 text-sm font-bold text-gray-200 inline-flex items-center justify-center gap-2 hover:border-neon-purple/60">
          <Plus className="w-4 h-4" /> New game
        </button>
      )}

      {games === null ? (
        <div className="flex justify-center py-10"><Loader2 className="w-7 h-7 animate-spin text-neon-purple" aria-label="Loading your games" /></div>
      ) : games.length === 0 ? (
        <p className="text-sm text-gray-400 text-center py-6">You haven't made a game yet.</p>
      ) : (
        <div className="space-y-3">
          {games.map((g) => {
            const label = gameStatusLabel(g.status);
            const pending = g.versions?.find((v) => v.status === 'in_review');
            if (editing === g.gameId) {
              return (
                <GameForm key={g.gameId} initial={g} saving={saving} onCancel={() => setEditing(null)} onSave={async (input) => {
                  setSaving(true);
                  const ok = await run(() => updateCreatorGame(g.gameId, input), 'Saved.');
                  setSaving(false);
                  if (ok) setEditing(null);
                }} />
              );
            }
            // Round 10: the live cover, else the newest version's, else a coloured card.
            const cover = g.coverUrl ?? g.versions?.find((v) => v.coverUrl)?.coverUrl ?? null;
            return (
              <div key={g.gameId} className="rounded-2xl bg-white/5 border border-white/10 p-4">
                <CreatorGameArt coverUrl={cover} category={g.category} title={g.title} className="w-full h-28 rounded-xl mb-3" />
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold text-white">{g.title}</p>
                  <span className={`shrink-0 text-[11px] font-bold px-2 py-0.5 rounded-full ${TONE[label.tone]}`}>{label.text}</span>
                </div>
                {g.status === 'live' && pending && <p className="text-[11px] text-amber-200 mt-1">A new version is waiting for review. People still play the approved one.</p>}
                {pending?.checkNote && <p className="text-[11px] text-amber-200 mt-1">{pending.checkNote}</p>}
                {g.reviewNote && (g.status === 'rejected' || g.status === 'hidden') && (
                  <p className="text-xs text-red-200 bg-red-500/10 rounded-lg p-2 mt-2">Note from the reviewer: {g.reviewNote}</p>
                )}
                <p className="text-[11px] text-gray-400 mt-2 flex items-center gap-3">
                  <span className="flex items-center gap-1"><Play className="w-3 h-3" aria-hidden="true" />{g.plays.toLocaleString()} plays</span>
                  <span className="flex items-center gap-1"><Heart className="w-3 h-3" aria-hidden="true" />{g.likes.toLocaleString()} likes</span>
                  {(g.reports ?? 0) > 0 && <span className="flex items-center gap-1 text-red-300"><Flag className="w-3 h-3" aria-hidden="true" />{g.reports} {g.reports === 1 ? 'report' : 'reports'}</span>}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" disabled={uploading !== null} onClick={() => pickZip(g.gameId)} className="min-h-11 px-3 rounded-xl bg-neon-purple/80 text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40">
                    {uploading === g.gameId ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    {uploading === g.gameId ? 'Uploading…' : g.versions && g.versions.length > 0 ? 'Upload new version' : 'Upload zip'}
                  </button>
                  {g.versions && g.versions.length > 0 && (
                    <button type="button" onClick={() => navigate(`/games/c/${g.gameId}`)} className="min-h-11 px-3 rounded-xl bg-white/10 text-xs font-bold text-gray-200 inline-flex items-center gap-1">
                      <Play className="w-4 h-4" /> {g.status === 'live' ? 'Play' : 'Try it'}
                    </button>
                  )}
                  <button type="button" onClick={() => setEditing(g.gameId)} className="min-h-11 px-3 rounded-xl bg-white/10 text-xs font-bold text-gray-200 inline-flex items-center gap-1">
                    <Pencil className="w-4 h-4" /> Edit
                  </button>
                  <button type="button" onClick={() => { if (window.confirm(`Delete "${g.title}"? This removes the game and all its versions.`)) void run(() => deleteCreatorGame(g.gameId), 'Game deleted.'); }} className="min-h-11 px-3 rounded-xl bg-white/10 text-xs font-bold text-red-300 inline-flex items-center gap-1">
                    <Trash2 className="w-4 h-4" /> Delete
                  </button>
                </div>
                {g.versions && g.versions.length > 0 && (
                  <div className="mt-2">
                    <button type="button" aria-expanded={openVersions === g.gameId} onClick={() => setOpenVersions(openVersions === g.gameId ? null : g.gameId)} className="min-h-11 text-[11px] font-bold text-gray-400 inline-flex items-center gap-1">
                      {openVersions === g.gameId ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />} Versions ({g.versions.length})
                    </button>
                    {openVersions === g.gameId && (
                      <ul className="space-y-1">
                        {g.versions.map((v) => (
                          <li key={v.versionId} className="text-[11px] text-gray-300">
                            Version {v.versionNumber}: {VERSION_WORDS[v.status] ?? v.status} · {v.fileCount} files · {(v.totalBytes / (1024 * 1024)).toFixed(1)} MB
                            {v.reviewNote && v.status === 'rejected' ? <span className="block text-red-200">Note: {v.reviewNote}</span> : null}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
