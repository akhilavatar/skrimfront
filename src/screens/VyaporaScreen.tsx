/**
 * Orbit → Vyapora: one marketplace for farmers, makers, rural shops,
 * wholesalers and buyers (IndiaMART style). Find sellers, ask for the best
 * price, post what you need, buy together. Buyers pay sellers directly —
 * Vyapora never handles money.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, MapPin, Loader2, Bookmark, SlidersHorizontal, FolderOpen, LayoutGrid } from 'lucide-react';
import { getCatalog, getMyShop, getMySettings, searchListings, setLanguage, loadLang, type Catalog, type Listing, type ListingType, type MySettings, type Shop, type SellerStats } from '../lib/vyaporaApi';
import {
  CategoryBrowser, CategorySetupSheet, FoldersSheet, LanguageSelect, MyCategoriesSheet, SaveToFolderSheet, SuggestCategorySheet,
  catById, myCategories, TYPE_EMOJI,
} from '../components/vyapora/CategoryViews';
import { Chip, Empty, SafetyTips, Sheet, inputCls, Btn, loadArea, saveArea } from '../components/vyapora/ui';
import { LocationFields } from '../components/location/LocationFields';
import { detectArea } from '../lib/geoApi';
import { ListingCard, ListingSheet, ShopSheet } from '../components/vyapora/ListingViews';
import { MyShopTab } from '../components/vyapora/SellerViews';
import { cacheKey, readListCache, writeListCache, clearListCache } from '../lib/vyapora/round10';
import { RequirementsTab, GroupBuysTab } from '../components/vyapora/BuyerViews';

type Tab = 'browse' | 'requirements' | 'groups' | 'shop';
const TABS: { id: Tab; label: string }[] = [
  { id: 'browse', label: '🛍️ Browse' },
  { id: 'requirements', label: '📝 Buyer requests' },
  { id: 'groups', label: '🤝 Group buys' },
  { id: 'shop', label: '🏪 My shop' },
];
type Sort = 'nearby' | 'newest' | 'price_low';

export default function VyaporaScreen() {
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'browse') as Tab;
  const setTab = (t: Tab) => setParams({ tab: t }, { replace: true });

  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [settings, setSettings] = useState<MySettings | null>(null);
  const [lang, setLang] = useState<string>(loadLang() || 'en');
  type Panel = null | 'setup' | 'mine' | 'all' | 'folders' | 'suggest';
  const [panel, setPanel] = useState<Panel>(null);
  const [folderFor, setFolderFor] = useState<string | null>(null);
  const [subcategory, setSubcategory] = useState('');
  const [listingType, setListingType] = useState<ListingType | ''>('');
  const [shop, setShop] = useState<Shop | null>(null);
  const [stats, setStats] = useState<SellerStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [area, setArea] = useState(loadArea());
  const [editingArea, setEditingArea] = useState(false);
  // VYA-B12: with no saved area, the first listings search waits until the
  // phone's location (or the shop's area) has been tried, so it runs once.
  const [areaReady, setAreaReady] = useState(() => !!(loadArea().district || loadArea().state));

  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState<Sort>('nearby');
  const [savedOnly, setSavedOnly] = useState(false);
  const [items, setItems] = useState<Listing[] | null>(null);
  const [more, setMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const openListing = params.get('listing');
  const openShop = params.get('shop');
  const setOverlay = (key: 'listing' | 'shop', id: string | null) => {
    const next = new URLSearchParams(params);
    next.delete('listing');
    next.delete('shop');
    if (id) next.set(key, id);
    setParams(next, { replace: !id });
  };

  const refreshShop = useCallback(async () => {
    try {
      const r = await getMyShop();
      setShop(r.shop);
      setStats(r.stats);
      if (r.shop && !loadArea().district && (r.shop.district || r.shop.state)) {
        const a = { state: r.shop.state, district: r.shop.district };
        saveArea(a);
        setArea(a);
      }
    } catch { /* shown elsewhere */ }
  }, []);

  // First visit with no saved area: pick it up from the phone's location.
  useEffect(() => {
    if (loadArea().district || loadArea().state) return;
    const giveUp = window.setTimeout(() => setAreaReady(true), 4000);
    detectArea().then((r) => {
      if (r.ok === true && !loadArea().district && (r.area.district || r.area.state)) {
        const a = { state: r.area.state, district: r.area.district };
        saveArea(a);
        setArea(a);
      }
    }).catch(() => {}).finally(() => { window.clearTimeout(giveUp); setAreaReady(true); });
    return () => window.clearTimeout(giveUp);
  }, []);

  useEffect(() => {
    getCatalog().then((c) => { setCatalog(c); setLang(c.language); }).catch((e) => setError(e.message || "Couldn't load Vyapora."));
    // My own view: which categories I picked, and first-visit setup.
    getMySettings().then((s) => {
      setSettings(s);
      if (!s.buyer.setUp && !s.seller.setUp) setPanel('setup');
    }).catch(() => {});
    void refreshShop();
  }, [refreshShop]);

  const changeLanguage = async (l: string) => {
    setLang(l);
    try { setCatalog(await setLanguage(l)); } catch (e: any) { setError(e.message); }
  };
  const pickCategory = (id: string) => { setCategory(id); setSubcategory(''); setListingType(''); setPanel(null); };
  const myBuyCats = catalog ? myCategories(catalog, settings?.buyer) : [];
  const cat = catalog ? catById(catalog, category) : undefined;

  // VYA-B01: only the newest search may fill the list (an older, slower one
  // can't overwrite it), and a failed load shows an error with Try again
  // instead of looking like "nothing here".
  const searchSeq = useRef(0);
  const [browseError, setBrowseError] = useState<string | null>(null);
  // Improvements round 10 (VYA-I11): the first page of each list is kept for
  // 60 seconds, so going back to a tab shows it at once. `fresh` skips it
  // (after a save or a pull to refresh).
  const runSearch = useCallback(async (offset = 0, fresh = false) => {
    const seq = ++searchSeq.current;
    const params = {
      q: query || undefined, category: category || undefined, subcategory: subcategory || undefined, listingType: listingType || undefined,
      personal: true, sort, saved: savedOnly,
      nearState: area.state || undefined, nearDistrict: area.district || undefined, nearPincode: area.pincode || undefined,
    };
    const key = cacheKey(params);
    if (offset === 0 && !fresh) {
      const hit = readListCache<{ items: Listing[]; more: boolean }>(key);
      if (hit) { setItems(hit.items); setMore(hit.more); setBrowseError(null); return; }
    }
    if (offset === 0) { setItems(null); setBrowseError(null); } else setLoadingMore(true);
    try {
      const r = await searchListings({ ...params, offset });
      if (seq !== searchSeq.current) return;
      if (offset === 0) writeListCache(key, { items: r.items, more: r.more });
      setItems((prev) => (offset === 0 ? r.items : [...(prev || []), ...r.items]));
      setMore(r.more);
    } catch (e: any) {
      if (seq !== searchSeq.current) return;
      if (offset === 0) { setBrowseError(e?.message || "Couldn't load listings."); setItems([]); }
      else setError(e?.message || "Couldn't load more.");
    } finally {
      if (seq === searchSeq.current) setLoadingMore(false);
    }
  }, [query, category, subcategory, listingType, sort, savedOnly, area]);
  useEffect(() => { if (tab === 'browse' && areaReady) void runSearch(0); }, [tab, runSearch, areaReady]);

  const activeTabRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => { activeTabRef.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); }, [tab]);

  const header = (
    <div className="px-4 pt-4 pb-3 border-b border-white/5 shrink-0 space-y-3">
      <div className="flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-black">🛍️ Vyapora</h1>
          <p className="text-xs text-white/60 truncate">Buy & sell with farmers, makers and shops across India</p>
        </div>
        <button onClick={() => setEditingArea(true)} aria-label="Change your area" className="min-h-11 text-xs font-bold px-3 rounded-full glass-panel flex items-center gap-1 max-w-[40%]">
          <MapPin className="w-4 h-4 text-amber-300 shrink-0" /><span className="truncate text-sm">{area.district || area.state || 'Set area'}</span>
        </button>
      </div>
      {/* Round 15 (VYA-B10): tabs wrap onto a second line so "My shop" is never off screen. */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.id} ref={t.id === tab ? activeTabRef : undefined} onClick={() => setTab(t.id)} aria-pressed={tab === t.id}
            aria-label={t.id === 'shop' && stats?.newLeads ? `My shop, ${stats.newLeads} new leads` : undefined}
            className={`chip min-h-11 text-sm font-bold whitespace-nowrap relative ${tab === t.id ? 'chip-selected' : ''}`}>
            {t.label}{t.id === 'shop' && stats?.newLeads ? ` (${stats.newLeads})` : ''}
            {/* Improvements round 10 (VYA-I06): a dot for new leads. */}
            {t.id === 'shop' && !!stats?.newLeads && (
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-skrim-bg" aria-hidden />
            )}
          </button>
        ))}
      </div>
    </div>
  );

  const browse = () => {
    if (!catalog) return null;
    return (
      <div className="space-y-3">
        <form onSubmit={(e) => { e.preventDefault(); setQuery(q.trim()); }} className="flex gap-2">
          <div className="flex-1 flex items-center gap-2 bg-white/5 border border-white/10 rounded-2xl px-3">
            <Search className="w-4 h-4 text-white/40" />
            <input value={q} onChange={(e) => { setQ(e.target.value); if (!e.target.value) setQuery(''); }} placeholder="Search tomatoes, rice, tractor hire…" className="flex-1 bg-transparent py-3 text-sm outline-none" enterKeyHint="search" />
          </div>
          <button type="submit" className="btn-primary rounded-2xl px-5 text-sm">Find</button>
        </form>
        {!query && !category && !savedOnly && (
          <>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button onClick={() => setPanel('mine')} className="min-h-11 px-3 py-1.5 rounded-full text-xs font-bold bg-white/5 border border-white/10 flex items-center gap-1 whitespace-nowrap"><SlidersHorizontal className="w-3 h-3" /> My categories</button>
              <button onClick={() => setPanel('folders')} className="min-h-11 px-3 py-1.5 rounded-full text-xs font-bold bg-white/5 border border-white/10 flex items-center gap-1 whitespace-nowrap"><FolderOpen className="w-3 h-3" /> Folders</button>
              <LanguageSelect catalog={catalog} value={lang} onChange={(l) => void changeLanguage(l)} />
            </div>
            {/* My categories first (pinned first), then "All" — never all 61 at once on a phone. */}
            <div className="grid grid-cols-4 md:grid-cols-6 gap-2">
              {myBuyCats.slice(0, 11).map((c) => (
                <button key={c.id} onClick={() => pickCategory(c.id)} className="min-h-11 rounded-2xl bg-white/5 border border-white/10 py-2.5 px-1 flex flex-col items-center gap-1 active:scale-95 transition">
                  <span className="text-2xl">{c.emoji}</span>
                  <span className="text-[10px] text-center leading-tight text-white/80">{c.label}</span>
                </button>
              ))}
              <button onClick={() => setPanel('all')} className="min-h-11 rounded-2xl bg-amber-400/10 border border-amber-400/40 py-2.5 px-1 flex flex-col items-center gap-1 active:scale-95 transition">
                <LayoutGrid className="w-6 h-6 text-amber-300" />
                <span className="text-[10px] text-center leading-tight text-amber-200 font-bold">All {catalog.categories.length}</span>
              </button>
            </div>
          </>
        )}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {(category || query || savedOnly) && <Chip active={false} onClick={() => { setCategory(''); setSubcategory(''); setListingType(''); setQuery(''); setQ(''); setSavedOnly(false); }}>✕ Clear</Chip>}
          {cat && <Chip active onClick={() => setPanel('all')}>{cat.emoji} {cat.label} ▾</Chip>}
          <Chip active={sort === 'nearby'} onClick={() => setSort('nearby')}>📍 Nearby first</Chip>
          <Chip active={sort === 'newest'} onClick={() => setSort('newest')}>🆕 Newest</Chip>
          <Chip active={sort === 'price_low'} onClick={() => setSort('price_low')}>₹ Lowest price</Chip>
          <Chip active={savedOnly} onClick={() => setSavedOnly(!savedOnly)}><Bookmark className="w-3 h-3 inline -mt-0.5" /> Saved</Chip>
        </div>
        {cat && (cat.subcategories.length > 0 || cat.listingTypes.length > 1) && (
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {cat.listingTypes.length > 1 && cat.listingTypes.map((t) => (
              <Chip key={t} active={listingType === t} onClick={() => setListingType(listingType === t ? '' : t)}>{TYPE_EMOJI[t]} {catalog.listingTypes.find((x) => x.id === t)?.label}</Chip>
            ))}
            {cat.subcategories.map((s) => (
              <Chip key={s.id} active={subcategory === s.id} onClick={() => setSubcategory(subcategory === s.id ? '' : s.id)}>{s.label}</Chip>
            ))}
          </div>
        )}
        {!items ? <ListingSkeletons /> : browseError ? (
          <Empty emoji="📶" title="Couldn't load listings" text="Check your internet and try again."
            action={<button onClick={() => runSearch(0, true)} className="min-h-11 px-4 py-2 rounded-full bg-amber-400 text-black text-sm font-black">Try again</button>} />
        ) : items.length === 0 ? (
          savedOnly ? <Empty emoji="🔖" title="Nothing saved yet" text="Tap Save on any listing to find it here later." />
            : <Empty emoji="🌾" title="Nothing here yet" text={query ? `No listings for "${query}". Post it as a buyer request and sellers will come to you.` : 'Be the first to sell in this category!'}
                action={<button onClick={() => setTab(query ? 'requirements' : 'shop')} className="min-h-11 px-4 py-2 rounded-full bg-amber-400 text-black text-sm font-black">{query ? 'Post what I need' : 'Sell something'}</button>} />
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {items.map((l) => <ListingCard key={l.id} listing={l} catalog={catalog} onOpen={() => setOverlay('listing', l.id)} />)}
            </div>
            {more && <Btn tone="ghost" disabled={loadingMore} onClick={() => runSearch(items.length)}>{loadingMore ? 'Loading…' : 'Show more'}</Btn>}
          </>
        )}
        <SafetyTips tips={catalog.safetyTips} compact />
      </div>
    );
  };

  return (
    // VYA-B31: Urdu reads right to left.
    <div dir={lang === 'ur' ? 'rtl' : 'ltr'} className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-hidden">
      {header}
      <div className="flex-1 overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h)+3rem)]">
        <div className="p-4 max-w-4xl mx-auto">
          {error && !catalog ? (
            <Empty emoji="⚠️" title="Couldn't load Vyapora" text={error} action={<button onClick={() => { setError(null); getCatalog().then(setCatalog).catch((e) => setError(e.message)); }} className="min-h-11 px-4 py-2 rounded-full bg-white/10 text-sm font-bold">Try again</button>} />
          ) : !catalog ? <Loader2 className="w-6 h-6 animate-spin mx-auto my-20 text-amber-300" /> : (
            <>
              {tab === 'browse' && browse()}
              {tab === 'requirements' && <RequirementsTab catalog={catalog} area={area} shop={shop} onOpenShop={(id) => setOverlay('shop', id)} />}
              {tab === 'groups' && <GroupBuysTab catalog={catalog} area={area} />}
              {tab === 'shop' && <MyShopTab catalog={catalog} shop={shop} stats={stats} onShopChanged={refreshShop} onOpenListing={(id) => setOverlay('listing', id)} />}
            </>
          )}
        </div>
      </div>

      {catalog && openListing && (
        <ListingSheet listingId={openListing} catalog={catalog} onClose={() => setOverlay('listing', null)} onOpenShop={(id) => setOverlay('shop', id)} onChanged={() => { clearListCache(); if (tab === 'browse') void runSearch(0, true); }}
          onSaveToFolder={(id) => setFolderFor(id)} />
      )}
      {catalog && panel === 'setup' && (
        <CategorySetupSheet catalog={catalog} language={lang} onLanguage={(l) => void changeLanguage(l)} onClose={() => setPanel(null)}
          onDone={(s) => { setSettings(s); setPanel(null); }} />
      )}
      {catalog && settings && panel === 'mine' && (
        <MyCategoriesSheet catalog={catalog} settings={settings} language={lang} onLanguage={(l) => void changeLanguage(l)}
          onSaved={(s) => { setSettings(s); clearListCache(); void runSearch(0, true); }} onClose={() => setPanel(null)} onOpenFolders={() => setPanel('folders')} onSuggest={() => setPanel('suggest')} />
      )}
      {catalog && panel === 'all' && (
        <CategoryBrowser catalog={catalog} mine={myBuyCats} onPick={(id) => { setTab('browse'); pickCategory(id); }} onClose={() => setPanel(null)} onSuggest={() => setPanel('suggest')} />
      )}
      {catalog && panel === 'folders' && (
        <FoldersSheet catalog={catalog} onClose={() => setPanel(null)} onOpenListing={(id) => { setPanel(null); setOverlay('listing', id); }}
          onOpenCategory={(id) => { setTab('browse'); pickCategory(id); }} />
      )}
      {panel === 'suggest' && <SuggestCategorySheet onClose={() => setPanel(null)} />}
      {folderFor && <SaveToFolderSheet listingId={folderFor} onClose={() => setFolderFor(null)} />}
      {catalog && openShop && <ShopSheet shopId={openShop} catalog={catalog} onClose={() => setOverlay('shop', null)} onOpenListing={(id) => setOverlay('listing', id)} onChanged={() => { clearListCache(); if (tab === 'browse') void runSearch(0, true); }} />}
      {editingArea && (
        <AreaSheet area={area} onClose={() => setEditingArea(false)} onSave={(a) => { saveArea(a); setArea(a); setEditingArea(false); }} />
      )}
    </div>
  );
}

/** Improvements round 10 (VYA-I11): grey shimmer cards while listings load. */
function ListingSkeletons() {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5" aria-busy="true" aria-label="Loading listings">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-white/10 overflow-hidden animate-pulse">
          <div className="aspect-square bg-white/10" />
          <div className="p-2.5 space-y-1.5">
            <div className="h-3 rounded bg-white/10 w-4/5" />
            <div className="h-3 rounded bg-white/10 w-1/2" />
            <div className="h-2.5 rounded bg-white/5 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

function AreaSheet({ area, onClose, onSave }: { area: { state: string; district: string; pincode?: string }; onClose: () => void; onSave: (a: { state: string; district: string; pincode?: string }) => void }) {
  const [v, setV] = useState<{ district: string; state: string; pincode?: string }>({ district: area.district, state: area.state, pincode: area.pincode });
  const pin = (v.pincode || '').trim();
  const pinBad = pin !== '' && !/^[1-9]\d{5}$/.test(pin);
  return (
    <Sheet title="Your area" onClose={onClose}>
      <p className="text-xs text-white/60">We show sellers and requests near you first. Saved on this phone only.</p>
      <LocationFields inputClassName={inputCls} showVillage={false} value={v} onChange={setV} />
      {pinBad && <p className="text-xs text-red-400">A PIN code has 6 digits and doesn't start with 0.</p>}
      <Btn disabled={pinBad} onClick={() => onSave({ district: v.district.trim(), state: v.state.trim(), ...(pin ? { pincode: pin } : {}) })}>Save</Btn>
    </Sheet>
  );
}
