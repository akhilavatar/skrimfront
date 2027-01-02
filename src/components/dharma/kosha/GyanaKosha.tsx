/**
 * Gyana Kosha: the knowledge library of the Sanatana Dharma World, opened
 * from its own gate in the World lobby. Like the Yuga Yatra it is a layer
 * over the World page (?kosha=1, so the back button closes it): no new screen.
 *
 * Search by any name (Roman letters or Devanagari), browse the 17 volumes,
 * and open a record: what the texts say, what tradition holds, what history
 * can show and what scholars argue, each labelled and kept apart, with the
 * sources named. Every record is a draft until a Sanskrit scholar checks it.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, X, Search, MapPin, BookOpen, ExternalLink } from 'lucide-react';
import { VOLUMES, VOLUME_BY_N } from '../../../lib/dharma/kosha/volumes';
import { entryById, knownEntry, LENS_LABEL, loadAll, loadVolume, TYPE_LABEL, volumeReady } from '../../../lib/dharma/kosha';
import { searchEntries } from '../../../lib/dharma/kosha/search';
import type { KoshaEntry } from '../../../lib/dharma/kosha/types';
import { toScript } from '../../../lib/dharma/script';
import { useSanskritScript } from '../../../lib/dharma/i18n';
import { KoshaExtras, useMarkBadge, type KoshaExtrasProps } from './KoshaExtras';
import { KoshaTimeScale } from './KoshaTimeScale';

/** Entries that show a picture or tool of their own above the text. */
const SPECIAL: Record<string, (p: { links: KoshaLinks }) => React.ReactElement> = {
  'time.scale': ({ links }) => <KoshaTimeScale onYuga={links.onYuga} />,
};

type View = { kind: 'home' } | { kind: 'volume'; n: number } | { kind: 'entry'; id: string };

export interface KoshaLinks {
  /** Opens a Yuga Yatra story ("treta.hanuman"). */
  onStory?: (ref: string) => void;
  /** Opens a Gita verse ("2.47"). */
  onGita?: (ref: string) => void;
  /** Opens Jyotish Mitra. */
  onJyotish?: () => void;
  /** Opens one yuga on the Yuga Yatra map ("kali"). */
  onYuga?: (yuga: string) => void;
}

/** A map search for a place (the phone's maps app or the web). */
export function mapsLink(e: KoshaEntry): string {
  const p = e.place;
  const q = p?.lat != null && p?.lng != null ? `${p.lat},${p.lng}` : [e.name, p?.town, p?.state, p?.country ?? 'India'].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

function Chip({ lens }: { lens: string }) {
  const l = LENS_LABEL[lens] ?? { label: lens, tone: '#e5e7eb' };
  return <span className="inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider" style={{ background: `${l.tone}22`, color: l.tone, border: `1px solid ${l.tone}55` }}>{l.label}</span>;
}

function EntryRow({ e, onOpen, extra }: { e: KoshaEntry; onOpen: (id: string) => void; extra?: React.ReactNode }) {
  return (
    <button type="button" onClick={() => onOpen(e.id)} className="min-h-14 text-left flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 hover:bg-white/10">
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-bold truncate">{e.name}{e.sa ? <span className="ml-2 font-normal text-white/50" lang="sa">{e.sa}</span> : null}</span>
        <span className="block text-xs text-white/60 truncate">{e.short}</span>
      </span>
      {extra}
      <span className="text-[10px] text-white/40 shrink-0">{TYPE_LABEL[e.type] ?? e.type}</span>
    </button>
  );
}

export function EntryPage({ e, onOpen, links, extras }: { e: KoshaEntry; onOpen: (id: string) => void; links: KoshaLinks; extras?: KoshaExtrasProps }) {
  const [script] = useSanskritScript();
  const [, force] = useState(0);
  // Related entries may live in other volumes: load them so their names show.
  useEffect(() => {
    if ((e.rel ?? []).some((r) => !knownEntry(r.id)) || (e.list ?? []).some((l) => l.id && !knownEntry(l.id))) void loadAll().then(() => force((x) => x + 1));
  }, [e]);
  const vol = VOLUME_BY_N[e.vol];
  return (
    <article className="flex flex-col gap-4" aria-label={e.name}>
      <div className="rounded-3xl p-5 border border-white/10" style={{ background: 'linear-gradient(135deg, #f59e0b33, #07050d 75%)' }}>
        <p className="text-[11px] uppercase tracking-wider text-white/55">{TYPE_LABEL[e.type] ?? e.type} · {vol?.name}</p>
        <h2 className="text-2xl font-black">{e.name}</h2>
        {e.sa && <p className="text-lg text-amber-100" lang="sa">{toScript(e.sa, script)}</p>}
        {e.alt && e.alt.length > 0 && <p className="text-xs text-white/60">Also called {e.alt.join(', ')}</p>}
        <p className="mt-2 text-sm text-white/85">{e.short}</p>
        {e.period && <p className="mt-1 text-xs text-white/60">When: {e.period}</p>}
      </div>
      {extras && <KoshaExtras {...extras} entry={e} />}
      {SPECIAL[e.id]?.({ links })}
      {(e.body ?? []).length > 0 && (
        <div className="flex flex-col gap-3 text-[15px] leading-relaxed text-white/90">
          {e.body!.map((p, i) => <p key={i}>{p}</p>)}
        </div>
      )}
      {e.list && e.list.length > 0 && (
        <ol className="flex flex-col gap-1.5 text-sm">
          {e.list.map((l, i) => {
            const target = l.id ? knownEntry(l.id) : null;
            return (
              <li key={i} className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 flex items-baseline gap-2">
                <span className="text-white/40 text-xs w-6 shrink-0">{i + 1}.</span>
                {l.id ? (
                  <button type="button" onClick={() => onOpen(l.id!)} className="text-left font-semibold text-amber-200 underline-offset-2 hover:underline">{target?.name ?? l.name}</button>
                ) : <span className="font-semibold">{l.name}</span>}
                {l.note && <span className="text-xs text-white/60">{l.note}</span>}
              </li>
            );
          })}
        </ol>
      )}
      {e.lenses && e.lenses.length > 0 && (
        <section aria-label="What the sources say" className="flex flex-col gap-2">
          {e.lenses.map((l, i) => (
            <div key={i} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 flex flex-col gap-1.5">
              <Chip lens={l.lens} />
              <p className="text-sm text-white/85">{l.text}</p>
              {l.source && <p className="text-[11px] text-white/50">{l.source}</p>}
            </div>
          ))}
        </section>
      )}
      {e.place && (
        <section aria-label="Where" className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 flex items-center gap-3">
          <MapPin className="w-5 h-5 text-amber-300 shrink-0" />
          <div className="flex-1 text-sm">
            <p>{[e.place.town, e.place.state, e.place.country].filter(Boolean).join(', ')}</p>
            <p className="text-[11px] text-white/50">Timings and entry rules change; check with the temple before you travel.{e.place.lat != null ? ' The map point is approximate (town level).' : ''}</p>
          </div>
          <a href={mapsLink(e)} target="_blank" rel="noopener noreferrer" className="min-h-9 px-3 rounded-full border border-white/15 text-xs flex items-center gap-1">
            Map <ExternalLink className="w-3 h-3" />
          </a>
        </section>
      )}
      {(e.links?.story || e.links?.gita || e.links?.jyotish || e.links?.yuga) && (
        <div className="flex flex-wrap gap-2">
          {e.links?.yuga && links.onYuga && <button type="button" onClick={() => links.onYuga!(e.links!.yuga!)} className="min-h-9 px-3 rounded-full bg-amber-300 text-black text-xs font-bold">Open in the Yuga Yatra</button>}
          {e.links?.story && links.onStory && <button type="button" onClick={() => links.onStory!(e.links!.story!)} className="min-h-9 px-3 rounded-full bg-amber-300 text-black text-xs font-bold flex items-center gap-1"><BookOpen className="w-3.5 h-3.5" /> Read the story</button>}
          {e.links?.gita && links.onGita && <button type="button" onClick={() => links.onGita!(e.links!.gita!)} className="min-h-9 px-3 rounded-full bg-amber-300 text-black text-xs font-bold">Open in the Gita</button>}
          {e.links?.jyotish && links.onJyotish && <button type="button" onClick={links.onJyotish} className="min-h-9 px-3 rounded-full border border-white/20 text-xs">See it in Jyotish Mitra</button>}
        </div>
      )}
      {e.rel && e.rel.length > 0 && (
        <section aria-label="Related" className="flex flex-col gap-1.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-white/55">Related</h3>
          <div className="flex flex-wrap gap-1.5">
            {e.rel.map((r) => {
              const t = knownEntry(r.id);
              return (
                <button key={r.id + r.how} type="button" onClick={() => onOpen(r.id)} className="min-h-9 px-3 rounded-full border border-white/15 text-xs">
                  <span className="text-white/50">{r.how}: </span>{t?.name ?? r.id.split('.').pop()}
                </button>
              );
            })}
          </div>
        </section>
      )}
      {e.sources && e.sources.length > 0 && (
        <section aria-label="Sources" className="text-[11px] text-white/55">
          <p className="font-bold uppercase tracking-wider mb-1">Sources</p>
          <ul className="list-disc pl-4 flex flex-col gap-0.5">{e.sources.map((s, i) => <li key={i}>{s}</li>)}</ul>
        </section>
      )}
      <p className="text-[11px] text-white/40">Draft, written in plain words for Skrim. Traditions tell many things differently; a Sanskrit scholar is still to review this entry.</p>
    </article>
  );
}

export function GyanaKosha({ onClose, start, links, extras: extrasProp }: {
  onClose: () => void;
  /** Open straight at an entry (id). */
  start?: string;
  links: KoshaLinks;
  /** Round 5: saved entries, visited temples and near me (on unless turned off). */
  extras?: KoshaExtrasProps | false;
}) {
  const badge = useMarkBadge();
  const extras: KoshaExtrasProps | undefined = extrasProp === false ? undefined : { badge, ...(extrasProp ?? {}) };
  const [stack, setStack] = useState<View[]>(() => [{ kind: 'home' }, ...(start ? [{ kind: 'entry', id: start } as View] : [])]);
  const view = stack[stack.length - 1];
  const [q, setQ] = useState('');
  const [all, setAll] = useState<KoshaEntry[] | null>(null);
  const [vol, setVol] = useState<KoshaEntry[] | null>(null);
  const [entry, setEntry] = useState<KoshaEntry | null>(null);
  const [missing, setMissing] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  const open = useCallback((v: View) => setStack((s) => [...s, v]), []);
  const openEntry = useCallback((id: string) => open({ kind: 'entry', id }), [open]);
  const back = useCallback(() => { if (stack.length <= 1) onClose(); else setStack((s) => s.slice(0, -1)); }, [stack.length, onClose]);

  useEffect(() => { scroller.current?.scrollTo?.({ top: 0 }); }, [view]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') back(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [back]);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  // Search needs everything; it loads on the first letter typed.
  useEffect(() => { if (q && !all) void loadAll().then(setAll); }, [q, all]);
  useEffect(() => {
    if (view.kind !== 'volume') return;
    setVol(null);
    let alive = true;
    void loadVolume(view.n).then((l) => { if (alive) setVol(l); });
    return () => { alive = false; };
  }, [view]);
  useEffect(() => {
    if (view.kind !== 'entry') return;
    setEntry(null); setMissing(false);
    let alive = true;
    void entryById(view.id).then((e) => { if (!alive) return; if (e) setEntry(e); else setMissing(true); });
    return () => { alive = false; };
  }, [view]);

  const results = useMemo(() => (all && q ? searchEntries(all, q) : []), [all, q]);
  const title = view.kind === 'home' ? 'Gyana Kosha' : view.kind === 'volume' ? VOLUME_BY_N[view.n]?.name ?? 'Volume' : entry?.name ?? '…';

  return (
    <div ref={scroller} className="fixed inset-0 z-[60] bg-[#07050d] text-white overflow-y-auto" role="dialog" aria-modal="true" aria-label="Gyana Kosha" data-testid="gyana-kosha">
      <div className="sticky top-0 z-10 bg-[#07050d]/95 backdrop-blur-md border-b border-white/10 px-3 pt-[max(env(safe-area-inset-top),12px)] pb-2 flex items-center gap-2">
        <button type="button" onClick={back} className="min-h-11 min-w-11 flex items-center justify-center rounded-full hover:bg-white/10" aria-label={stack.length <= 1 ? 'Close the library' : 'Back'}>
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="flex-1 text-base font-bold truncate">{title}</h1>
        <button type="button" onClick={onClose} className="min-h-11 min-w-11 flex items-center justify-center rounded-full hover:bg-white/10" aria-label="Close the library">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="max-w-xl mx-auto px-4 py-5 pb-[max(env(safe-area-inset-bottom),24px)]">
        {view.kind === 'home' && (
          <div className="flex flex-col gap-4">
            <div className="rounded-3xl p-5 border border-white/10" style={{ background: 'linear-gradient(135deg, #f59e0b40, #07050d 75%)' }}>
              <p className="text-2xl font-black" lang="sa">ज्ञानकोश</p>
              <p className="text-sm text-white/80">A library of Sanatana Dharma: scriptures, deities, avatars, the yugas, the grahas, sages, temples, philosophy and festivals.</p>
            </div>
            <label className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-3 min-h-12">
              <Search className="w-4 h-4 text-white/60" />
              <span className="sr-only">Search the library</span>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: Shiva, Rigveda, Somnath, शनि…" className="flex-1 bg-transparent outline-none text-sm" />
            </label>
            {q ? (
              <div className="flex flex-col gap-2" role="region" aria-live="polite">
                {!all && <p className="text-sm text-white/60">Opening the library…</p>}
                {all && results.length === 0 && <p className="text-sm text-white/60">Nothing found for “{q}”. Try another spelling.</p>}
                {results.map((e) => <EntryRow key={e.id} e={e} onOpen={openEntry} extra={extras?.badge?.(e)} />)}
              </div>
            ) : (
              <>
                {extras && <KoshaExtras {...extras} onOpen={openEntry} />}
                <div className="grid grid-cols-1 gap-2">
                  {VOLUMES.map((v) => {
                    const ready = volumeReady(v.n);
                    return (
                      <button key={v.n} type="button" disabled={!ready} onClick={() => open({ kind: 'volume', n: v.n })} className="min-h-14 text-left flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 hover:bg-white/10 disabled:opacity-45">
                        <span className="text-2xl w-8 text-center" aria-hidden="true">{v.icon}</span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-sm font-bold">{v.n}. {v.name} <span className="font-normal text-white/50" lang="sa">{v.sanskrit}</span></span>
                          <span className="block text-xs text-white/60">{ready ? v.blurb : 'Coming soon.'}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-xs text-white/70 flex flex-col gap-2">
                  <h2 className="text-sm font-bold text-white">How to read an entry</h2>
                  <p>Each entry keeps apart what a text says, what a tradition holds, what history can show and what scholars argue, so a Yuga date, an inscription date and a modern estimate are never mixed up:</p>
                  <div className="flex flex-wrap gap-1.5">{Object.keys(LENS_LABEL).map((k) => <Chip key={k} lens={k} />)}</div>
                  <p>Hindu traditions are many. Lists and stories differ by text, region and lineage; where they do, we say so instead of choosing one. Everything here is written in our own words and is a draft until a Sanskrit scholar reviews it.</p>
                </section>
              </>
            )}
          </div>
        )}

        {view.kind === 'volume' && (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-white/70 mb-2">{VOLUME_BY_N[view.n]?.blurb}</p>
            {!vol && <p className="text-sm text-white/60" role="status">Opening…</p>}
            {vol?.map((e) => <EntryRow key={e.id} e={e} onOpen={openEntry} extra={extras?.badge?.(e)} />)}
          </div>
        )}

        {view.kind === 'entry' && (
          <>
            {!entry && !missing && <p className="text-sm text-white/60" role="status">Opening…</p>}
            {missing && <p className="text-sm text-amber-300" role="alert">This entry isn't in the library yet.</p>}
            {entry && <EntryPage e={entry} onOpen={openEntry} links={links} extras={extras} />}
          </>
        )}
      </div>
    </div>
  );
}

export default GyanaKosha;
