/**
 * Gyana Kosha round 5: the parts that belong to you. Save any entry, mark
 * temples you have visited, and find temples near you (your location stays
 * on this phone). Saved and visited marks are kept for your account, private.
 */
import React, { useState } from 'react';
import { Bookmark, BookmarkCheck, CheckCircle2, Circle, LocateFixed } from 'lucide-react';
import type { KoshaEntry } from '../../../lib/dharma/kosha/types';
import { hasMark, toggleMark, useKoshaMarks, type KoshaMarkRow } from '../../../lib/dharma/kosha/marks';
import { knownEntry, loadAll } from '../../../lib/dharma/kosha';
import { nearest, whereAmI } from '../../../lib/dharma/kosha/near';
import { useAuthStore } from '../../../store/authStore';

export interface KoshaExtrasProps {
  /** On an entry page: that entry. */
  entry?: KoshaEntry;
  /** On the home page: opens an entry. */
  onOpen?: (id: string) => void;
  /** A small mark beside an entry in a list (saved, visited). */
  badge?: (e: KoshaEntry) => React.ReactNode;
}

/** The small marks shown beside an entry in a list. */
export function markBadge(marks: KoshaMarkRow[], e: KoshaEntry): React.ReactNode {
  const saved = hasMark(marks, 'saved', e.id);
  const visited = hasMark(marks, 'visited', e.id);
  if (!saved && !visited) return null;
  return (
    <span className="flex items-center gap-1 shrink-0" aria-label={[saved && 'saved', visited && 'visited'].filter(Boolean).join(' and ')}>
      {saved && <BookmarkCheck className="w-3.5 h-3.5 text-amber-300" />}
      {visited && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />}
    </span>
  );
}

function EntryButtons({ entry }: { entry: KoshaEntry }) {
  const marks = useKoshaMarks();
  const signedIn = useAuthStore((s) => !!s.accessToken);
  const [err, setErr] = useState<string | null>(null);
  if (!signedIn) return null;
  const saved = hasMark(marks, 'saved', entry.id);
  const visited = hasMark(marks, 'visited', entry.id);
  const flip = (m: 'saved' | 'visited') => { setErr(null); void toggleMark(m, entry.id).catch((e) => setErr(e.message)); };
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => flip('saved')} aria-pressed={saved} className={`min-h-9 px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 border ${saved ? 'bg-amber-300 text-black border-amber-300' : 'border-white/20'}`}>
          {saved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />} {saved ? 'Saved' : 'Save'}
        </button>
        {entry.type === 'temple' && (
          <button type="button" onClick={() => flip('visited')} aria-pressed={visited} className={`min-h-9 px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 border ${visited ? 'bg-emerald-300 text-black border-emerald-300' : 'border-white/20'}`}>
            {visited ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />} {visited ? "I've been here" : 'Mark as visited'}
          </button>
        )}
      </div>
      {err && <p className="text-xs text-amber-300" role="alert">{err}</p>}
    </div>
  );
}

function HomeExtras({ onOpen }: { onOpen: (id: string) => void }) {
  const marks = useKoshaMarks();
  const signedIn = useAuthStore((s) => !!s.accessToken);
  const [near, setNear] = useState<{ e: KoshaEntry; km: number }[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [, force] = useState(0);
  const saved = marks.filter((m) => m.mark === 'saved');
  const visited = marks.filter((m) => m.mark === 'visited');
  // Names of saved entries may live in volumes not opened yet.
  React.useEffect(() => { if (marks.some((m) => !knownEntry(m.entryId))) void loadAll().then(() => force((x) => x + 1)); }, [marks]);

  const findNear = async () => {
    setBusy(true); setErr(null);
    try {
      const [here, all] = await Promise.all([whereAmI(), loadAll()]);
      setNear(nearest(all, here, 8));
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };

  const row = (m: KoshaMarkRow) => {
    const e = knownEntry(m.entryId);
    return (
      <button key={m.mark + m.entryId} type="button" onClick={() => onOpen(m.entryId)} className="min-h-9 px-3 rounded-full border border-white/15 text-xs">
        {e?.name ?? m.entryId.split('.').pop()}
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 flex flex-col gap-2" aria-label="Temples near me">
        <div className="flex items-center gap-2">
          <p className="flex-1 text-sm font-bold">Temples near me</p>
          <button type="button" onClick={findNear} disabled={busy} className="min-h-9 px-3 rounded-full bg-amber-300 text-black text-xs font-bold flex items-center gap-1 disabled:opacity-60">
            <LocateFixed className="w-4 h-4" /> {busy ? 'Finding…' : near ? 'Again' : 'Find'}
          </button>
        </div>
        <p className="text-[11px] text-white/50">Your location is used on this phone only, to sort the temples in the library. It isn't sent or saved.</p>
        {err && <p className="text-xs text-amber-300" role="alert">{err}</p>}
        {near && near.length === 0 && <p className="text-xs text-white/60">No temples with a map point in the library yet.</p>}
        {near && near.length > 0 && (
          <ol className="flex flex-col gap-1">
            {near.map(({ e, km }) => (
              <li key={e.id}>
                <button type="button" onClick={() => onOpen(e.id)} className="w-full min-h-10 text-left flex items-center gap-2 rounded-xl px-2 hover:bg-white/5">
                  <span className="flex-1 text-sm truncate">{e.name}</span>
                  <span className="text-xs text-white/60">about {km < 10 ? km.toFixed(1) : Math.round(km)} km</span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>
      {signedIn && (saved.length > 0 || visited.length > 0) && (
        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 flex flex-col gap-2" aria-label="Yours">
          {saved.length > 0 && (<><p className="text-xs font-bold text-white/70">Saved ({saved.length})</p><div className="flex flex-wrap gap-1.5">{saved.slice(0, 24).map(row)}</div></>)}
          {visited.length > 0 && (<><p className="text-xs font-bold text-white/70">Temples you've visited ({visited.length})</p><div className="flex flex-wrap gap-1.5">{visited.slice(0, 24).map(row)}</div></>)}
        </section>
      )}
    </div>
  );
}

export function KoshaExtras({ entry, onOpen }: KoshaExtrasProps) {
  if (entry) return <EntryButtons entry={entry} />;
  if (onOpen) return <HomeExtras onOpen={onOpen} />;
  return null;
}

/** For lists: a badge function that follows the marks. */
export function useMarkBadge(): (e: KoshaEntry) => React.ReactNode {
  const marks = useKoshaMarks();
  return (e) => markBadge(marks, e);
}
