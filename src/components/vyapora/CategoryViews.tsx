/**
 * Vyapora categories — one shared catalogue, each person's own view.
 *
 *   CategorySetupSheet   first visit: language, buy/sell/both, pick categories
 *   MyCategoriesSheet    show/hide, pin, reorder (buyer and seller separately), reset
 *   CategoryBrowser      every category, grouped, searchable in any language
 *   CategorySelect       a "choose category" button for forms and filters
 *   FoldersSheet         private folders of categories and saved listings
 *   SaveToFolderSheet    put a listing into one of my folders
 *   SuggestCategorySheet ask the team to add a category
 *
 * Nothing here changes what anyone else sees.
 */
import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, FolderPlus, Loader2, Pin, PinOff, Search, Trash2, Pencil, ChevronRight } from 'lucide-react';
import {
  addToFolder, createFolder, deleteFolder, listFolders, mySuggestions, removeFromFolder, renameFolder, resetCategoryPrefs,
  saveCategoryPrefs, skipCategorySetup, suggestCategory, deleteSuggestion, normSearch,
  type Catalog, type Category, type Folder, type ListingType, type MySettings, type Role, type RolePrefs, type Suggestion,
} from '../../lib/vyaporaApi';
import { Btn, Chip, Empty, Field, Sheet, inputCls, useAsk } from './ui';

// ---------------------------------------------------------------- helpers

export const catById = (catalog: Catalog, id: string | null | undefined): Category | undefined => catalog.categories.find((c) => c.id === id);
export const typeLabel = (catalog: Catalog, t: ListingType) => catalog.listingTypes.find((x) => x.id === t)?.label || t;
export const subLabel = (catalog: Catalog, subId: string | null | undefined) => {
  if (!subId) return '';
  const c = catById(catalog, subId.split('.')[0]);
  return c?.subcategories.find((s) => s.id === subId)?.label || '';
};
export const TYPE_EMOJI: Record<ListingType, string> = { b2b: '📦', b2c: '🛍️', rental: '🔑', service: '🛠️' };

/** My visible categories for a role, pinned first, in my order. */
export function myCategories(catalog: Catalog, prefs: RolePrefs | null | undefined): Category[] {
  if (!prefs) return catalog.categories;
  const out: Category[] = [];
  for (const p of prefs.items) {
    if (!p.visible) continue;
    const c = catById(catalog, p.categoryId);
    if (c) out.push(c);
  }
  return out.length ? out : catalog.categories;
}
const isPinned = (prefs: RolePrefs | null | undefined, id: string) => !!prefs?.items.find((p) => p.categoryId === id)?.pinned;

export function LanguageSelect({ catalog, value, onChange }: { catalog: Catalog; value: string; onChange: (lang: string) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Language" className="bg-white/5 border border-white/10 rounded-full px-3 py-1.5 text-xs font-bold text-white outline-none">
      {catalog.languages.map((l) => <option key={l.id} value={l.id} className="bg-[#0f0f12]">🌐 {l.name}</option>)}
    </select>
  );
}

function matches(c: Category, needle: string) {
  if (!needle) return true;
  const n = normSearch(needle);
  const has = (v: string) => normSearch(v).includes(n);
  return has(c.label) || has(c.labelEn) || c.subcategories.some((s) => has(s.label) || has(s.labelEn));
}

// ---------------------------------------------------------------- browse all

export function CategoryBrowser({ catalog, mine, onPick, onClose, onSuggest, title = 'All categories', allowedTypes }: {
  catalog: Catalog; mine?: Category[]; onPick: (id: string) => void; onClose: () => void; onSuggest?: () => void; title?: string;
  /** only show categories that allow at least one of these listing types */
  allowedTypes?: ListingType[];
}) {
  const [q, setQ] = useState('');
  const ok = (c: Category) => matches(c, q.trim()) && (!allowedTypes || c.listingTypes.some((t) => allowedTypes.includes(t)));
  const tile = (c: Category) => (
    <button key={c.id} onClick={() => onPick(c.id)} className="min-h-11 rounded-2xl bg-white/5 border border-white/10 py-2.5 px-1 flex flex-col items-center gap-1 active:scale-95 transition">
      <span className="text-2xl">{c.emoji}</span>
      <span className="text-[10px] text-center leading-tight text-white/80">{c.label}</span>
    </button>
  );
  const mineShown = (mine || []).filter(ok);
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-2xl px-3">
        <Search className="w-4 h-4 text-white/40" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search categories (any language)" className="flex-1 bg-transparent py-2.5 text-sm outline-none" />
      </div>
      {mineShown.length > 0 && !q && (
        <div>
          <p className="text-xs font-black text-amber-300 mb-1.5">Your categories</p>
          <div className="grid grid-cols-4 gap-2">{mineShown.map(tile)}</div>
        </div>
      )}
      {catalog.groups.map((g) => {
        const cats = catalog.categories.filter((c) => c.group === g.id && ok(c));
        if (!cats.length) return null;
        return (
          <div key={g.id}>
            <p className="text-xs font-black text-white/60 mb-1.5">{g.label}</p>
            <div className="grid grid-cols-4 gap-2">{cats.map(tile)}</div>
          </div>
        );
      })}
      {q && !catalog.categories.some(ok) && <p className="text-sm text-white/50 text-center py-4">No category called "{q}".</p>}
      {onSuggest && (
        <button onClick={onSuggest} className="w-full text-xs text-amber-300 font-bold py-2">Can't find your category? Suggest one →</button>
      )}
    </Sheet>
  );
}

/** A form field: shows the chosen category; tap to choose from all (yours first). */
export function CategorySelect({ catalog, value, onChange, mine, label = 'Category', allowAll = false, compact = false }: {
  catalog: Catalog; value: string; onChange: (id: string) => void; mine?: Category[]; label?: string; allowAll?: boolean; compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const c = catById(catalog, value);
  const quick = (mine || []).slice(0, 6);
  return (
    <div>
      {!compact && <p className="text-xs text-white/60 font-bold mb-1.5">{label}</p>}
      <div className="flex flex-wrap gap-1.5">
        {allowAll && <Chip active={!value} onClick={() => onChange('')}>All</Chip>}
        {quick.filter((q) => q.id !== value).slice(0, compact ? 4 : 6).map((q) => <Chip key={q.id} active={false} onClick={() => onChange(q.id)}>{q.emoji} {q.label}</Chip>)}
        {c && <Chip active onClick={() => setOpen(true)}>{c.emoji} {c.label}</Chip>}
        <button type="button" onClick={() => setOpen(true)} className="min-h-11 px-3 py-1.5 rounded-full text-xs font-bold bg-white/10 text-amber-300 flex items-center gap-1">
          {c ? 'Change' : 'Choose category'} <ChevronRight className="w-3 h-3" />
        </button>
      </div>
      {open && <CategoryBrowser catalog={catalog} mine={mine} title={label} onClose={() => setOpen(false)} onPick={(id) => { onChange(id); setOpen(false); }} />}
    </div>
  );
}

// ---------------------------------------------------------------- first-visit setup

type Want = 'buy' | 'sell' | 'both';
export function CategorySetupSheet({ catalog, language, onLanguage, onDone, onClose }: {
  catalog: Catalog; language: string; onLanguage: (lang: string) => void; onDone: (s: MySettings) => void; onClose: () => void;
}) {
  const [want, setWant] = useState<Want>('buy');
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const roles: Role[] = want === 'both' ? ['buyer', 'seller'] : [want === 'buy' ? 'buyer' : 'seller'];
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      // picked first (in tap order), everything else hidden for me
      const items = [...picked.map((id) => ({ categoryId: id, visible: true })),
        ...catalog.categories.filter((c) => !picked.includes(c.id)).map((c) => ({ categoryId: c.id, visible: false }))];
      let s: MySettings | null = null;
      for (const r of roles) s = await saveCategoryPrefs(r, items);
      onDone(s!);
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  };
  const skip = async () => {
    setBusy(true);
    try {
      await skipCategorySetup('buyer');
      onDone(await skipCategorySetup('seller'));
    } catch { onClose(); }
  };
  return (
    <Sheet title="Make Vyapora yours" onClose={onClose}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-white/60">Category names in your language</p>
        <LanguageSelect catalog={catalog} value={language} onChange={onLanguage} />
      </div>
      <div>
        <p className="text-xs text-white/60 font-bold mb-1.5">I want to</p>
        <div className="flex gap-1.5">
          <Chip active={want === 'buy'} onClick={() => setWant('buy')}>🛒 Buy</Chip>
          <Chip active={want === 'sell'} onClick={() => setWant('sell')}>🏪 Sell</Chip>
          <Chip active={want === 'both'} onClick={() => setWant('both')}>🤝 Both</Chip>
        </div>
      </div>
      <div>
        <p className="text-xs text-white/60 font-bold mb-1.5">Quick start — I am a</p>
        <div className="flex flex-wrap gap-1.5">
          {catalog.presets.map((p) => (
            <Chip key={p.id} active={p.categoryIds.every((id) => picked.includes(id))} onClick={() => setPicked((cur) => [...cur, ...p.categoryIds.filter((id) => !cur.includes(id))])}>{p.label}</Chip>
          ))}
        </div>
      </div>
      <p className="text-xs text-white/60">Tap the categories you deal in ({picked.length} picked). You can change this any time in <b>My categories</b>.</p>
      {catalog.groups.map((g) => (
        <div key={g.id} className="pb-2">
          <p className="text-xs font-black text-white/60 mb-1.5">{g.label}</p>
          <div className="grid grid-cols-4 gap-2">
            {catalog.categories.filter((c) => c.group === g.id).map((c) => {
              const on = picked.includes(c.id);
              return (
                <button key={c.id} onClick={() => toggle(c.id)} className={`relative min-h-11 rounded-2xl border py-2.5 px-1 flex flex-col items-center gap-1 transition ${on ? 'bg-amber-400/15 border-amber-400' : 'bg-white/5 border-white/10'}`}>
                  {on && <span className="absolute top-1 right-1.5 text-[10px] text-amber-300 font-black">✓</span>}
                  <span className="text-2xl">{c.emoji}</span>
                  <span className="text-[10px] text-center leading-tight text-white/80">{c.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {error && <p className="text-xs text-amber-300 bg-amber-400/10 rounded-xl p-2">{error}</p>}
      <div className="sticky -bottom-8 -mx-5 px-5 pt-3 pb-4 bg-[#0f0f12] space-y-2">
        <Btn onClick={save} disabled={busy || picked.length === 0}>{busy ? 'Saving…' : `Show my ${picked.length || ''} categories`}</Btn>
        <Btn tone="ghost" onClick={skip} disabled={busy}>Skip — show everything</Btn>
      </div>
    </Sheet>
  );
}

// ---------------------------------------------------------------- manage my categories

export function MyCategoriesSheet({ catalog, settings, language, onLanguage, onSaved, onClose, onOpenFolders, onSuggest }: {
  catalog: Catalog; settings: MySettings; language: string; onLanguage: (lang: string) => void;
  onSaved: (s: MySettings) => void; onClose: () => void; onOpenFolders: () => void; onSuggest: () => void;
}) {
  const [role, setRole] = useState<Role>('buyer');
  const fromSettings = (r: Role) => settings[r].items.map((i) => ({ ...i }));
  const [rows, setRows] = useState(() => fromSettings('buyer'));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { setRows(fromSettings(role)); setDirty(false); }, [role, settings]); // eslint-disable-line react-hooks/exhaustive-deps
  const edit = (fn: (r: typeof rows) => typeof rows) => { setRows(fn); setDirty(true); setError(null); };
  const move = (i: number, d: -1 | 1) => edit((r) => {
    const j = i + d;
    if (j < 0 || j >= r.length) return r;
    const n = [...r];
    [n[i], n[j]] = [n[j], n[i]];
    return n;
  });
  const save = async () => {
    setBusy(true);
    try {
      // pinned first, then my order
      const ordered = [...rows.filter((r) => r.pinned && r.visible), ...rows.filter((r) => !(r.pinned && r.visible))];
      onSaved(await saveCategoryPrefs(role, ordered));
      setDirty(false);
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const reset = async () => {
    setBusy(true);
    try { onSaved(await resetCategoryPrefs(role)); } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const shown = rows.filter((r) => r.visible).length;
  const asker = useAsk();
  // VYA-B08: closing with unsaved pin / hide / move changes asks first.
  const leave = async (then: () => void) => {
    if (dirty && !(await asker.ask('Your pin, hide and order changes are not saved yet.', 'Leave without saving', 'danger', 'Leave without saving?'))) return;
    then();
  };
  const closeSafe = () => leave(onClose);
  return (
    <Sheet title="My categories" onClose={() => void closeSafe()}>
      {asker.node}
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-white/60">Only changes what <b>you</b> see.</p>
        <LanguageSelect catalog={catalog} value={language} onChange={onLanguage} />
      </div>
      <div className="flex gap-1.5">
        <Chip active={role === 'buyer'} onClick={() => setRole('buyer')}>🛒 When buying</Chip>
        <Chip active={role === 'seller'} onClick={() => setRole('seller')}>🏪 When selling</Chip>
      </div>
      <p className="text-[11px] text-white/40">
        {role === 'buyer' ? 'Shown on your Vyapora home and in your feed. Hidden ones still turn up when you search.' : 'Shown first when you add a listing. Buyers can always find every seller.'}
        {' '}{shown} shown.
      </p>
      <div className="space-y-1 pb-6">
        {rows.map((r, i) => {
          const c = catById(catalog, r.categoryId);
          if (!c) return null;
          return (
            <div key={r.categoryId} className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${r.visible ? 'bg-white/5' : 'bg-white/[0.02] opacity-50'}`}>
              <span className="text-lg w-6 text-center">{c.emoji}</span>
              <span className="flex-1 min-w-0 text-sm truncate">{c.label}</span>
              <button onClick={() => edit((x) => x.map((y, k) => (k === i ? { ...y, pinned: !y.pinned, visible: y.visible || !y.pinned } : y)))} aria-label={r.pinned ? 'Unpin' : 'Pin'} className="min-h-11 p-1.5 rounded-full min-w-11 inline-flex items-center justify-center">
                {r.pinned ? <Pin className="w-4 h-4 text-amber-300" /> : <PinOff className="w-4 h-4 text-white/55" />}
              </button>
              <button onClick={() => edit((x) => x.map((y, k) => (k === i ? { ...y, visible: !y.visible, pinned: y.visible ? false : y.pinned } : y)))} aria-label={r.visible ? 'Hide' : 'Show'} className="min-h-11 p-1.5 rounded-full min-w-11 inline-flex items-center justify-center">
                {r.visible ? <Eye className="w-4 h-4 text-white/80" /> : <EyeOff className="w-4 h-4 text-white/40" />}
              </button>
              <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="min-h-11 p-1 rounded-full disabled:opacity-20 min-w-11 inline-flex items-center justify-center"><ArrowUp className="w-4 h-4" /></button>
              <button onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label="Move down" className="min-h-11 p-1 rounded-full disabled:opacity-20 min-w-11 inline-flex items-center justify-center"><ArrowDown className="w-4 h-4" /></button>
            </div>
          );
        })}
      </div>
      {error && <p className="text-xs text-amber-300 bg-amber-400/10 rounded-xl p-2">{error}</p>}
      <div className="sticky -bottom-8 -mx-5 px-5 pt-3 pb-4 bg-[#0f0f12] space-y-2">
        <Btn onClick={save} disabled={busy || !dirty || shown === 0}>{busy ? 'Saving…' : dirty ? 'Save my categories' : 'Saved'}</Btn>
        <div className="grid grid-cols-3 gap-2">
          <Btn tone="ghost" onClick={reset} disabled={busy}>Reset</Btn>
          <Btn tone="ghost" onClick={() => void leave(onOpenFolders)}>📁 Folders</Btn>
          <Btn tone="ghost" onClick={() => void leave(onSuggest)}>💡 Suggest</Btn>
        </div>
      </div>
    </Sheet>
  );
}

// ---------------------------------------------------------------- private folders

export function FoldersSheet({ catalog, onClose, onOpenListing, onOpenCategory }: {
  catalog: Catalog; onClose: () => void; onOpenListing: (id: string) => void; onOpenCategory: (id: string) => void;
}) {
  const [folders, setFolders] = useState<Folder[] | null>(null);
  const [name, setName] = useState('');
  const [parent, setParent] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { listFolders().then(setFolders).catch((e) => { setError(e.message); setFolders([]); }); }, []);
  const run = async (fn: () => Promise<Folder[]>) => { setError(null); try { setFolders(await fn()); } catch (e: any) { setError(e.message); } };
  const create = async () => {
    if (!name.trim()) return;
    await run(async () => (await createFolder(name.trim(), parent)).folders);
    setName('');
    setParent(null);
  };
  const tops = (folders || []).filter((f) => !f.parentId);
  const asker = useAsk();
  const folderBox = (f: Folder, depth: number) => (
    <div key={f.id} className={`rounded-2xl border border-white/10 p-3 space-y-2 ${depth ? 'ml-4 bg-white/[0.02]' : 'bg-white/5'}`}>
      <div className="flex items-center gap-2">
        <span className="flex-1 font-bold text-sm truncate">📁 {f.name}</span>
        <button onClick={async () => { const n = await asker.askText('Rename folder', f.name); if (n && n !== f.name) void run(() => renameFolder(f.id, n)); }} aria-label="Rename" className="min-h-11 p-1 min-w-11 inline-flex items-center justify-center"><Pencil className="w-3.5 h-3.5 text-white/50" /></button>
        <button onClick={async () => { if (await asker.ask(`Listings stay on Vyapora. Only your folder "${f.name}" goes.`, 'Delete folder', 'danger', 'Delete this folder?')) void run(() => deleteFolder(f.id)); }} aria-label="Delete folder" className="min-h-11 p-1 min-w-11 inline-flex items-center justify-center"><Trash2 className="w-3.5 h-3.5 text-red-300" /></button>
      </div>
      {f.items.length === 0 && <p className="text-[11px] text-white/40">Empty. Add categories below, or save listings here from any listing page.</p>}
      <div className="flex flex-wrap gap-1.5">
        {f.items.filter((i) => i.type === 'category').map((i) => {
          const c = catById(catalog, i.id);
          return (
            <span key={i.id} className="flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full bg-white/10 text-xs">
              <button onClick={() => onOpenCategory(i.id)}>{c?.emoji} {c?.label || i.id}</button>
              <button onClick={() => void run(() => removeFromFolder(f.id, 'category', i.id))} aria-label="Remove" className="min-h-11 px-1 text-white/40">✕</button>
            </span>
          );
        })}
      </div>
      {f.items.filter((i) => i.type === 'listing').map((i) => i.type === 'listing' && (
        <div key={i.id} className="flex items-center gap-2">
          <button onClick={() => i.available && onOpenListing(i.id)} className="min-h-11 flex-1 min-w-0 flex items-center gap-2 text-left">
            {i.photo ? <img src={i.photo} alt="" className="w-9 h-9 rounded-lg object-cover" /> : <span className="w-9 h-9 rounded-lg bg-white/5 flex items-center justify-center">📦</span>}
            <span className={`text-xs truncate ${i.available ? '' : 'text-white/40 line-through'}`}>{i.title}</span>
          </button>
          <button onClick={() => void run(() => removeFromFolder(f.id, 'listing', i.id))} aria-label="Remove" className="min-h-11 px-1 text-white/40 text-xs">✕</button>
        </div>
      ))}
      <button onClick={() => setAdding(f.id)} className="min-h-11 text-[11px] text-amber-300 font-bold">+ Add a category</button>
      {depth === 0 && (folders || []).filter((s) => s.parentId === f.id).map((s) => folderBox(s, 1))}
    </div>
  );
  return (
    <Sheet title="My folders" onClose={onClose}>
      {asker.node}
      <p className="text-xs text-white/60">Private folders like “My Farm” or “Shop supplies”. Only you can see them.</p>
      <div className="space-y-2">
        <div className="flex gap-2">
          <input value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} placeholder={parent ? 'Sub-folder name' : 'New folder name'} className={inputCls} />
          <button onClick={create} disabled={!name.trim()} className="min-h-11 px-3 rounded-xl bg-amber-400 text-black disabled:opacity-40" aria-label="Create folder"><FolderPlus className="w-4 h-4" /></button>
        </div>
        {tops.length > 0 && (
          <select value={parent || ''} onChange={(e) => setParent(e.target.value || null)} className={inputCls}>
            <option value="">New top-level folder</option>
            {tops.map((t) => <option key={t.id} value={t.id}>Inside “{t.name}”</option>)}
          </select>
        )}
      </div>
      {error && <p className="text-xs text-amber-300 bg-amber-400/10 rounded-xl p-2">{error}</p>}
      {!folders ? <Loader2 className="w-5 h-5 animate-spin mx-auto text-amber-300" /> : tops.length === 0
        ? <Empty emoji="📁" title="No folders yet" text="Make one to keep categories and listings you care about together." />
        : <div className="space-y-2">{tops.map((f) => folderBox(f, 0))}</div>}
      {adding && (
        <CategoryBrowser catalog={catalog} title="Add a category to the folder" onClose={() => setAdding(null)}
          onPick={(id) => { const fid = adding; setAdding(null); void run(() => addToFolder(fid, 'category', id)); }} />
      )}
    </Sheet>
  );
}

export function SaveToFolderSheet({ listingId, onClose }: { listingId: string; onClose: () => void }) {
  const [folders, setFolders] = useState<Folder[] | null>(null);
  const [name, setName] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { listFolders().then(setFolders).catch((e) => { setMsg(e.message); setFolders([]); }); }, []);
  const inFolder = (f: Folder) => f.items.some((i) => i.type === 'listing' && i.id === listingId);
  const toggle = async (f: Folder) => {
    try { setFolders(inFolder(f) ? await removeFromFolder(f.id, 'listing', listingId) : await addToFolder(f.id, 'listing', listingId)); setMsg(null); }
    catch (e: any) { setMsg(e.message); }
  };
  // VYA-B24: an existing folder with the same name is reused, and if saving
  // into a new folder fails the folder still shows, so a retry doesn't make a
  // second one.
  const [busy, setBusy] = useState(false);
  const create = async () => {
    const n = name.trim();
    if (!n || busy) return;
    setBusy(true);
    setMsg(null);
    let fid = (folders || []).find((f) => f.name.toLowerCase() === n.toLowerCase())?.id ?? null;
    try {
      if (!fid) {
        const r = await createFolder(n);
        fid = r.id;
        setFolders(r.folders);
      }
      setName('');
      setFolders(await addToFolder(fid, 'listing', listingId));
    } catch (e: any) {
      setMsg(fid ? `Folder "${n}" is ready, but saving into it failed: ${e.message} Tap the folder to try again.` : e.message);
      listFolders().then(setFolders).catch(() => {});
    } finally { setBusy(false); }
  };
  return (
    <Sheet title="Save to folder" onClose={onClose}>
      {!folders ? <Loader2 className="w-5 h-5 animate-spin mx-auto text-amber-300" /> : (
        <div className="space-y-1.5">
          {folders.map((f) => (
            <button key={f.id} onClick={() => void toggle(f)} className={`w-full flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-left ${inFolder(f) ? 'bg-amber-400/15 border border-amber-400' : 'bg-white/5'}`}>
              <span className="flex-1 truncate">{f.parentId ? '↳ ' : ''}📁 {f.name}</span>
              {inFolder(f) && <span className="text-amber-300 text-xs font-black">✓ Saved</span>}
            </button>
          ))}
          {folders.length === 0 && <p className="text-xs text-white/50">No folders yet — make one:</p>}
        </div>
      )}
      <div className="flex gap-2">
        <input value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} placeholder="New folder, e.g. My Farm" className={inputCls} />
        <button onClick={create} disabled={!name.trim() || busy} className="min-h-11 px-3 rounded-xl bg-amber-400 text-black text-sm font-black disabled:opacity-40">{busy ? '…' : 'Add'}</button>
      </div>
      {msg && <p className="text-xs text-amber-300">{msg}</p>}
    </Sheet>
  );
}

// ---------------------------------------------------------------- suggest a category

export function SuggestCategorySheet({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [list, setList] = useState<Suggestion[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { mySuggestions().then(setList).catch(() => {}); }, []);
  const send = async () => {
    setBusy(true);
    setMsg(null);
    try {
      setList(await suggestCategory(name.trim(), note.trim()));
      setName('');
      setNote('');
      setMsg('Thanks! Our team will review it. Approved categories appear for everyone.');
    } catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  };
  const statusText = useMemo(() => ({ pending: '⏳ Waiting for review', accepted: '✅ Added', declined: '— Not added' }), []);
  return (
    <Sheet title="Suggest a category" onClose={onClose}>
      <p className="text-xs text-white/60">Missing something? Tell us. New categories are checked by our team before anyone sees them.</p>
      <Field label="Category name"><input value={name} onChange={(e) => setName(e.target.value.slice(0, 60))} placeholder="e.g. Bee keeping & honey" className={inputCls} /></Field>
      <Field label="Why (optional)"><textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 300))} rows={2} className={`${inputCls} resize-none`} /></Field>
      <Btn onClick={send} disabled={busy || name.trim().length < 3}>{busy ? 'Sending…' : 'Send suggestion'}</Btn>
      {msg && <p className="text-xs text-amber-300">{msg}</p>}
      {list.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-bold text-white/60">Your suggestions</p>
          {list.map((s) => (
            <div key={s.id} className="text-xs text-white/70 flex items-center justify-between gap-2">
              <span className="truncate flex-1">{s.name}</span>
              <span className="shrink-0 text-white/40">{statusText[s.status]}</span>
              {s.status === 'pending' && (
                <button onClick={() => { deleteSuggestion(s.id).then(setList).catch((e) => setMsg(e.message)); }} aria-label={`Take back suggestion ${s.name}`} className="min-h-11 min-w-11 inline-flex items-center justify-center text-white/40"><Trash2 className="w-3.5 h-3.5" /></button>
              )}
            </div>
          ))}
        </div>
      )}
    </Sheet>
  );
}

export { isPinned };
