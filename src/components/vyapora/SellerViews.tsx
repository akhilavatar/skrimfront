import { useEffect, useRef, useState } from 'react';
import { SpinEditor } from './SpinEditor';
import { useNavigate } from 'react-router-dom';
import { Camera, Loader2, Trash2, Plus, MessageCircle, Eye, Inbox, Star, Package } from 'lucide-react';
import {
  saveMyShop, createListing, updateListing, deleteListing, setListingStatus, uploadListingPhoto, listEnquiries, setEnquiryStatus, myQuotes, withdrawQuote,
  searchListings, toPaise, rupees, qtyText, numInput, getMySettings, blockLead, VyaporaApiError,
  type Catalog, type Shop, type SellerStats, type Listing, type Enquiry, type Quote, type ListingType, type Category,
} from '../../lib/vyaporaApi';
import { loadVyaporaDraft, saveVyaporaDraft, clearVyaporaDraft, draftHasContent, clearListCache } from '../../lib/vyapora/round10';
import { ResumeDraftBanner } from './BuyerViews';
import { Sheet, Field, inputCls, Chip, Btn, Empty, useAsk } from './ui';
import { CategorySelect, catById, myCategories, TYPE_EMOJI } from './CategoryViews';

const defaultType = (c: Category | undefined): ListingType => (c ? (c.listingTypes.includes('b2c') ? 'b2c' : c.listingTypes[0]) : 'b2c');
import { LocationFields } from '../location/LocationFields';

export function ShopForm({ catalog, shop, onSaved, onCancel }: { catalog: Catalog; shop: Shop | null; onSaved: (s: Shop) => void; onCancel?: () => void }) {
  const [f, setF] = useState({
    name: shop?.name || '', sellerType: shop?.sellerType || 'farmer', about: shop?.about || '', phone: shop?.phone || '', showPhone: !!shop?.showPhone,
    state: shop?.state || '', district: shop?.district || '', village: shop?.village || '', pincode: shop?.pincode || '', languages: (shop?.languages || []).join(', '),
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      onSaved(await saveMyShop({
        name: f.name.trim(), sellerType: f.sellerType, about: f.about, phone: f.phone.trim() || null, showPhone: f.showPhone,
        state: f.state.trim(), district: f.district.trim(), village: f.village.trim(), pincode: f.pincode.trim(),
        languages: f.languages.split(',').map((x) => x.trim()).filter(Boolean),
      }));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-3">
      <Field label="Shop or farm name"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value.slice(0, 80) })} placeholder="e.g. Ramaiah Farms" className={inputCls} /></Field>
      <div>
        <p className="text-xs text-white/60 font-bold mb-1.5">I am a</p>
        <div className="flex flex-wrap gap-2">{catalog.sellerTypes.map((t) => <Chip key={t.id} active={f.sellerType === t.id} onClick={() => setF({ ...f, sellerType: t.id })}>{t.label}</Chip>)}</div>
      </div>
      <LocationFields inputClassName={inputCls} pincodeHint="Not shown to buyers"
        value={{ village: f.village, district: f.district, state: f.state, pincode: f.pincode }}
        onChange={(v) => setF((p) => ({ ...p, village: v.village || '', district: v.district, state: v.state, pincode: v.pincode || '' }))} />
      <Field label="About your shop (optional)"><textarea value={f.about} onChange={(e) => setF({ ...f, about: e.target.value.slice(0, 1000) })} rows={3} placeholder="What you sell, how you deliver, timings…" className={`${inputCls} resize-none`} /></Field>
      <Field label="Languages you speak (optional)"><input value={f.languages} onChange={(e) => setF({ ...f, languages: e.target.value })} placeholder="Telugu, Hindi" className={inputCls} /></Field>
      <Field label="Phone (optional)" hint="Buyers can always message you in the app. Your number is shown only if you tick the box.">
        <input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.slice(0, 15) })} inputMode="tel" placeholder="98765 43210" className={inputCls} />
      </Field>
      {f.phone.trim() && (
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.showPhone} onChange={(e) => setF({ ...f, showPhone: e.target.checked })} className="accent-amber-400 w-4 h-4" /> Show my phone number to buyers</label>
      )}
      <p className="text-[11px] text-white/40">Your shop gets a "Verified" badge when your email or phone is verified on SkrimChat.</p>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex gap-2">
        {onCancel && <Btn tone="ghost" onClick={onCancel}>Cancel</Btn>}
        <Btn onClick={save} disabled={busy || f.name.trim().length < 2}>{busy ? 'Saving…' : shop ? 'Save shop' : 'Create my shop'}</Btn>
      </div>
    </div>
  );
}

export function ListingForm({ catalog, shop, listing, onClose, onSaved }: { catalog: Catalog; shop: Shop; listing?: Listing | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    category: listing?.category || '', title: listing?.title || '', description: listing?.description || '', unit: listing?.unit || 'kg',
    retail: listing?.retailPricePaise != null ? String(listing.retailPricePaise / 100) : '', bulk: listing?.bulkPricePaise != null ? String(listing.bulkPricePaise / 100) : '',
    bulkMin: listing?.bulkMinQty != null ? String(listing.bulkMinQty) : '', minOrder: listing ? String(listing.minOrderQty) : '1', available: listing?.availableQty != null ? String(listing.availableQty) : '',
    village: listing?.village || shop.village, district: listing?.district || shop.district, state: listing?.state || shop.state,
    listingType: (listing?.listingType || 'b2c') as ListingType, subcategory: listing?.subcategory || '',
    attrs: Object.fromEntries(Object.entries(listing?.attributes || {}).map(([k, v]) => [k, String(v)])) as Record<string, string>,
  });
  // The seller's own categories come first in the picker (buyers can still find every seller).
  const [mine, setMine] = useState<Category[]>([]);
  useEffect(() => {
    getMySettings().then((s) => { if (s.seller.customised) setMine(myCategories(catalog, s.seller)); }).catch(() => {});
  }, [catalog]);
  const cat = catById(catalog, f.category);
  const chooseCategory = (id: string) => {
    const c = catById(catalog, id);
    setF((p) => ({ ...p, category: id, subcategory: '', attrs: {}, listingType: c?.listingTypes.includes(p.listingType) ? p.listingType : defaultType(c) }));
  };
  const [photos, setPhotos] = useState<{ url: string; status?: string }[]>(listing?.photos.map((p) => ({ url: p.url, status: p.status })) || []);
  // 3D round V1: the saved listing the spin belongs to (kept fresh after spin changes).
  const [spinListing, setSpinListing] = useState<Listing | null>(listing ?? null);
  // Improvements round 10 (VYA-I12): a new listing saves itself as you type,
  // with a Resume banner next time. Editing a listing doesn't.
  const [draft, setDraft] = useState(() => (listing ? null : loadVyaporaDraft<typeof f>('sell')));
  useEffect(() => {
    if (listing || draft) return;
    if (draftHasContent(f, ['title', 'description', 'retail', 'bulk', 'available']) || photos.length > 0) {
      saveVyaporaDraft('sell', f, photos.map((p) => p.url));
    }
  }, [f, photos, listing, draft]);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const num = (s: string) => (s.trim() ? Number(s) : null);
  const onFiles = async (files: FileList | null) => {
    if (!files) return;
    setUploading(true);
    setError(null);
    try {
      for (const file of Array.from(files).slice(0, catalog.limits.maxPhotos - photos.length)) {
        if (!file.type.startsWith('image/')) continue;
        const url = await uploadListingPhoto(file);
        setPhotos((p) => [...p, { url }]);
      }
    } catch (e: any) {
      setError(e.message || "Couldn't upload the photo.");
    } finally {
      setUploading(false);
    }
  };
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const input = {
        category: f.category, listingType: f.listingType, subcategory: f.subcategory || null,
        attributes: Object.fromEntries(Object.entries(f.attrs).filter(([, v]) => v.trim() !== '').map(([k, v]) => [k, catById(catalog, f.category)?.attributes.find((a) => a.key === k)?.type === 'number' ? Number(v) : v])),
        title: f.title.trim(), description: f.description, unit: f.unit, photoUrls: photos.map((p) => p.url),
        retailPricePaise: toPaise(f.retail), bulkPricePaise: toPaise(f.bulk), bulkMinQty: num(f.bulkMin), minOrderQty: num(f.minOrder) || 1, availableQty: num(f.available),
        village: f.village.trim(), district: f.district.trim(), state: f.state.trim(),
      };
      const saved = listing ? await updateListing(listing.id, input) : await createListing(input);
      setSpinListing(saved);
      if (!listing) clearVyaporaDraft('sell');
      clearListCache();
      const rejected = saved.photos.filter((p) => p.status === 'rejected').length;
      const pending = saved.photos.filter((p) => p.status === 'pending').length;
      if (rejected || pending) {
        setPhotos(saved.photos.map((p) => ({ url: p.url, status: p.status })));
        setError(rejected ? `${rejected} photo(s) couldn't be used and won't be shown. Your listing is saved.` : 'Photos are still being checked — they will show once approved. Your listing is saved.');
        onSaved();
        setBusy(false);
        return;
      }
      onSaved();
      onClose();
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  };
  const kindOf = f.listingType === 'rental' || f.listingType === 'service' ? 'service' : 'product';
  const priceLabel = { b2b: 'Wholesale price', b2c: 'Price', rental: 'Rent', service: 'Charge' }[f.listingType];
  return (
    <Sheet title={listing ? 'Edit listing' : 'Sell something'} onClose={onClose}>
      {draft && (
        <ResumeDraftBanner draft={draft}
          onResume={() => {
            setF((p) => ({ ...p, ...draft.form, attrs: { ...(draft.form.attrs || {}) } }));
            if (draft.photos?.length) setPhotos(draft.photos.map((url) => ({ url })));
            setDraft(null);
          }}
          onDiscard={() => { clearVyaporaDraft('sell'); setDraft(null); }} />
      )}
      <div>
        <p className="text-xs text-white/60 font-bold mb-1.5">Photos (up to {catalog.limits.maxPhotos})</p>
        <div className="grid grid-cols-4 gap-2">
          {photos.map((p, i) => (
            <div key={p.url} className="relative aspect-square rounded-xl overflow-hidden bg-white/5">
              <img src={p.url} alt="" className={`w-full h-full object-cover ${p.status && p.status !== 'approved' ? 'opacity-40' : ''}`} />
              {p.status === 'rejected' && <span className="absolute bottom-0 inset-x-0 text-[10px] bg-red-500/80 text-center font-bold">Not allowed</span>}
              {p.status === 'pending' && <span className="absolute bottom-0 inset-x-0 text-[10px] bg-yellow-500/80 text-black text-center font-bold">Checking…</span>}
              <button onClick={() => setPhotos(photos.filter((_, j) => j !== i))} className="min-h-11 absolute top-0.5 right-0.5 p-1 rounded-full bg-black/60 min-w-11 inline-flex items-center justify-center" aria-label="Remove photo"><Trash2 className="w-3 h-3" /></button>
            </div>
          ))}
          {photos.length < catalog.limits.maxPhotos && (
            <button onClick={() => input.current?.click()} disabled={uploading} className="min-h-11 aspect-square rounded-xl border-2 border-dashed border-white/15 flex flex-col items-center justify-center text-white/50 text-[10px]">
              {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Camera className="w-5 h-5" />}Add
            </button>
          )}
        </div>
        <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { void onFiles(e.target.files); e.target.value = ''; }} />
        <p className="text-[11px] text-white/40 mt-1">Clear photos get more enquiries. Every photo is checked before buyers see it.</p>
      </div>
      {/* 3D round V1: a 360° spin, once the listing is saved (only when the server has spins switched on). */}
      {catalog.spin?.enabled && (spinListing
        ? <SpinEditor catalog={catalog} listing={spinListing} onChanged={(l) => { setSpinListing(l); clearListCache(); onSaved(); }} />
        : <p className="text-[11px] text-white/40">Publish the listing first, then you can add a 360° spin.</p>)}
      <CategorySelect catalog={catalog} value={f.category} onChange={chooseCategory} mine={mine} />
      {cat && cat.listingTypes.length > 1 && (
        <div>
          <p className="text-xs text-white/60 font-bold mb-1.5">How are you offering it?</p>
          <div className="flex flex-wrap gap-1.5">
            {cat.listingTypes.map((t) => <Chip key={t} active={f.listingType === t} onClick={() => setF({ ...f, listingType: t })}>{TYPE_EMOJI[t]} {catalog.listingTypes.find((x) => x.id === t)?.label}</Chip>)}
          </div>
        </div>
      )}
      {cat && cat.subcategories.length > 0 && (
        <div>
          <p className="text-xs text-white/60 font-bold mb-1.5">Type (optional)</p>
          <div className="flex flex-wrap gap-1.5">
            {cat.subcategories.map((sc) => <Chip key={sc.id} active={f.subcategory === sc.id} onClick={() => setF({ ...f, subcategory: f.subcategory === sc.id ? '' : sc.id })}>{sc.label}</Chip>)}
          </div>
        </div>
      )}
      <Field label="What are you selling?"><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value.slice(0, 100) })} placeholder={kindOf === 'service' ? 'e.g. Tractor for ploughing' : 'e.g. Fresh tomatoes, Grade A'} className={inputCls} /></Field>
      <div>
        <p className="text-xs text-white/60 font-bold mb-1.5">Sold per</p>
        <div className="flex flex-wrap gap-1.5">{catalog.units.map((u) => <Chip key={u.id} active={f.unit === u.id} onClick={() => setF({ ...f, unit: u.id })}>{u.label}</Chip>)}</div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label={`${priceLabel} ₹ / ${f.unit}`} hint="Leave empty for 'Ask for price'"><input value={f.retail} onChange={(e) => setF({ ...f, retail: numInput(e.target.value, f.retail) })} inputMode="decimal" className={inputCls} /></Field>
        <Field label={`Minimum order (${f.unit})`}><input value={f.minOrder} onChange={(e) => setF({ ...f, minOrder: numInput(e.target.value, f.minOrder) })} inputMode="decimal" className={inputCls} /></Field>
        {kindOf === 'product' && <Field label={`Bulk price ₹ / ${f.unit}`} hint="Optional"><input value={f.bulk} onChange={(e) => setF({ ...f, bulk: numInput(e.target.value, f.bulk) })} inputMode="decimal" className={inputCls} /></Field>}
        {kindOf === 'product' && <Field label={`Bulk from (${f.unit})`} hint="Optional"><input value={f.bulkMin} onChange={(e) => setF({ ...f, bulkMin: numInput(e.target.value, f.bulkMin) })} inputMode="decimal" className={inputCls} /></Field>}
        <Field label={`Available (${f.unit})`} hint="Optional"><input value={f.available} onChange={(e) => setF({ ...f, available: numInput(e.target.value, f.available) })} inputMode="decimal" className={inputCls} /></Field>
      </div>
      {cat && cat.attributes.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {cat.attributes.map((a) => (
            <Field key={a.key} label={`${a.label}${a.unit ? ` (${a.unit})` : ''}`} hint="Optional">
              {a.type === 'select' ? (
                <select value={f.attrs[a.key] || ''} onChange={(e) => setF({ ...f, attrs: { ...f.attrs, [a.key]: e.target.value } })} className={inputCls}>
                  <option value="">—</option>
                  {a.options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                </select>
              ) : (
                <input value={f.attrs[a.key] || ''} inputMode={a.type === 'number' ? 'decimal' : undefined}
                  onChange={(e) => setF({ ...f, attrs: { ...f.attrs, [a.key]: a.type === 'number' ? numInput(e.target.value, String(f.attrs[a.key] ?? '')) : e.target.value.slice(0, 60) } })} className={inputCls} />
              )}
            </Field>
          ))}
        </div>
      )}
      <Field label="Details (optional)"><textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value.slice(0, 2000) })} rows={3} placeholder="Quality, variety, packing, delivery…" className={`${inputCls} resize-none`} /></Field>
      <LocationFields inputClassName={inputCls} showPincode={false}
        value={{ village: f.village, district: f.district, state: f.state }}
        onChange={(v) => setF((p) => ({ ...p, village: v.village || '', district: v.district, state: v.state }))} />
      {error && <p className="text-xs text-amber-300 bg-amber-400/10 rounded-xl p-2">{error}</p>}
      <Btn onClick={save} disabled={busy || uploading || !f.category || f.title.trim().length < 3}>{busy ? 'Saving…' : listing ? 'Save changes' : 'Publish listing'}</Btn>
    </Sheet>
  );
}

function StatBox({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-white/5 border border-white/10 p-2.5 text-center">
      <div className="flex justify-center text-amber-300 mb-0.5">{icon}</div>
      <p className="text-lg font-black">{value}</p>
      <p className="text-[10px] text-white/50">{label}</p>
    </div>
  );
}

export function MyShopTab({ catalog, shop, stats, onShopChanged, onOpenListing }: {
  catalog: Catalog;
  shop: Shop | null;
  stats: SellerStats | null;
  onShopChanged: () => void;
  onOpenListing: (id: string) => void;
}) {
  const navigate = useNavigate();
  const [section, setSection] = useState<'leads' | 'listings' | 'quotes' | 'my_enquiries'>('leads');
  const [editingShop, setEditingShop] = useState(false);
  const [form, setForm] = useState<{ listing: Listing | null } | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [leads, setLeads] = useState<Enquiry[]>([]);
  const [sent, setSent] = useState<Enquiry[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const asker = useAsk();
  // VYA-B06: every button that changes something says so when it fails.
  const safely = async (fn: () => Promise<unknown>, done?: string) => {
    setNotice(null);
    try { await fn(); if (done) setNotice(done); }
    catch (e: any) { setNotice(e instanceof VyaporaApiError ? e.message : "Couldn't save that. Try again."); }
  };

  const load = async () => {
    setLoading(true);
    try {
      if (section === 'my_enquiries') setSent(await listEnquiries('buyer'));
      else if (!shop) return;
      else if (section === 'leads') setLeads(await listEnquiries('seller'));
      else if (section === 'listings') setListings((await searchListings({ shopId: shop.shopId })).items);
      else setQuotes(await myQuotes());
    } catch (e: any) {
      setNotice(e.message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void load(); }, [section, shop?.shopId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!shop || editingShop) {
    return (
      <div className="space-y-4">
        {!shop && (
          <div className="rounded-3xl glass-panel border border-amber-400/20 p-4 space-y-1">
            <p className="text-2xl">🏪</p>
            <p className="font-black">Open your free shop</p>
            <p className="text-xs text-white/60">Farmers, makers, shops and service providers — list what you sell and get enquiries from buyers near you and across India.</p>
          </div>
        )}
        <ShopForm catalog={catalog} shop={shop} onSaved={() => { setEditingShop(false); onShopChanged(); }} onCancel={shop ? () => setEditingShop(false) : undefined} />
        {!shop && (
          <button onClick={() => setSection('my_enquiries')} className="w-full text-xs text-white/50 underline">{section === 'my_enquiries' ? '' : 'Just buying? See enquiries you sent'}</button>
        )}
        {!shop && section === 'my_enquiries' && <EnquiryList items={sent} role="buyer" onChat={(c) => navigate(`/chat/${c}`)} />}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-3xl glass-panel border border-white/10 p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-black text-lg truncate">{shop.name}</p>
            <p className="text-[11px] text-white/50 truncate">{[shop.village, shop.district, shop.state].filter(Boolean).join(', ') || 'Add your location'}</p>
            <p className="text-[11px]">{shop.verified ? <span className="text-neon-blue">✔ Verified</span> : <span className="text-white/40">Not verified — verify your email or phone in settings</span>}</p>
          </div>
          <button onClick={() => setEditingShop(true)} className="min-h-11 text-xs font-bold text-amber-300 shrink-0">Edit shop</button>
        </div>
        {stats && (
          <div className="grid grid-cols-4 gap-2">
            <StatBox icon={<Package className="w-4 h-4" />} label="Listings" value={stats.listings} />
            <StatBox icon={<Eye className="w-4 h-4" />} label="Views" value={stats.views} />
            <StatBox icon={<Inbox className="w-4 h-4" />} label="Leads (30d)" value={stats.leads30} />
            <StatBox icon={<Star className="w-4 h-4" />} label={stats.ratingCount === 1 ? '1 review' : `${stats.ratingCount} reviews`} value={stats.rating ?? '–'} />
          </div>
        )}
        <Btn onClick={() => setForm({ listing: null })}><span className="inline-flex items-center gap-2"><Plus className="w-4 h-4" /> Sell something</span></Btn>
      </div>

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        <Chip active={section === 'leads'} onClick={() => setSection('leads')}>📥 Leads{stats?.newLeads ? ` (${stats.newLeads} new)` : ''}</Chip>
        <Chip active={section === 'listings'} onClick={() => setSection('listings')}>📦 My listings</Chip>
        <Chip active={section === 'quotes'} onClick={() => setSection('quotes')}>💬 Quotes sent</Chip>
        <Chip active={section === 'my_enquiries'} onClick={() => setSection('my_enquiries')}>🛒 I enquired</Chip>
      </div>
      {notice && <p className="text-xs text-amber-300">{notice}</p>}
      {loading ? <Loader2 className="w-6 h-6 animate-spin mx-auto my-10 text-amber-300" /> : (
        <>
          {section === 'leads' && (leads.length ? <EnquiryList items={leads} role="seller" onChat={(c) => navigate(`/chat/${c}`)} onStatus={(id, st) => safely(async () => { await setEnquiryStatus(id, st); setLeads((xs) => xs.map((x) => (x.id === id ? { ...x, status: st } : x))); onShopChanged(); })}
              onBlocked={(id) => setLeads((xs) => xs.filter((x) => x.id !== id))} onNotice={setNotice} />
            : <Empty emoji="📥" title="No leads yet" text="When buyers tap 'Get best price' on your listings, they show up here." />)}
          {section === 'listings' && (listings.length ? (
            <div className="space-y-2">
              {listings.map((l) => (
                <div key={l.id} className="rounded-2xl bg-white/5 border border-white/10 p-2.5 flex gap-3">
                  <button onClick={() => onOpenListing(l.id)} className="w-16 h-16 rounded-xl overflow-hidden bg-white/5 shrink-0 flex items-center justify-center text-2xl">
                    {l.photos.find((p) => p.status === 'approved')
                      ? <img src={l.photos.find((p) => p.status === 'approved')!.url} alt="" className="w-full h-full object-cover" />
                      : catalog.categories.find((c) => c.id === l.category)?.emoji || '📦'}
                  </button>
                  <div className="flex-1 min-w-0 space-y-1.5 text-xs">
                    <button onClick={() => onOpenListing(l.id)} className="text-left w-full">
                      <p className="font-bold text-sm truncate">{l.title}</p>
                      <p className="text-amber-300 font-bold">{l.retailPricePaise != null ? `${rupees(l.retailPricePaise)} / ${l.unit}` : l.bulkPricePaise != null ? `${rupees(l.bulkPricePaise)} / ${l.unit}` : 'Ask for price'}
                        <span className="text-white/40 font-normal"> · {l.status === 'active' ? 'Live' : l.status === 'sold_out' ? 'Sold out' : l.status === 'paused' ? 'Paused' : 'Under review'}</span></p>
                    </button>
                    <p className="text-white/50">{l.views ?? 0} views · {l.enquiries ?? 0} enquiries</p>
                    {l.status === 'hidden' && <p className="text-orange-300">Hidden while our team checks reports.</p>}
                    {l.photos.some((p) => p.status === 'pending') && <p className="text-yellow-300">Photos still being checked.</p>}
                    <div className="flex flex-wrap gap-1.5">
                      <button onClick={() => setForm({ listing: l })} className="min-h-11 px-2.5 py-1.5 rounded-lg bg-white/10 font-bold">Edit</button>
                      {l.status !== 'hidden' && (l.status === 'active'
                        ? <><button onClick={() => safely(async () => { await setListingStatus(l.id, 'sold_out'); void load(); })} className="min-h-11 px-2.5 py-1.5 rounded-lg bg-white/10 font-bold">Sold out</button>
                            <button onClick={() => safely(async () => { await setListingStatus(l.id, 'paused'); void load(); })} className="min-h-11 px-2.5 py-1.5 rounded-lg bg-white/10 font-bold">Pause</button></>
                        : <button onClick={() => safely(async () => { await setListingStatus(l.id, 'active'); void load(); })} className="min-h-11 px-2.5 py-1.5 rounded-lg bg-amber-400 text-black font-bold">Make live</button>)}
                      <button onClick={() => { if (confirm('Delete this listing?')) void safely(async () => { await deleteListing(l.id); void load(); onShopChanged(); }, 'Listing deleted.'); }} className="min-h-11 px-2.5 py-1.5 rounded-lg bg-red-500/15 text-red-400 font-bold">Delete</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : <Empty emoji="📦" title="Nothing listed yet" text="Add your first product or service — it takes a minute." action={<button onClick={() => setForm({ listing: null })} className="min-h-11 px-4 py-2 rounded-full bg-amber-400 text-black text-sm font-black">Sell something</button>} />)}
          {section === 'quotes' && (quotes.length ? (
            <div className="space-y-2">
              {quotes.map((q) => (
                <div key={q.id} className="rounded-2xl bg-white/5 border border-white/10 p-3 text-xs space-y-1">
                  <p className="font-bold text-sm">{q.requirementTitle}</p>
                  <p>You quoted <b className="text-amber-300">{rupees(q.pricePaise)}/{q.unit}</b> for {qtyText(q.quantity, q.unit)}</p>
                  <p className={q.status === 'accepted' ? 'text-green-400' : q.status === 'declined' ? 'text-red-400' : 'text-white/50'}>
                    {q.status === 'accepted' ? '✅ Buyer accepted — finalise in chat'
                      : q.status === 'declined' ? (q.requirementStatus === 'closed' ? 'Not chosen: the buyer went with another quote or closed the request' : 'Buyer declined')
                      : q.status === 'withdrawn' ? 'Withdrawn'
                      : q.requirementStatus === 'closed' ? 'The buyer closed this request' : 'Waiting for the buyer'}
                  </p>
                  <div className="flex gap-2 pt-1">
                    <button onClick={() => navigate(`/chat/${q.conversationId}`)} className="min-h-11 px-3 py-1.5 rounded-lg bg-amber-400 text-black font-bold flex items-center gap-1"><MessageCircle className="w-3.5 h-3.5" /> Chat</button>
                    {q.status === 'sent' && <button onClick={async () => { if (await asker.ask("The buyer won't see this quote any more.", 'Withdraw quote', 'danger', 'Withdraw this quote?')) void safely(async () => { await withdrawQuote(q.id); void load(); }); }} className="min-h-11 px-3 py-1.5 rounded-lg bg-white/10 font-bold">Withdraw</button>}
                  </div>
                </div>
              ))}
            </div>
          ) : <Empty emoji="💬" title="No quotes sent" text="Check 'Buyer requests' for people who need what you sell." />)}
          {section === 'my_enquiries' && (sent.length ? <EnquiryList items={sent} role="buyer" onChat={(c) => navigate(`/chat/${c}`)} onBlocked={(id) => setSent((xs) => xs.filter((x) => x.id !== id))} onNotice={setNotice} /> : <Empty emoji="🛒" title="No enquiries yet" text="Enquiries you send to sellers show up here." />)}
        </>
      )}
      {asker.node}
      {form && <ListingForm catalog={catalog} shop={shop} listing={form.listing} onClose={() => setForm(null)} onSaved={() => { void load(); onShopChanged(); }} />}
    </div>
  );
}

const LEAD_LABEL: Record<string, string> = { new: 'NEW', replied: 'REPLIED', closed: 'DONE' };

function EnquiryList({ items, role, onChat, onStatus, onBlocked, onNotice }: {
  items: Enquiry[]; role: 'seller' | 'buyer'; onChat: (conversationId: string) => void; onStatus?: (id: string, s: 'new' | 'replied' | 'closed') => void;
  onBlocked?: (enquiryId: string) => void; onNotice?: (text: string) => void;
}) {
  // VYA-B03: block the other person of a lead without ever seeing their account id.
  const block = async (e: Enquiry) => {
    if (!window.confirm(`Block ${e.person.name}? You won't see each other on Vyapora or in chat.`)) return;
    try { await blockLead(e.id); onBlocked?.(e.id); onNotice?.(`${e.person.name} is blocked.`); }
    catch (err: any) { onNotice?.(err instanceof VyaporaApiError ? err.message : "Couldn't block. Try again."); }
  };
  return (
    <div className="space-y-2">
      {items.map((e) => (
        <div key={e.id} className={`rounded-2xl border p-3 text-xs space-y-1.5 ${e.status === 'new' && role === 'seller' ? 'bg-amber-400/5 border-amber-400/30' : 'bg-white/5 border-white/10'}`}>
          <div className="flex gap-2">
            {e.photo && <img src={e.photo} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0" />}
            <div className="min-w-0 flex-1">
              <p className="font-bold text-sm truncate">{e.listingTitle}</p>
              <p className="text-white/60">{role === 'seller' ? 'From' : 'To'} <b>{e.person.name}</b> · {new Date(e.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</p>
            </div>
            {/* VYA-B28: every lead shows where it stands. */}
            {role === 'seller' && <span className={`text-[10px] font-black shrink-0 ${e.status === 'new' ? 'text-amber-300' : e.status === 'replied' ? 'text-emerald-300' : 'text-white/40'}`}>{LEAD_LABEL[e.status] || e.status}</span>}
          </div>
          {e.quantity != null && <p>Wants <b>{qtyText(e.quantity, e.unit)}</b></p>}
          {e.message && <p className="text-white/70">“{e.message}”</p>}
          <div className="flex gap-2 pt-1">
            <button onClick={() => { onChat(e.conversationId); if (role === 'seller' && e.status === 'new') onStatus?.(e.id, 'replied'); }} className="min-h-11 px-3 py-1.5 rounded-lg bg-amber-400 text-black font-bold flex items-center gap-1">
              <MessageCircle className="w-3.5 h-3.5" /> {role === 'seller' ? 'Reply' : 'Open chat'}
            </button>
            {role === 'seller' && e.status !== 'closed' && <button onClick={() => onStatus?.(e.id, 'closed')} className="min-h-11 px-3 py-1.5 rounded-lg bg-white/10 font-bold">Mark done</button>}
            {role === 'seller' && e.status === 'closed' && <button onClick={() => onStatus?.(e.id, 'replied')} className="min-h-11 px-3 py-1.5 rounded-lg bg-white/10 font-bold">Reopen</button>}
            {onBlocked && <button onClick={() => block(e)} className="min-h-11 ml-auto px-2 py-1.5 text-orange-300/80 font-bold">Block</button>}
          </div>
        </div>
      ))}
    </div>
  );
}
