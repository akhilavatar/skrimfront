import { useEffect, useState } from 'react';
import { SpinViewer } from './SpinViewer';
import { useNavigate } from 'react-router-dom';
import { BadgeCheck, Bookmark, BookmarkCheck, MapPin, MessageCircle, Phone, Share2, Flag, Store, Loader2, FolderPlus, RotateCw } from 'lucide-react';
import {
  enquire, getListing, getShop, reviewShop, replyToReview, setSaved, rupees, qtyText, numInput, VyaporaApiError,
  type Catalog, type Listing, type Shop, type Review,
} from '../../lib/vyaporaApi';
import { Sheet, Btn, Field, inputCls, SafetyTips, ReportSheet, Stars, Empty } from './ui';
import { QUICK_ASKS, enquiryText, vyaporaListingLink } from '../../lib/vyapora/round10';
import { PulseSendSheet } from '../PulseSheets';
import { subLabel, typeLabel, TYPE_EMOJI } from './CategoryViews';

/** "Brand: Mahindra · Horsepower: 45 HP · Condition: Used" in the user's language. */
export function attributeLines(catalog: Catalog, l: Listing): { label: string; value: string }[] {
  const c = catalog.categories.find((x) => x.id === l.category);
  if (!c) return [];
  return c.attributes.filter((a) => l.attributes?.[a.key] != null && l.attributes[a.key] !== '').map((a) => {
    const v = l.attributes[a.key];
    const shown = a.type === 'select' ? a.options.find((o) => o.id === v)?.label || String(v) : a.type === 'number' ? Number(v).toLocaleString('en-IN') : String(v);
    return { label: a.label, value: a.unit ? `${shown} ${a.unit}` : shown };
  });
}

export function catLabel(catalog: Catalog, id: string) {
  const c = catalog.categories.find((x) => x.id === id);
  return c ? `${c.emoji} ${c.label}` : id;
}

function priceLine(l: Listing) {
  if (l.retailPricePaise == null && l.bulkPricePaise == null) return 'Ask for price';
  const p = l.retailPricePaise ?? l.bulkPricePaise;
  return `${l.listingType === 'rental' ? 'Rent ' : ''}${rupees(p)} / ${l.unit}`;
}

export function ListingCard({ listing, catalog, onOpen }: { listing: Listing; catalog: Catalog; onOpen: () => void }) {
  const photo = listing.photos.find((p) => p.status === 'approved');
  const cat = catalog.categories.find((c) => c.id === listing.category);
  return (
    <button onClick={onOpen} className="min-h-11 text-left rounded-2xl glass-panel border border-white/10 overflow-hidden active:scale-[0.98] transition flex flex-col">
      <div className="aspect-square bg-white/5 relative">
        {listing.spin?.status === 'approved' && <span className="absolute bottom-1.5 left-1.5 z-10 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-black/70 text-amber-200">360°</span>}
        {photo ? <img src={photo.url} alt="" loading="lazy" className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-4xl">{cat?.emoji || '📦'}</div>}
        {listing.listingType && listing.listingType !== 'b2c' && (
          <span className="absolute top-1.5 right-1.5 text-xs font-black px-2 py-0.5 rounded-full bg-amber-400 text-black">{TYPE_EMOJI[listing.listingType]} {typeLabel(catalog, listing.listingType)}</span>
        )}
        {listing.status !== 'active' && (
          <span className="absolute top-1.5 left-1.5 text-xs font-black px-2 py-0.5 rounded-full bg-black/70">
            {listing.status === 'sold_out' ? 'Sold out' : listing.status === 'paused' ? 'Paused' : listing.status === 'hidden' ? 'Under review' : listing.status}
          </span>
        )}
      </div>
      <div className="p-2.5 space-y-0.5 flex-1">
        <p className="text-sm font-bold line-clamp-2 leading-tight">{listing.title}</p>
        <p className="text-sm font-black text-amber-300">{priceLine(listing)}</p>
        {listing.bulkPricePaise != null && listing.retailPricePaise != null && (
          <p className="text-xs text-white/50">Bulk {rupees(listing.bulkPricePaise)}{listing.bulkMinQty ? ` from ${qtyText(listing.bulkMinQty, listing.unit)}` : ''}</p>
        )}
        <p className="text-xs text-white/50 flex items-center gap-0.5 truncate"><MapPin className="w-2.5 h-2.5 shrink-0" />{listing.village || listing.district || listing.state || 'India'}</p>
        {listing.shop && (
          <p className="text-xs text-white/60 truncate flex items-center gap-1">
            {listing.shop.verified && <BadgeCheck className="w-3 h-3 text-neon-blue shrink-0" />}
            {listing.shop.name}
            {listing.shop.rating != null && <span className="text-amber-300">★{listing.shop.rating}</span>}
          </p>
        )}
      </div>
    </button>
  );
}

function ShopRow({ shop, onOpen }: { shop: Shop; onOpen?: () => void }) {
  return (
    <button onClick={onOpen} className="w-full flex items-center gap-3 rounded-2xl bg-white/5 border border-white/10 p-3 text-left">
      <div className="w-11 h-11 rounded-full bg-amber-400/20 flex items-center justify-center overflow-hidden shrink-0">
        {shop.avatarUrl ? <img src={shop.avatarUrl} alt="" className="w-full h-full object-cover" /> : <Store className="w-5 h-5 text-amber-300" />}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-black truncate flex items-center gap-1">{shop.name}{shop.verified && <BadgeCheck className="w-4 h-4 text-neon-blue shrink-0" />}</p>
        <p className="text-xs text-white/50 truncate">{[shop.village, shop.district, shop.state].filter(Boolean).join(', ') || 'India'}</p>
        <p className="text-xs"><Stars value={shop.rating} /> {shop.ratingCount > 0 && <span className="text-white/40">({shop.ratingCount})</span>}</p>
      </div>
      {onOpen && <span className="text-xs text-amber-300 font-bold shrink-0">View shop</span>}
    </button>
  );
}

export function ListingSheet({ listingId, catalog, onClose, onOpenShop, onChanged, onSaveToFolder }: {
  listingId: string;
  catalog: Catalog;
  onClose: () => void;
  onOpenShop: (shopId: string) => void;
  onChanged?: () => void;
  /** open "Save to my folder" for this listing */
  onSaveToFolder?: (listingId: string) => void;
}) {
  const navigate = useNavigate();
  const [l, setL] = useState<Listing | null>(null);
  const [error, setError] = useState<string | null>(null);
  // 3D round V2: the 360° view is open (kept up here with the other hooks, above the early returns).
  const [spinOpen, setSpinOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const [qty, setQty] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const [shareSheet, setShareSheet] = useState(false);

  useEffect(() => {
    getListing(listingId).then((x) => {
      setL(x);
      setQty(String(x.minOrderQty || ''));
      setMsg(`Hi, I'm interested in "${x.title}". Is it available?`);
    }).catch((e) => setError(e.message));
  }, [listingId]);

  if (error) return <Sheet title="Listing" onClose={onClose}><Empty emoji="🔍" title="Not available" text={error} /></Sheet>;
  if (!l) return <Sheet title="Listing" onClose={onClose}><Loader2 className="w-6 h-6 animate-spin mx-auto my-10 text-amber-300" /></Sheet>;

  const photos = l.photos.filter((p) => p.status === 'approved' || l.isMine);
  // 3D round V2: an approved 360° spin (the server sends buyers nothing else).
  const spinFrames = l.spin?.status === 'approved' ? l.spin.frames.map((f) => f.url).filter(Boolean) : [];
  // Improvements round 10 (VYA-I02): a quick ask sends in one tap with its own words.
  const send = async (text: string = msg) => {
    setBusy(true);
    setNotice(null);
    try {
      const q = qty.trim() ? Number(qty) : null;
      if (q !== null && q < l.minOrderQty) {
        setNotice(`Minimum order is ${qtyText(l.minOrderQty, l.unit)}.`);
        setBusy(false);
        return;
      }
      const r = await enquire(l.id, text.trim(), q);
      if (r.already) {
        // VYA-B16: one enquiry per item per day. Open the chat with these words
        // ready, so the buyer can still send them (they tap Send themselves).
        setNotice('You already asked about this today. Opening your chat with the seller, with your message ready to send.');
        window.setTimeout(() => navigate(`/chat/${r.conversationId}`, { state: { prefillMessage: text.trim() } }), 1200);
        return;
      }
      // Medium round 12 (JRN-B35): your enquiry goes into the chat as your
      // first message, so the seller sees what you asked.
      // Improvements round 10 (VYA-I01): it carries the price and the listing
      // link, which shows as a listing card in the chat.
      navigate(`/chat/${r.conversationId}`, {
        state: { autoSendMessage: enquiryText({ title: l.title, price: priceLine(l), quantity: q !== null ? qtyText(q, l.unit) : null, message: text, link: vyaporaListingLink(l.id) }) },
      });
    } catch (e: any) {
      setNotice(e instanceof VyaporaApiError ? e.message : "Couldn't send. Try again.");
      setBusy(false);
    }
  };
  const shareText = `${l.title} — ${priceLine(l)} on Vyapora (SkrimChat)`;
  const shareUrl = vyaporaListingLink(l.id);
  const share = async () => {
    if (navigator.share) {
      try { await navigator.share({ title: l.title, text: shareText, url: shareUrl }); return; }
      catch (e: any) { if (e?.name === 'AbortError') return; /* fall through to copying */ }
    }
    // VYA-B15: say so when the link couldn't be copied.
    try { await navigator.clipboard.writeText(`${shareText} ${shareUrl}`); setNotice('Link copied.'); }
    catch { setNotice("Couldn't copy the link. Try again."); }
  };

  return (
    <Sheet title={l.title} onClose={onClose}>
      {/* 3D round V2: turn the item round (frames download only after the tap). */}
      {spinOpen && spinFrames.length > 0 && <SpinViewer frames={spinFrames} title={l.title} onClose={() => setSpinOpen(false)} />}
      {!spinOpen && spinFrames.length > 0 && (
        <button type="button" onClick={() => setSpinOpen(true)} className="min-h-11 w-full rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-200 text-sm font-bold inline-flex items-center justify-center gap-2">
          <RotateCw className="w-4 h-4" /> Spin 360°
        </button>
      )}
      {!spinOpen && photos.length > 0 && (
        <div className="space-y-2">
          <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-white/5"><img src={photos[Math.min(idx, photos.length - 1)].url} alt="" className="w-full h-full object-cover" /></div>
          {photos.length > 1 && (
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {photos.map((p, i) => (
                <button key={p.id} onClick={() => setIdx(i)} className={`w-14 h-14 rounded-lg overflow-hidden shrink-0 border-2 ${i === idx ? 'border-amber-400' : 'border-transparent'}`}>
                  <img src={p.url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="space-y-1">
        <p className="text-xs text-white/50">
          {catLabel(catalog, l.category)}{l.subcategory ? ` › ${subLabel(catalog, l.subcategory)}` : ''}
          {l.listingType && <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-amber-400/15 text-amber-200 font-bold">{TYPE_EMOJI[l.listingType]} {typeLabel(catalog, l.listingType)}</span>}
        </p>
        <div className="rounded-2xl bg-white/5 p-3 space-y-1.5 text-sm">
          {l.retailPricePaise == null && l.bulkPricePaise == null ? (
            <p className="font-black text-amber-300">Ask the seller for price</p>
          ) : (
            <>
              {l.retailPricePaise != null && <p><span className="text-white/50">Price:</span> <b className="text-amber-300 text-lg">{rupees(l.retailPricePaise)}</b> / {l.unit}</p>}
              {l.bulkPricePaise != null && <p><span className="text-white/50">Bulk price:</span> <b className="text-amber-300">{rupees(l.bulkPricePaise)}</b> / {l.unit}{l.bulkMinQty ? ` (from ${qtyText(l.bulkMinQty, l.unit)})` : ''}</p>}
            </>
          )}
          <p><span className="text-white/50">Minimum order:</span> {qtyText(l.minOrderQty, l.unit)}</p>
          {l.availableQty != null && <p><span className="text-white/50">Available:</span> {qtyText(l.availableQty, l.unit)}</p>}
          {attributeLines(catalog, l).map((a) => <p key={a.label}><span className="text-white/50">{a.label}:</span> {a.value}</p>)}
          <p className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-white/50" />{[l.village, l.district, l.state].filter(Boolean).join(', ') || 'India'}</p>
        </div>
        {l.description && <p className="text-sm text-white/80 whitespace-pre-wrap pt-1">{l.description}</p>}
      </div>

      {l.shop && l.shopId && <ShopRow shop={l.shop} onOpen={() => onOpenShop(l.shopId!)} />}

      {!l.isMine && l.status === 'active' && (
        <div className="space-y-3 rounded-2xl border border-white/10 p-3">
          <p className="font-black text-sm">Send an enquiry</p>
          <div className="flex flex-wrap gap-1.5" aria-label="Quick questions">
            {QUICK_ASKS.map((a) => (
              <button key={a.id} disabled={busy} onClick={() => void send(a.text(l.title))}
                className="min-h-11 px-3 rounded-full bg-amber-400/15 border border-amber-400/40 text-amber-100 text-xs font-bold disabled:opacity-50">
                {a.label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-white/40">Tap a question to send it now, or write your own below.</p>
          <Field label={`Quantity (${l.unit})`}>
            <input value={qty} onChange={(e) => setQty(numInput(e.target.value, qty))} inputMode="decimal" className={inputCls} />
          </Field>
          <Field label="Message">
            <textarea value={msg} onChange={(e) => setMsg(e.target.value.slice(0, 1000))} rows={2} className={`${inputCls} resize-none`} />
          </Field>
          {notice && <p className="text-xs text-amber-300">{notice}</p>}
          <Btn onClick={() => void send()} disabled={busy || !msg.trim()}>
            <span className="inline-flex items-center gap-2"><MessageCircle className="w-4 h-4" /> {busy ? 'Sending…' : 'Get best price'}</span>
          </Btn>
          {l.shop?.phone && (
            <a href={`tel:${l.shop.phone}`} className="w-full py-3 rounded-2xl font-black text-sm bg-white/10 flex items-center justify-center gap-2">
              <Phone className="w-4 h-4" /> Call {l.shop.phone}
            </a>
          )}
        </div>
      )}
      {!l.isMine && l.status === 'sold_out' && (
        <p className="text-sm text-white/60 text-center">
          This item is sold out right now. {l.shopId ? "Open the seller's shop above to see what else they have" : 'Save it and check again later'}{l.shop?.phone ? ', or call them.' : '.'}
        </p>
      )}

      <SafetyTips tips={catalog.safetyTips} compact />

      <div className="flex justify-between text-xs text-white/60 pt-1">
        {!l.isMine ? (
          <button onClick={async () => {
            // VYA-B06: the heart only changes once the server has saved it.
            try { await setSaved(l.id, !l.saved); setL({ ...l, saved: !l.saved }); onChanged?.(); }
            catch (e: any) { setNotice(e instanceof VyaporaApiError ? e.message : "Couldn't save. Try again."); }
          }} className="min-h-11 flex items-center gap-1">
            {l.saved ? <BookmarkCheck className="w-4 h-4 text-amber-300" /> : <Bookmark className="w-4 h-4" />} {l.saved ? 'Saved' : 'Save'}
          </button>
        ) : <span>{l.views ?? 0} views · {l.enquiries ?? 0} enquiries</span>}
        {onSaveToFolder && (
          <button onClick={() => onSaveToFolder(l.id)} className="min-h-11 flex items-center gap-1"><FolderPlus className="w-4 h-4" /> Folder</button>
        )}
        <button onClick={share} className="min-h-11 flex items-center gap-1"><Share2 className="w-4 h-4" /> Share</button>
        <button onClick={() => setShareSheet(true)} className="min-h-11 flex items-center gap-1"><MessageCircle className="w-4 h-4" /> To a chat</button>
        {!l.isMine && <button onClick={() => setReporting(true)} className="min-h-11 flex items-center gap-1 text-orange-300/80"><Flag className="w-4 h-4" /> Report</button>}
      </div>
      {notice && !(!l.isMine && l.status === 'active') && <p className="text-xs text-amber-300 text-center">{notice}</p>}

      <PulseSendSheet
        isOpen={shareSheet}
        onClose={() => setShareSheet(false)}
        post={{ id: `listing_${l.id}`, caption: l.title }}
        linkShare={{ url: shareUrl, message: `About: ${l.title}\nPrice: ${priceLine(l)}\n${shareUrl}`, title: 'Share listing 🛍️' }}
        onShareComplete={() => {}}
      />
      {reporting && (
        <ReportSheet catalog={catalog} target={{ listingId: l.id }} name="this listing" onClose={() => setReporting(false)}
          onDone={(blocked, already) => { setReporting(false); onChanged?.(); if (blocked) onClose(); else setNotice(already ? 'You already reported this. Our team will check it.' : 'Thanks — our team will check it.'); }} />
      )}
    </Sheet>
  );
}

export function ShopSheet({ shopId, catalog, onClose, onOpenListing, onChanged }: { shopId: string; catalog: Catalog; onClose: () => void; onOpenListing: (id: string) => void; onChanged?: () => void }) {
  const [data, setData] = useState<{ shop: Shop; listings: Listing[]; reviews: Review[]; canReview: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const [reportingReview, setReportingReview] = useState<Review | null>(null);
  const [replyFor, setReplyFor] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    getShop(shopId).then((d) => {
      setData(d);
      // VYA-B21: your own review is ready to edit.
      const mine = d.reviews.find((r) => r.isMine);
      if (mine) { setRating(mine.rating); setText(mine.text || ''); }
    }).catch((e) => setError(e.message));
  }, [shopId]);
  if (error) return <Sheet title="Shop" onClose={onClose}><Empty emoji="🏪" title="Shop not available" text={error} /></Sheet>;
  if (!data) return <Sheet title="Shop" onClose={onClose}><Loader2 className="w-6 h-6 animate-spin mx-auto my-10 text-amber-300" /></Sheet>;
  const { shop } = data;
  const type = catalog.sellerTypes.find((t) => t.id === shop.sellerType)?.label;
  // VYA-B15: the server says when you own the shop.
  const isOwner = shop.isMine ?? false;
  const myReview = data.reviews.find((r) => r.isMine);
  const saveReply = async (reviewId: string) => {
    setBusy(true);
    try { const reviews = await replyToReview(reviewId, replyText.trim()); setData({ ...data, reviews }); setReplyFor(null); setNotice(null); }
    catch (e: any) { setNotice(e.message); }
    finally { setBusy(false); }
  };
  return (
    <Sheet title={shop.name} onClose={onClose}>
      <ShopRow shop={shop} />
      <div className="text-xs text-white/60 space-y-1">
        {type && <p>🏷️ {type}</p>}
        {shop.languages.length > 0 && <p>🗣️ Speaks {shop.languages.join(', ')}</p>}
        <p>📅 On Vyapora since {new Date(shop.memberSince).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</p>
        {shop.verified ? <p className="text-neon-blue">✔ Email/phone verified</p> : <p className="text-white/40">Not verified yet</p>}
        {shop.phone && <a href={`tel:${shop.phone}`} className="text-amber-300 font-bold">📞 {shop.phone}</a>}
      </div>
      {shop.about && <p className="text-sm text-white/80 whitespace-pre-wrap">{shop.about}</p>}
      <div>
        <p className="font-black text-sm mb-2">Listings ({data.listings.length})</p>
        {data.listings.length ? (
          <div className="grid grid-cols-2 gap-2">
            {data.listings.map((l) => <ListingCard key={l.id} listing={l} catalog={catalog} onOpen={() => onOpenListing(l.id)} />)}
          </div>
        ) : <p className="text-xs text-white/40">No listings right now.</p>}
      </div>
      <div className="space-y-2">
        <p className="font-black text-sm">Reviews ({data.reviews.length})</p>
        {data.canReview && (
          <div className="rounded-2xl bg-white/5 p-3 space-y-2">
            <p className="text-xs text-white/60">You've contacted this seller — how was it?</p>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" onClick={() => setRating(n)} aria-pressed={n <= rating} className={`w-11 h-11 inline-flex items-center justify-center text-2xl ${n <= rating ? 'text-amber-300' : 'text-white/45'}`} aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`}>★</button>)}
            </div>
            <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 500))} rows={2} placeholder="Quality, price, delivery… (optional)" className={`${inputCls} resize-none`} />
            <Btn disabled={!rating || busy} onClick={async () => {
              setBusy(true);
              if (busy) return;
              try {
                const reviews = await reviewShop(shopId, rating, text);
                setData({ ...data, reviews });
                setNotice('Thanks for your review!');
                // VYA-B21: the star rating at the top updates too.
                getShop(shopId).then(setData).catch(() => {});
              } catch (e: any) { setNotice(e.message); }
              finally { setBusy(false); }
            }}>{busy ? 'Posting…' : myReview ? 'Update review' : 'Post review'}</Btn>
          </div>
        )}
        {notice && <p className="text-xs text-amber-300">{notice}</p>}
        {data.reviews.length === 0 ? <p className="text-xs text-white/40">No reviews yet. Buyers can review once the seller has answered them or they've accepted a quote.</p> : data.reviews.map((r) => (
          <div key={r.id} className="rounded-xl bg-white/5 p-2.5 text-xs space-y-1">
            <p className="font-bold">{r.name}{r.isMine ? ' (you)' : ''} <span className="text-amber-300">{'★'.repeat(r.rating)}</span>
              {r.createdAt && <span className="ml-1.5 font-normal text-white/40">{new Date(r.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</span>}
            </p>
            {r.text && <p className="text-white/70">{r.text}</p>}
            {r.sellerReply && replyFor !== r.id && (
              <p className="border-l-2 border-amber-400/50 pl-2 text-white/60"><b className="text-white/80">Seller's answer:</b> {r.sellerReply}</p>
            )}
            {isOwner && replyFor === r.id ? (
              <div className="space-y-1.5 pt-1">
                <textarea value={replyText} onChange={(e) => setReplyText(e.target.value.slice(0, 500))} rows={2} placeholder="Answer this review (everyone can see it)" className={`${inputCls} resize-none`} />
                <div className="flex gap-2">
                  <Btn tone="ghost" onClick={() => setReplyFor(null)}>Cancel</Btn>
                  <Btn disabled={busy} onClick={() => saveReply(r.id)}>{busy ? 'Saving…' : replyText.trim() ? 'Save answer' : 'Remove answer'}</Btn>
                </div>
              </div>
            ) : (
              <div className="flex gap-3 pt-0.5 text-white/50">
                {isOwner && <button onClick={() => { setReplyFor(r.id); setReplyText(r.sellerReply || ''); }} className="min-h-11 font-bold text-amber-300/90">{r.sellerReply ? 'Edit answer' : 'Answer'}</button>}
                {!r.isMine && <button onClick={() => setReportingReview(r)} className="min-h-11 flex items-center gap-0.5 text-orange-300/80"><Flag className="w-3 h-3" /> Report</button>}
              </div>
            )}
          </div>
        ))}
      </div>
      {!isOwner && (
        <button onClick={() => setReporting(true)} className="min-h-11 text-xs text-orange-300/80 flex items-center gap-1"><Flag className="w-4 h-4" /> Report this seller</button>
      )}
      {reporting && <ReportSheet catalog={catalog} target={{ shopId: shop.shopId }} name={shop.name} onClose={() => setReporting(false)} onDone={(blocked, already) => { setReporting(false); if (blocked) { onChanged?.(); onClose(); } else setNotice(already ? 'You already reported this seller. Our team will check it.' : 'Thanks — our team will check it.'); }} />}
      {reportingReview && (
        <ReportSheet catalog={catalog} target={{ reviewId: reportingReview.id }} name="this review" onClose={() => setReportingReview(null)}
          onDone={async (_blocked, already) => {
            setReportingReview(null);
            setNotice(already ? 'You already reported this review. Our team will check it.' : 'Thanks — our team will check it.');
            try { setData(await getShop(shopId)); } catch { /* keep what's shown */ }
          }} />
      )}
    </Sheet>
  );
}
