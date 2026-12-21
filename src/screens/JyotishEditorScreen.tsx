/**
 * Jyotish Mitra round 2 — the astrologer's editor.
 * For people on the server's editor/approver lists only (everyone else sees
 * a "not available" page). Pick a language, see what is missing, write a
 * draft, and (approvers) approve it so users can read it. Drafts never show
 * to users; the last approved text stays live until a new one is approved.
 *
 * Round 16: every language shows how much is approved and whether users can
 * pick it yet. Translators can download a language as a spreadsheet, fill it
 * in and upload it back (drafts only); the astrologer can approve all drafts
 * in a language at once after checking the count.
 *
 * Round 30: "Load starter drafts" fills empty slots with drafts written in our
 * own words.
 *
 * Round 32: those texts are now BUILT IN: users see them straight away, marked
 * "Built in" here. Saving and approving a text replaces the built-in one.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Lock, PenLine, Check, Trash2, Download, Upload, CheckCheck, FilePlus } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { batchRows, rowsFromCsv } from '../lib/jyotishCsv';
import {
  approveEditorDraft,
  discardEditorDraft,
  getEditorCatalog,
  getEditorMe,
  getEditorText,
  approveAllDrafts,
  exportEditorCsv,
  getAllLanguages,
  importEditorRows,
  getStarterPacks,
  loadStarterDrafts,
  saveEditorDraft,
  type EditorCatalog,
  type EditorMe,
  type EditorText,
  type EntryStatus,
  type Language,
  type Tone,
} from '../lib/jyotishApi';

const STATUS: Record<EntryStatus, { label: string; className: string }> = {
  missing: { label: 'Missing', className: 'text-white/50 border-white/15' },
  draft: { label: 'Draft', className: 'text-amber-200 border-amber-400/40' },
  approved: { label: 'Approved', className: 'text-emerald-300 border-emerald-400/40' },
  approved_with_draft: { label: 'Approved + new draft', className: 'text-sky-200 border-sky-400/40' },
};
const RTL = new Set(['ur', 'ks', 'sd', 'ar', 'fa', 'he']);

export default function JyotishEditorScreen() {
  const navigate = useNavigate();
  const [me, setMe] = useState<EditorMe | null>(null);
  const [lang, setLang] = useState('en');
  const [languages, setLanguages] = useState<Language[]>([]);
  const [catalog, setCatalog] = useState<EditorCatalog | null>(null);
  const [group, setGroup] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'todo'>('todo');
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    getEditorMe().then(setMe).catch(() => setMe({ canEdit: false, canApprove: false }));
  }, []);

  useEffect(() => {
    if (!me?.canEdit) return;
    getAllLanguages().then(setLanguages).catch(() => {});
  }, [me?.canEdit, reload]);

  useEffect(() => {
    if (!me?.canEdit) return;
    let live = true;
    setError(null);
    getEditorCatalog(lang).then((c) => live && setCatalog(c)).catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [me?.canEdit, lang, reload]);

  const entries = useMemo(() => {
    if (!catalog || !group) return [];
    return catalog.entries.filter((e) => e.group === group && (filter === 'all' || e.status !== 'approved'));
  }, [catalog, group, filter]);

  if (me && !me.canEdit) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-skrim-bg text-white p-6 text-center gap-4">
        <Lock className="w-10 h-10 text-white/50" aria-hidden />
        <h1 className="text-lg font-bold">Not available</h1>
        <p className="text-sm text-white/60 max-w-xs">This page is for the Jyotish Mitra astrologer and translators.</p>
        <button type="button" onClick={() => navigate(-1)} className="min-h-11 px-5 rounded-full bg-white/10 text-sm font-bold">Go back</button>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-24">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => (editing ? setEditing(null) : group ? setGroup(null) : navigate(-1))}
          aria-label="Go back"
          className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold flex items-center gap-2"><PenLine className="w-5 h-5 text-neon-purple" aria-hidden /> Explanations editor</h1>
          <p className="text-xs text-white/50">{me?.canApprove ? 'You can write and approve' : 'You can write drafts; the astrologer approves them'}</p>
        </div>
        <button type="button" onClick={() => navigate('/jyotish/editor/baby-names')} className="min-h-11 px-3 rounded-full glass-panel text-xs font-bold">Baby names</button>
        <select
          value={lang}
          onChange={(e) => { setLang(e.target.value); setEditing(null); }}
          aria-label="Language"
          className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white max-w-[9rem]"
        >
          {(languages.length ? languages : [{ code: 'en', name: 'English', rtl: false }]).map((l) => (
            <option key={l.code} value={l.code} className="bg-[#12121c]">{l.name}{typeof l.coverage === 'number' ? ` · ${Math.floor(l.coverage)}%` : ''}</option>
          ))}
        </select>
      </header>

      {error && <p className="m-4 text-sm text-rose-300">{error}</p>}
      {!catalog && !error && <p className="m-4 text-sm text-white/50">Loading…</p>}

      {catalog && editing && (
        <TextForm
          textKey={editing}
          lang={lang}
          canApprove={!!me?.canApprove}
          onDone={() => { setEditing(null); setReload((n) => n + 1); }}
        />
      )}

      {catalog && !editing && !group && (
        <div className="p-4 flex flex-col gap-2">
          <LanguageTools
            lang={lang}
            language={languages.find((l) => l.code === lang)}
            drafts={catalog.groups.reduce((n, g) => n + g.draft, 0)}
            canApprove={!!me?.canApprove}
            onChanged={() => setReload((n) => n + 1)}
          />
          {catalog.groups.map((g) => (
            <button key={g.id} type="button" onClick={() => setGroup(g.id)} className="text-left rounded-2xl bg-white/[0.04] border border-white/10 px-4 py-3 min-h-11 hover:bg-white/[0.07]">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-bold">{g.label}</p>
                <p className="text-xs text-white/60 whitespace-nowrap">{g.approved} of {g.total} approved</p>
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-white/10 overflow-hidden" aria-hidden>
                <div className="h-full bg-gradient-to-r from-neon-purple to-neon-blue" style={{ width: `${g.total ? (g.approved / g.total) * 100 : 0}%` }} />
              </div>
              {g.draft > 0 && <p className="mt-1 text-[11px] text-amber-200">{g.draft} waiting for approval</p>}
            </button>
          ))}
        </div>
      )}

      {catalog && !editing && group && (
        <div className="p-4 flex flex-col gap-2">
          <div className="flex gap-2">
            {(['todo', 'all'] as const).map((f) => (
              <button key={f} type="button" onClick={() => setFilter(f)} className={`min-h-11 px-4 rounded-full text-xs font-bold border ${filter === f ? 'bg-white/15 border-white/30' : 'bg-white/5 border-white/10'}`}>
                {f === 'todo' ? 'Still to do' : 'Everything'}
              </button>
            ))}
          </div>
          {entries.length === 0 && <EmptyState icon={Check} title="All approved here" line="Switch to Everything to see or change them." />}
          {entries.map((e) => (
            <button key={e.key} type="button" onClick={() => setEditing(e.key)} className="text-left rounded-2xl bg-white/[0.04] border border-white/10 px-4 py-3 min-h-11 flex items-center gap-3 hover:bg-white/[0.07]">
              <span className="flex-1 text-sm">{e.label}</span>
              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${e.status === 'missing' && e.builtIn ? 'text-sky-200 border-sky-400/40' : STATUS[e.status].className}`}>{e.status === 'missing' && e.builtIn ? 'Built in' : STATUS[e.status].label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function TextForm({ textKey, lang, canApprove, onDone }: { textKey: string; lang: string; canApprove: boolean; onDone: () => void }) {
  const [text, setText] = useState<EditorText | null>(null);
  const [title, setTitle] = useState('');
  const [simple, setSimple] = useState('');
  const [detail, setDetail] = useState('');
  const [tone, setTone] = useState<Tone | ''>('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = () =>
    getEditorText(textKey, lang)
      .then(({ text: t }) => {
        setText(t);
        // Round 32: with nothing saved yet, start from the built-in text users see now.
        const src = t.draft ?? t.published ?? t.builtIn ?? null;
        setTitle(src?.title ?? '');
        setSimple(src?.simple ?? '');
        setDetail(src?.detail ?? '');
        setTone((src?.tone as Tone | null) ?? '');
      })
      .catch((e) => setMsg(e.message));

  useEffect(() => { void load(); }, [textKey, lang]);

  const run = async (fn: () => Promise<void>, done: string, close = false) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      setMsg(done);
      if (close) onDone(); else await load();
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (!text) return <p className="m-4 text-sm text-white/50">{msg ?? 'Loading…'}</p>;
  const dir = RTL.has(lang) ? 'rtl' : 'ltr';
  const input = 'w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-sm text-white';

  return (
    <div className="p-4 flex flex-col gap-3">
      <h2 className="text-base font-bold">{text.label}</h2>
      {text.english && (
        <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3">
          <p className="text-[11px] font-bold text-white/50 mb-1">Approved English, for translating</p>
          <p className="text-sm font-bold">{text.english.title}</p>
          <p className="text-sm text-white/75 whitespace-pre-line">{text.english.simple}</p>
          {text.english.detail && <p className="mt-2 text-xs text-white/55 whitespace-pre-line">{text.english.detail}</p>}
        </div>
      )}
      {text.published && text.draft && <p className="text-xs text-sky-200">Users still see the approved version until this draft is approved.</p>}
      {!text.published && text.builtIn && <p className="text-xs text-sky-200">Users see the built-in text below now. Save and approve to replace it.</p>}
      <label className="text-xs text-white/60">Title
        <input dir={dir} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className={input} />
      </label>
      <label className="text-xs text-white/60">Plain explanation (for everyone)
        <textarea dir={dir} value={simple} onChange={(e) => setSimple(e.target.value)} maxLength={2000} rows={6} className={input} />
      </label>
      <label className="text-xs text-white/60">Expert detail (optional)
        <textarea dir={dir} value={detail} onChange={(e) => setDetail(e.target.value)} maxLength={4000} rows={4} className={input} />
      </label>
      {text.hasTone && (
        <label className="text-xs text-white/60">Tone
          <select value={tone} onChange={(e) => setTone(e.target.value as Tone | '')} className={`${input} min-h-11`}>
            <option value="" className="bg-[#12121c]">No tone</option>
            <option value="supportive" className="bg-[#12121c]">Supportive</option>
            <option value="mixed" className="bg-[#12121c]">Mixed</option>
            <option value="challenging" className="bg-[#12121c]">Challenging</option>
          </select>
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy || !title.trim() || !simple.trim()}
          onClick={() => run(() => saveEditorDraft(textKey, { lang, title, simple, detail: detail.trim() || null, tone: tone || null }), 'Draft saved.')}
          className="min-h-11 px-5 rounded-full bg-white/10 text-sm font-bold disabled:opacity-40"
        >
          Save draft
        </button>
        {canApprove && text.draft && (
          <button type="button" disabled={busy} onClick={() => run(() => approveEditorDraft(textKey, lang), 'Approved. Users can read it now.', true)} className="min-h-11 px-5 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue text-sm font-bold disabled:opacity-40">
            Approve draft
          </button>
        )}
        {text.draft && (
          <button type="button" disabled={busy} onClick={() => run(() => discardEditorDraft(textKey, lang), 'Draft thrown away.')} className="min-h-11 px-4 rounded-full bg-rose-500/15 text-rose-200 text-sm font-bold inline-flex items-center gap-1.5 disabled:opacity-40">
            <Trash2 className="w-4 h-4" aria-hidden /> Throw away draft
          </button>
        )}
      </div>
      {msg && <p className="text-sm text-white/70" role="status">{msg}</p>}
      {text.history.length > 0 && (
        <div className="mt-2">
          <p className="text-xs font-bold text-white/50 mb-1">Recent changes</p>
          <ul className="flex flex-col gap-1">
            {text.history.map((h, i) => (
              <li key={i} className="text-[11px] text-white/50">
                {new Date(h.at).toLocaleString()} · {h.action === 'approve' ? 'approved' : h.action === 'discard' ? 'draft thrown away' : 'draft saved'}{h.title ? ` · ${h.title}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Round 16: coverage, spreadsheet download/upload and approve-all for one language. */
function LanguageTools({ lang, language, drafts, canApprove, onChanged }: { lang: string; language: Language | undefined; drafts: number; canApprove: boolean; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const name = language?.name ?? lang;
  const [starter, setStarter] = useState<number | null>(null);

  useEffect(() => {
    let live = true;
    setStarter(null);
    getStarterPacks()
      .then((packs) => { if (live) setStarter(packs.find((p) => p.lang === lang)?.count ?? null); })
      .catch(() => {});
    return () => { live = false; };
  }, [lang]);

  const loadStarter = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await loadStarterDrafts(lang);
      const kept = r.kept ? ` ${r.kept} already had a text or draft and were left as they were.` : '';
      setMsg(`${r.loaded} starter drafts added.${kept} Users see none of them until they are approved.${lang !== 'en' ? ' Please have a native speaker check them first.' : ''}`);
      onChanged();
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  const download = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const csv = await exportEditorCsv(lang);
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `jyotish-mitra-${lang}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setMsg('Downloaded. Fill in the title and simple columns (detail and tone are optional), then upload it here.');
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  const upload = async (file: File) => {
    setBusy(true);
    setMsg(null);
    try {
      if (file.size > 5_000_000) throw new Error('That file is too big. The exported file is well under 5 MB.');
      const { rows, problem } = rowsFromCsv(await file.text());
      if (problem) throw new Error(problem);
      let saved = 0, unchanged = 0;
      const skipped: Array<{ key: string; why: string }> = [];
      const batches = batchRows(rows);
      for (let i = 0; i < batches.length; i++) {
        setMsg(`Uploading part ${i + 1} of ${batches.length}…`);
        const r = await importEditorRows(lang, batches[i]);
        saved += r.saved;
        unchanged += r.unchanged;
        skipped.push(...r.skipped);
      }
      const skipLine = skipped.length ? ` ${skipped.length} skipped (${skipped.slice(0, 3).map((s) => `${s.key}: ${s.why}`).join('; ')}${skipped.length > 3 ? '…' : ''}).` : '';
      setMsg(`${saved} saved as drafts, ${unchanged} unchanged.${skipLine}${saved && canApprove ? '' : saved ? ' The astrologer approves them next.' : ''}`);
      onChanged();
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const approve = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const n = await approveAllDrafts(lang, drafts);
      setMsg(`${n} texts approved. Users can read them now.`);
      setConfirming(false);
      onChanged();
    } catch (e: any) {
      setMsg(e.message);
      setConfirming(false);
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  const btn = 'min-h-11 px-3 rounded-full text-xs font-bold inline-flex items-center gap-1.5 border border-white/10 bg-white/5 disabled:opacity-50';
  return (
    <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 mb-2 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-bold">{name}</p>
        {language && typeof language.coverage === 'number' && (
          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${language.live ? 'text-emerald-300 border-emerald-400/40' : 'text-white/60 border-white/15'}`}>
            {Math.floor(language.coverage)}% approved · {language.live ? 'users can pick it' : 'not shown to users yet'}
          </span>
        )}
      </div>
      {lang !== 'en' && (
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={download} className={btn}><Download className="w-4 h-4" aria-hidden /> Download spreadsheet</button>
          <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className={btn}><Upload className="w-4 h-4" aria-hidden /> Upload filled file</button>
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} />
          {canApprove && drafts > 0 && !confirming && (
            <button type="button" disabled={busy} onClick={() => setConfirming(true)} className={btn}><CheckCheck className="w-4 h-4" aria-hidden /> Approve all {drafts}</button>
          )}
        </div>
      )}
      {(starter || (lang === 'en' && canApprove && drafts > 0 && !confirming)) && (
        <div className="flex flex-wrap gap-2">
          {starter ? (
            <button type="button" disabled={busy} onClick={loadStarter} className={btn}><FilePlus className="w-4 h-4" aria-hidden /> Load starter drafts ({starter})</button>
          ) : null}
          {lang === 'en' && canApprove && drafts > 0 && !confirming && (
            <button type="button" disabled={busy} onClick={() => setConfirming(true)} className={btn}><CheckCheck className="w-4 h-4" aria-hidden /> Approve all {drafts}</button>
          )}
        </div>
      )}
      {starter ? <p className="text-xs text-white/50">Starter drafts only fill empty slots. Read them, edit any you like, then approve.</p> : null}
      {lang === 'en' && <p className="text-xs text-white/50">English is written here in the editor. Pick another language to use spreadsheets.</p>}
      {confirming && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-3 flex flex-col gap-2">
          <p className="text-sm">Approve all {drafts} drafts in {name}? Users will see them straight away. Check a few first if a new translator wrote them or they are starter drafts.</p>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={approve} className="min-h-11 px-4 rounded-full bg-emerald-500/80 text-sm font-bold disabled:opacity-50">Approve {drafts}</button>
            <button type="button" disabled={busy} onClick={() => setConfirming(false)} className="min-h-11 px-4 rounded-full bg-white/10 text-sm font-bold">Cancel</button>
          </div>
        </div>
      )}
      {msg && <p className="text-xs text-white/70" role="status">{msg}</p>}
    </div>
  );
}
