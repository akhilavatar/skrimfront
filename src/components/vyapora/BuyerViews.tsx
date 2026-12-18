import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, MessageCircle, Users, Flag, CalendarDays, MapPin, BadgeCheck } from 'lucide-react';
import {
  listRequirements, createRequirement, closeRequirement, listQuotesFor, sendQuote, respondQuote,
  listGroupBuys, createGroupBuy, joinGroupBuy, setGroupBuyStatus, toPaise, rupees, qtyText, numInput, VyaporaApiError,
  type Catalog, type Requirement, type Quote, type GroupBuy, type Shop,
} from '../../lib/vyaporaApi';
import { Sheet, Field, inputCls, Chip, Btn, Empty, SafetyTips, ReportSheet, Stars, useAsk } from './ui';
import { catLabel } from './ListingViews';
import { CategorySelect } from './CategoryViews';
import { LocationFields } from '../location/LocationFields';
import {
  cacheKey, readListCache, writeListCache, clearListCache, guessCategory, daysFromNow,
  loadVyaporaDraft, saveVyaporaDraft, clearVyaporaDraft, draftHasContent, savedAgo, type VyaporaDraft,
} from '../../lib/vyapora/round10';

/** Improvements round 10 (VYA-I12): "Resume your draft" banner for a form. */
export function ResumeDraftBanner({ draft, onResume, onDiscard }: { draft: VyaporaDraft<unknown>; onResume: () => void; onDiscard: () => void }) {
  return (
    <div className="rounded-2xl bg-amber-400/10 border border-amber-400/40 p-3 flex items-center gap-2" role="status">
      <p className="text-xs text-amber-100 flex-1">You have an unfinished draft from {savedAgo(draft.savedAt)}.</p>
      <button onClick={onDiscard} className="min-h-11 px-3 text-xs font-bold text-white/60">Start fresh</button>
      <button onClick={onResume} className="min-h-11 px-3 rounded-xl bg-amber-400 text-black text-xs font-black">Resume</button>
    </div>
  );
}

// VYA-B25: dates are plain calendar days. Use the phone's own date for "today"
// (not UTC, which is still yesterday before 5:30 am in India), and read a
// "2026-12-15" date as that day, not as midnight UTC.
const pad = (n: number) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const dateText = (d: string | null) => {
  if (!d) return '';
  const [y, m, day] = d.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

function CategoryPicker({ catalog, value, onChange }: { catalog: Catalog; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <CategorySelect catalog={catalog} value={value} onChange={onChange} />
    </div>
  );
}
function UnitPicker({ catalog, value, onChange }: { catalog: Catalog; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <p className="text-xs text-white/60 font-bold mb-1.5">Unit</p>
      <div className="flex flex-wrap gap-1.5">{catalog.units.map((u) => <Chip key={u.id} active={value === u.id} onClick={() => onChange(u.id)}>{u.label}</Chip>)}</div>
    </div>
  );
}

function RequirementForm({ catalog, area, onClose, onDone }: { catalog: Catalog; area: { state: string; district: string }; onClose: () => void; onDone: () => void }) {
  const blank = { category: '', title: '', details: '', quantity: '', unit: 'kg', target: '', neededBy: '', state: area.state, district: area.district };
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Improvements round 10 (VYA-I12): the form saves itself as you type.
  const [draft, setDraft] = useState(() => loadVyaporaDraft<typeof blank>('need'));
  const DRAFT_KEYS = ['title', 'details', 'quantity', 'target'];
  useEffect(() => {
    if (draft) return; // don't overwrite an older draft until they choose
    if (draftHasContent(f, DRAFT_KEYS)) saveVyaporaDraft('need', f);
  }, [f, draft]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await createRequirement({ category: f.category, title: f.title.trim(), details: f.details, quantity: Number(f.quantity), unit: f.unit, targetPricePaise: toPaise(f.target), neededBy: f.neededBy || null, state: f.state.trim(), district: f.district.trim() });
      clearVyaporaDraft('need');
      clearListCache();
      onDone();
      onClose();
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  };
  return (
    <Sheet title="Post what you need" onClose={onClose}>
      <p className="text-xs text-white/60">Sellers who sell this in your district get notified and send you quotes in chat.</p>
      {draft && (
        <ResumeDraftBanner draft={draft}
          onResume={() => { setF({ ...blank, ...draft.form }); setDraft(null); }}
          onDiscard={() => { clearVyaporaDraft('need'); setDraft(null); }} />
      )}
      <CategoryPicker catalog={catalog} value={f.category} onChange={(category) => setF({ ...f, category })} />
      <Field label="What do you need?"><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value.slice(0, 100) })} placeholder="e.g. Tomatoes, Grade A, weekly supply" className={inputCls} /></Field>
      <UnitPicker catalog={catalog} value={f.unit} onChange={(unit) => setF({ ...f, unit })} />
      <div className="grid grid-cols-2 gap-2">
        <Field label={`Quantity (${f.unit})`}><input value={f.quantity} onChange={(e) => setF({ ...f, quantity: numInput(e.target.value, f.quantity) })} inputMode="decimal" className={inputCls} /></Field>
        <Field label={`Your price ₹/${f.unit}`} hint="Optional"><input value={f.target} onChange={(e) => setF({ ...f, target: numInput(e.target.value, f.target) })} inputMode="decimal" className={inputCls} /></Field>
      </div>
      <LocationFields inputClassName={inputCls} showVillage={false} showPincode={false}
        value={{ district: f.district, state: f.state }}
        onChange={(v) => setF((p) => ({ ...p, district: v.district, state: v.state }))} />
      <Field label="Needed by (optional)"><input type="date" min={today()} value={f.neededBy} onChange={(e) => setF({ ...f, neededBy: e.target.value })} className={inputCls} /></Field>
      <Field label="Details (optional)"><textarea value={f.details} onChange={(e) => setF({ ...f, details: e.target.value.slice(0, 1000) })} rows={2} placeholder="Quality, delivery place, packing…" className={`${inputCls} resize-none`} /></Field>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <Btn onClick={save} disabled={busy || !f.category || f.title.trim().length < 3 || !(Number(f.quantity) > 0)}>{busy ? 'Posting…' : 'Post requirement'}</Btn>
    </Sheet>
  );
}

function QuoteForm({ req, onClose, onSent }: { req: Requirement; onClose: () => void; onSent: (conversationId: string, text: string) => void }) {
  const [price, setPrice] = useState(req.myQuote ? String(req.myQuote.pricePaise / 100) : '');
  const [quantity, setQuantity] = useState(String(req.quantity));
  const [message, setMessage] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await sendQuote(req.id, { pricePaise: toPaise(price) || 0, quantity: Number(quantity), message, validUntil: validUntil || null });
      // Medium round 12 (JRN-B35): the quote goes into the chat too.
      const lines = [
        `${req.myQuote ? 'Updated quote' : 'Quote'} for ${req.title}: ${rupees(toPaise(price) || 0)}/${req.unit}`,
        `I can supply ${qtyText(Number(quantity), req.unit)}`,
        ...(validUntil ? [`Price valid till ${dateText(validUntil)}`] : []),
        ...(message.trim() ? [message.trim()] : []),
      ];
      onSent(r.conversationId, lines.join('\n'));
    } catch (e: any) {
      setError(e instanceof VyaporaApiError && e.code === 'NO_SHOP' ? "Open your free shop first (My shop tab) — then you can send quotes." : e.message);
      setBusy(false);
    }
  };
  return (
    <Sheet title="Send a quote" onClose={onClose}>
      <div className="rounded-2xl bg-white/5 p-3 text-xs space-y-0.5">
        <p className="font-bold text-sm">{req.title}</p>
        <p>Needs <b>{qtyText(req.quantity, req.unit)}</b>{req.district ? ` in ${req.district}` : ''}{req.neededBy ? ` by ${dateText(req.neededBy)}` : ''}</p>
        {req.targetPricePaise != null && <p>Buyer's price: {rupees(req.targetPricePaise)}/{req.unit}</p>}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label={`Your price ₹/${req.unit}`}><input value={price} onChange={(e) => setPrice(numInput(e.target.value, price))} inputMode="decimal" className={inputCls} /></Field>
        <Field label={`You can supply (${req.unit})`}><input value={quantity} onChange={(e) => setQuantity(numInput(e.target.value, quantity))} inputMode="decimal" className={inputCls} /></Field>
      </div>
      <Field label="Price valid till (optional)"><input type="date" min={today()} value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className={inputCls} /></Field>
      <Field label="Message (optional)"><textarea value={message} onChange={(e) => setMessage(e.target.value.slice(0, 1000))} rows={2} placeholder="Quality, delivery, payment terms…" className={`${inputCls} resize-none`} /></Field>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <Btn onClick={send} disabled={busy || !(toPaise(price)! > 0) || !(Number(quantity) > 0)}>{busy ? 'Sending…' : req.myQuote ? 'Update quote' : 'Send quote'}</Btn>
    </Sheet>
  );
}

function QuotesSheet({ req, catalog, onClose, onOpenShop }: { req: Requirement; catalog: Catalog; onClose: () => void; onOpenShop: (shopId: string) => void }) {
  const navigate = useNavigate();
  const [quotes, setQuotes] = useState<Quote[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const asker = useAsk();
  // VYA-B06/B20: answering a quote can fail; say so. Accepting closes the request.
  const answer = async (q: Quote, action: 'accepted' | 'declined') => {
    if (action === 'accepted' && !(await asker.ask('This closes your request and politely declines the other quotes.', 'Accept quote', 'primary', `Accept ${q.shop?.name || 'this seller'}'s quote?`))) return;
    setBusy(true);
    setError(null);
    try { await respondQuote(q.id, action); await load(); }
    catch (e: any) { setError(e instanceof VyaporaApiError ? e.message : "Couldn't save your answer. Try again."); }
    finally { setBusy(false); }
  };
  const load = () => listQuotesFor(req.id).then(setQuotes).catch((e) => setError(e.message));
  useEffect(() => { void load(); }, [req.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet title={`Quotes · ${req.title}`} onClose={onClose}>
      {asker.node}
      <SafetyTips tips={catalog.safetyTips} compact />
      {error && <p className="text-xs text-red-400">{error}</p>}
      {!quotes ? <Loader2 className="w-6 h-6 animate-spin mx-auto my-8 text-amber-300" /> : quotes.length === 0 ? (
        <Empty emoji="⏳" title="No quotes yet" text="Sellers nearby have been told. Quotes will show here and in your chats." />
      ) : quotes.map((q) => (
        <div key={q.id} className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-1.5 text-xs">
          <div className="flex items-start justify-between gap-2">
            <button onClick={() => q.shop && onOpenShop(q.shop.shopId)} className="min-h-11 text-left min-w-0">
              <p className="font-black text-sm truncate flex items-center gap-1">{q.shop?.name}{q.shop?.verified && <BadgeCheck className="w-4 h-4 text-neon-blue" />}</p>
              <p className="text-white/50"><Stars value={q.shop?.rating ?? null} /> · {q.shop?.district || q.shop?.state}</p>
            </button>
            <p className="text-lg font-black text-amber-300 shrink-0">{rupees(q.pricePaise)}<span className="text-xs text-white/50">/{q.unit}</span></p>
          </div>
          <p>Can supply {qtyText(q.quantity, q.unit)}{q.validUntil ? ` · price valid till ${dateText(q.validUntil)}` : ''}</p>
          {q.message && <p className="text-white/70">“{q.message}”</p>}
          <div className="flex gap-2 pt-1">
            <button onClick={() => navigate(`/chat/${q.conversationId}`)} className="min-h-11 px-3 py-1.5 rounded-lg bg-amber-400 text-black font-bold flex items-center gap-1"><MessageCircle className="w-3.5 h-3.5" /> Chat</button>
            {q.status === 'sent' ? (
              <>
                <button disabled={busy || req.status !== 'open'} onClick={() => answer(q, 'accepted')} className="min-h-11 px-3 py-1.5 rounded-lg bg-green-500/20 text-green-300 font-bold disabled:opacity-40">Accept</button>
                <button disabled={busy || req.status !== 'open'} onClick={() => answer(q, 'declined')} className="min-h-11 px-3 py-1.5 rounded-lg bg-white/10 font-bold disabled:opacity-40">Decline</button>
              </>
            ) : <span className={`px-2 py-1.5 font-bold ${q.status === 'accepted' ? 'text-green-400' : 'text-white/40'}`}>{q.status === 'accepted' ? '✅ Accepted' : q.status === 'withdrawn' ? 'Withdrawn by seller' : 'Declined'}</span>}
          </div>
        </div>
      ))}
      <p className="text-[11px] text-white/40">Accepting a quote tells the seller you want to go ahead, closes your request and declines the other quotes. Agree on delivery and payment in chat — Vyapora doesn't take payments.</p>
    </Sheet>
  );
}

export function RequirementsTab({ catalog, area, shop, onOpenShop }: { catalog: Catalog; area: { state: string; district: string }; shop: Shop | null; onOpenShop: (shopId: string) => void }) {
  const navigate = useNavigate();
  const asker = useAsk();
  const [mine, setMine] = useState(false);
  const [category, setCategory] = useState('');
  const [nearOnly, setNearOnly] = useState(!!area.district);
  const [items, setItems] = useState<Requirement[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const [quoting, setQuoting] = useState<Requirement | null>(null);
  const [viewing, setViewing] = useState<Requirement | null>(null);
  const [reporting, setReporting] = useState<Requirement | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const load = async (fresh = false) => {
    const params = { mine, category: category || undefined, district: !mine && nearOnly ? area.district : undefined };
    const key = cacheKey({ list: 'requirements', ...params });
    const hit = fresh ? null : readListCache<Requirement[]>(key);
    if (hit) { setItems(hit); setError(null); return; }
    setItems(null);
    setError(null);
    try {
      const r = await listRequirements(params);
      writeListCache(key, r);
      setItems(r);
    } catch (e: any) {
      setError(e.message);
      setItems([]);
    }
  };
  useEffect(() => { void load(); }, [mine, category, nearOnly, area.district]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-3">
      {asker.node}
      <div className="rounded-2xl bg-gradient-to-r from-amber-400/15 to-orange-500/10 border border-amber-400/20 p-3 flex items-center gap-3">
        <p className="text-xs text-white/80 flex-1">Need something in bulk? Post it once — sellers near you send quotes.</p>
        <button onClick={() => setPosting(true)} className="min-h-11 px-3 py-2 rounded-xl bg-amber-400 text-black text-xs font-black shrink-0">Post a need</button>
      </div>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        <Chip active={!mine} onClick={() => setMine(false)}>Buyer requests</Chip>
        <Chip active={mine} onClick={() => setMine(true)}>My requests</Chip>
        {!mine && area.district && <Chip active={nearOnly} onClick={() => setNearOnly(!nearOnly)}>📍 {area.district} only</Chip>}
      </div>
      {!mine && (
        <CategorySelect catalog={catalog} value={category} onChange={setCategory} allowAll compact />
      )}
      {notice && <p className="text-xs text-amber-300">{notice}</p>}
      {error && <p className="text-xs text-red-400">{error}</p>}
      {!items ? <Loader2 className="w-6 h-6 animate-spin mx-auto my-10 text-amber-300" /> : items.length === 0 ? (
        mine ? <Empty emoji="📝" title="You haven't posted any needs" text="Post what you want to buy and let sellers come to you." />
          : <Empty emoji="🌾" title="No buyer requests here yet" text={nearOnly ? 'Try turning off the district filter to see all of India.' : 'Check back soon.'} />
      ) : items.map((r) => (
        <div key={r.id} className="rounded-2xl glass-panel border border-white/10 p-3 space-y-1.5">
          <div className="flex justify-between gap-2">
            <p className="font-black text-sm">{r.title}</p>
            {r.status !== 'open' && <span className="text-[10px] font-bold text-white/40 shrink-0">{r.status === 'hidden' ? 'Under review' : 'Closed'}</span>}
          </div>
          <p className="text-[11px] text-white/50">{catLabel(catalog, r.category)}</p>
          <p className="text-sm">Needs <b className="text-amber-300">{qtyText(r.quantity, r.unit)}</b>{r.targetPricePaise != null && <> · around <b>{rupees(r.targetPricePaise)}/{r.unit}</b></>}</p>
          <p className="text-[11px] text-white/50 flex flex-wrap gap-x-3">
            {(r.district || r.state) && <span className="flex items-center gap-0.5"><MapPin className="w-3 h-3" />{[r.district, r.state].filter(Boolean).join(', ')}</span>}
            {r.neededBy && <span className="flex items-center gap-0.5"><CalendarDays className="w-3 h-3" />by {dateText(r.neededBy)}</span>}
            {!r.isMine && r.buyer && <span>· {r.buyer.name}</span>}
          </p>
          {r.details && <p className="text-xs text-white/70">{r.details}</p>}
          <div className="flex gap-2 pt-1 text-xs">
            {r.isMine ? (
              <>
                <button onClick={() => setViewing(r)} className="min-h-11 px-3 py-2 rounded-lg bg-amber-400 text-black font-bold">See quotes ({r.quoteCount})</button>
                {r.status === 'open' && <button onClick={async () => {
                  const warn = r.quoteCount > 0 ? `Sellers can no longer send quotes, and the ${r.quoteCount === 1 ? 'quote you have' : `${r.quoteCount} quotes you have`} will be closed.` : 'Sellers can no longer send quotes for it.';
                  if (!(await asker.ask(warn, 'Close request', 'danger', 'Close this request?'))) return;
                  try { await closeRequirement(r.id); setNotice('Request closed.'); clearListCache(); void load(true); }
                  catch (e: any) { setNotice(e instanceof VyaporaApiError ? e.message : "Couldn't close it. Try again."); }
                }} className="min-h-11 px-3 py-2 rounded-lg bg-white/10 font-bold">Close</button>}
              </>
            ) : (
              <>
                <button onClick={() => setQuoting(r)} className="min-h-11 px-3 py-2 rounded-lg bg-amber-400 text-black font-bold">{r.myQuote ? `Your quote: ${rupees(r.myQuote.pricePaise)}` : 'Send quote'}</button>
                <span className="px-1 py-2 text-white/40">{r.quoteCount} quote{r.quoteCount === 1 ? '' : 's'}</span>
                <button onClick={() => setReporting(r)} className="min-h-11 ml-auto px-2 py-2 text-white/40" aria-label="Report"><Flag className="w-4 h-4" /></button>
              </>
            )}
          </div>
        </div>
      ))}
      {posting && <RequirementForm catalog={catalog} area={area} onClose={() => setPosting(false)} onDone={() => { setMine(true); setNotice('Posted! Sellers nearby have been told.'); clearListCache(); void load(true); }} />}
      {quoting && (shop ? (
        <QuoteForm req={quoting} onClose={() => setQuoting(null)} onSent={(c, text) => navigate(`/chat/${c}`, { state: { autoSendMessage: text } })} />
      ) : (
        <Sheet title="Open your shop first" onClose={() => setQuoting(null)}>
          <p className="text-sm text-white/70">To send quotes, open your free shop in the <b>My shop</b> tab. It takes a minute.</p>
          <Btn onClick={() => { setQuoting(null); navigate('/vyapora?tab=shop', { replace: true }); }}>Open my shop</Btn>
        </Sheet>
      ))}
      {viewing && <QuotesSheet req={viewing} catalog={catalog} onClose={() => { setViewing(null); clearListCache(); void load(true); }} onOpenShop={onOpenShop} />}
      {reporting && <ReportSheet catalog={catalog} target={{ requirementId: reporting.id }} name="this request" onClose={() => setReporting(null)} onDone={(_b, already) => { setReporting(null); setNotice(already ? 'You already reported this. Our team will check it.' : 'Thanks — our team will check it.'); clearListCache(); void load(true); }} />}
    </div>
  );
}

function GroupBuyForm({ catalog, area, onClose, onDone }: { catalog: Catalog; area: { state: string; district: string }; onClose: () => void; onDone: () => void }) {
  // Improvements round 10 (VYA-I04): three boxes first; category, unit, join-by
  // date (a week from today), place and details sit under "More options".
  const [f, setF] = useState({ category: '', title: '', details: '', unit: 'kg', target: '', mine: '', deadline: daysFromNow(7), state: area.state, district: area.district });
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const setTitle = (title: string) => setF((p) => ({ ...p, title, category: categoryTouched ? p.category : guessCategory(title, catalog.categories) }));
  const save = async () => {
    if (!f.category) { setShowMore(true); setError('Pick a category so the right sellers see it.'); return; }
    setBusy(true);
    setError(null);
    try {
      await createGroupBuy({ category: f.category, title: f.title.trim(), details: f.details, unit: f.unit, targetQty: Number(f.target), myQty: Number(f.mine), deadline: f.deadline, state: f.state.trim(), district: f.district.trim() });
      clearListCache();
      onDone();
      onClose();
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  };
  return (
    <Sheet title="Start a group buy" onClose={onClose}>
      <p className="text-xs text-white/60">Team up with nearby shops or farmers to buy a bigger quantity together and ask suppliers for a bulk price.</p>
      <Field label="What are you buying together?"><input value={f.title} onChange={(e) => setTitle(e.target.value.slice(0, 100))} placeholder="e.g. Sunflower oil 15 L tins" className={inputCls} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label={`Group target (${f.unit})`}><input value={f.target} onChange={(e) => setF({ ...f, target: numInput(e.target.value, f.target) })} inputMode="decimal" className={inputCls} /></Field>
        <Field label={`I need (${f.unit})`}><input value={f.mine} onChange={(e) => setF({ ...f, mine: numInput(e.target.value, f.mine) })} inputMode="decimal" className={inputCls} /></Field>
      </div>
      <button type="button" onClick={() => setShowMore(!showMore)} aria-expanded={showMore} className="min-h-11 text-xs font-bold text-amber-300 text-left">
        {showMore ? 'Fewer options ▴' : `More options ▾${f.category ? ` · ${catLabel(catalog, f.category)}` : ''} · ${f.unit} · join by ${dateText(f.deadline)}`}
      </button>
      {showMore && (
        <div className="space-y-3">
          <CategoryPicker catalog={catalog} value={f.category} onChange={(category) => { setCategoryTouched(true); setF({ ...f, category }); }} />
          <UnitPicker catalog={catalog} value={f.unit} onChange={(unit) => setF({ ...f, unit })} />
          <Field label="Join by"><input type="date" min={today()} value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} className={inputCls} /></Field>
          <LocationFields inputClassName={inputCls} showVillage={false} showPincode={false}
            value={{ district: f.district, state: f.state }}
            onChange={(v) => setF((p) => ({ ...p, district: v.district, state: v.state }))} />
          <Field label="Details (optional)"><textarea value={f.details} onChange={(e) => setF({ ...f, details: e.target.value.slice(0, 1000) })} rows={2} placeholder="Brand, where to collect, supplier you're talking to…" className={`${inputCls} resize-none`} /></Field>
        </div>
      )}
      <p className="text-[11px] text-white/40">Discounts are only real once a supplier confirms the price. Vyapora doesn't collect money for group buys.</p>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <Btn onClick={save} disabled={busy || f.title.trim().length < 3 || !(Number(f.target) > 0) || !(Number(f.mine) > 0) || !f.deadline}>{busy ? 'Starting…' : 'Start group buy'}</Btn>
    </Sheet>
  );
}

function GroupCard({ g, catalog, onChanged }: { g: GroupBuy; catalog: Catalog; onChanged: (g: GroupBuy) => void }) {
  const [qty, setQty] = useState(g.myQty != null ? String(g.myQty) : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pct = Math.min(100, Math.round((g.totalQty / g.targetQty) * 100));
  // VYA-B26: ask before closing, cancelling or leaving; on an error (like the
  // group being full) show why and put the box back to what was saved.
  const asker = useAsk();
  const act = async (fn: () => Promise<GroupBuy>, confirmText?: string) => {
    if (confirmText && !(await asker.ask(confirmText, 'Yes', 'danger', 'Please confirm'))) return;
    setBusy(true);
    setError(null);
    try { const n = await fn(); onChanged(n); setQty(n.myQty != null ? String(n.myQty) : ''); }
    catch (e: any) { setError(e instanceof VyaporaApiError ? e.message : "Couldn't save. Try again."); setQty(g.myQty != null ? String(g.myQty) : ''); }
    finally { setBusy(false); }
  };
  const statusLabel = g.status === 'cancelled' ? 'Cancelled' : g.status === 'expired' ? 'Join date passed' : 'Closed';
  return (
    <div className="rounded-2xl glass-panel border border-white/10 p-3 space-y-2">
      {asker.node}
      <div className="flex justify-between gap-2">
        <div className="min-w-0">
          <p className="font-black text-sm">{g.title}</p>
          <p className="text-[11px] text-white/50">{catLabel(catalog, g.category)} · by {g.organizer.name}</p>
        </div>
        {g.status !== 'open' && <span className="text-[10px] font-bold text-white/40 shrink-0">{statusLabel}</span>}
      </div>
      <div>
        <div className="h-2.5 rounded-full bg-white/10 overflow-hidden"><div className={`h-full ${g.reached ? 'bg-green-400' : 'bg-amber-400'}`} style={{ width: `${pct}%` }} /></div>
        <p className="text-[11px] mt-1">{qtyText(g.totalQty, g.unit)} of {qtyText(g.targetQty, g.unit)} · {g.memberCount} joined {g.reached && <b className="text-green-400">· Target reached!</b>}</p>
      </div>
      <p className="text-[11px] text-white/50 flex flex-wrap gap-x-3">
        {g.district && <span className="flex items-center gap-0.5"><MapPin className="w-3 h-3" />{g.district}</span>}
        <span className="flex items-center gap-0.5"><CalendarDays className="w-3 h-3" />Join by {dateText(g.deadline)}</span>
      </p>
      {g.details && <p className="text-xs text-white/70">{g.details}</p>}
      {g.members && (
        <div className="rounded-xl bg-white/5 p-2 text-[11px] space-y-0.5">
          <p className="font-bold flex items-center gap-1"><Users className="w-3.5 h-3.5" /> Members (only you see this)</p>
          {g.members.map((m, i) => <p key={i}>{m.name}{m.isMe ? ' (you)' : ''}: {qtyText(m.quantity, g.unit)}</p>)}
        </div>
      )}
      {g.status === 'open' && (
        <div className="flex gap-2 items-center">
          <input value={qty} onChange={(e) => setQty(numInput(e.target.value, qty))} inputMode="decimal" placeholder={`My ${g.unit}`} className={`${inputCls} flex-1 min-w-0 py-2`} />
          <button disabled={busy || !(Number(qty) > 0)} onClick={() => act(() => joinGroupBuy(g.id, Number(qty)))} className="min-h-11 px-3 py-2 rounded-lg bg-amber-400 text-black text-xs font-black disabled:opacity-40">
            {g.myQty != null ? 'Update' : 'Join'}
          </button>
          {g.myQty != null && !g.isOrganizer && <button disabled={busy} onClick={() => act(() => joinGroupBuy(g.id, 0), 'Leave this group buy?')} className="min-h-11 px-3 py-2 rounded-lg bg-white/10 text-xs font-bold">Leave</button>}
          {g.isOrganizer && <OrganizerButtons busy={busy} g={g} act={act} />}
        </div>
      )}
      {g.status === 'expired' && g.isOrganizer && <div className="flex gap-2"><OrganizerButtons busy={busy} g={g} act={act} /></div>}
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}

function OrganizerButtons({ busy, g, act }: { busy: boolean; g: GroupBuy; act: (fn: () => Promise<GroupBuy>, confirmText?: string) => void }) {
  return (
    <>
      <button disabled={busy} onClick={() => act(() => setGroupBuyStatus(g.id, 'closed'), 'Close this group buy? No one else can join, and members are told.')} className="min-h-11 px-3 py-2 rounded-lg bg-white/10 text-xs font-bold">Close</button>
      <button disabled={busy} onClick={() => act(() => setGroupBuyStatus(g.id, 'cancelled'), 'Cancel this group buy? Members are told it is off.')} className="min-h-11 px-3 py-2 rounded-lg bg-red-500/15 text-red-400 text-xs font-bold">Cancel</button>
    </>
  );
}

export function GroupBuysTab({ catalog, area }: { catalog: Catalog; area: { state: string; district: string } }) {
  const [mine, setMine] = useState(false);
  const [items, setItems] = useState<GroupBuy[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // VYA-B15: open group buys follow the chosen area, like requirements do.
  // Improvements round 10 (VYA-I04): "Near me" is on by default, and works
  // with just a state when no district is set.
  const hasArea = !!(area.district || area.state);
  const [nearOnly, setNearOnly] = useState(hasArea);
  useEffect(() => { if (hasArea) setNearOnly(true); }, [hasArea]);
  const load = async (fresh = false) => {
    const near = !mine && nearOnly && hasArea;
    const params = { mine, district: near ? area.district || undefined : undefined, state: near ? area.state || undefined : undefined };
    const key = cacheKey({ list: 'groupbuys', ...params });
    const hit = fresh ? null : readListCache<GroupBuy[]>(key);
    if (hit) { setItems(hit); setError(null); return; }
    setItems(null);
    setError(null);
    try { const r = await listGroupBuys(params); writeListCache(key, r); setItems(r); } catch (e: any) { setError(e.message); setItems([]); }
  };
  useEffect(() => { void load(); }, [mine, nearOnly, area.district, area.state]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-gradient-to-r from-green-500/15 to-amber-400/10 border border-green-400/20 p-3 flex items-center gap-3">
        <p className="text-xs text-white/80 flex-1">Buy together, pay less. 5 shops × 100 kg = one 500 kg bulk order.</p>
        <button onClick={() => setCreating(true)} className="min-h-11 px-3 py-2 rounded-xl bg-amber-400 text-black text-xs font-black shrink-0">Start one</button>
      </div>
      <div className="flex gap-1.5">
        <Chip active={!mine} onClick={() => setMine(false)}>Open group buys</Chip>
        <Chip active={mine} onClick={() => setMine(true)}>Mine</Chip>
        {!mine && hasArea && <Chip active={nearOnly} onClick={() => setNearOnly(!nearOnly)}>📍 Near me ({area.district || area.state})</Chip>}
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
      {!items ? <Loader2 className="w-6 h-6 animate-spin mx-auto my-10 text-amber-300" /> : items.length === 0 ? (
        <Empty emoji="🤝" title={mine ? "You haven't joined any group buys" : 'No group buys yet'} text="Start one and invite nearby shops or farmers to join." />
      ) : items.map((g) => <GroupCard key={g.id} g={g} catalog={catalog} onChanged={(n) => { clearListCache(); setItems((xs) => xs!.map((x) => (x.id === n.id ? n : x))); }} />)}
      {creating && <GroupBuyForm catalog={catalog} area={area} onClose={() => setCreating(false)} onDone={() => { setMine(true); void load(true); }} />}
    </div>
  );
}
