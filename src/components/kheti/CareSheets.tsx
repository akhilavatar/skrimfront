/**
 * Kheti Duniya — round 7 places: the compost pit, the cowshed (animals and the
 * jeevamrut drum), the bee boxes, the farm pond, the mandi, the seed keeper's
 * beejamrut, and neem spray at home.
 */
import { CROPS } from '../../lib/kheti/crops';
import { BREW_DAYS, DRIP_PRICE, MAX_PERCHES, PERCH_PRICE, PIT_DAYS, WELL_BUCKETS, type Farm, type Result } from '../../lib/kheti/farm';
import { adopt, brewJeevamrut, fillPit, makeNeem, priceOf, putPerch, sell, treatSeeds, type AnimalId } from '../../lib/kheti/care';
import type { Tf } from '../../lib/kheti/i18n';
import type { SpotId } from '../../lib/kheti/map';
import { Btn } from './Sheet';

type Act = (fn: (f: Farm) => Result) => void;

const Stat = ({ emoji, label, value }: { emoji: string; label: string; value: string | number }) => (
  <div className="bg-white/5 rounded-xl px-3 py-2"><p className="text-[11px] text-white/60">{emoji} {label}</p><p className="font-semibold">{value}</p></div>
);

export function Stock({ t, farm }: { t: Tf; farm: Farm }) {
  const c = farm.care!;
  return (
    <div className="grid grid-cols-3 gap-2 text-sm">
      <Stat emoji="🌾" label={t('stalks')} value={c.stalks} />
      <Stat emoji="💩" label={t('dung')} value={Math.floor(c.dung)} />
      <Stat emoji="🟤" label={t('compostReady')} value={c.compost} />
      <Stat emoji="🫙" label={t('jeevamrutDoses')} value={c.brew.doses} />
      <Stat emoji="🌿" label={t('neemDoses')} value={c.neem} />
      <Stat emoji="₹" label={t('rupees')} value={c.rupees} />
    </div>
  );
}

export function CareSheet({ t, spot, farm, act, slot }: { t: Tf; spot: SpotId; farm: Farm; act: Act; slot: number }) {
  const c = farm.care!;
  const animal = (a: AnimalId, emoji: string) => (
    <div className="flex items-center gap-3 bg-white/5 rounded-xl p-3">
      <span className="text-2xl" aria-hidden>{emoji}</span>
      <div className="flex-1"><p className="font-semibold">{t(`an_${a}`)}</p><p className="text-xs text-white/60">{t(`anWhy_${a}`)}</p></div>
      {c.animals[a] ? <span className="text-xs text-lime-300">✓ {t('onFarm')}</span> : <Btn small kind="main" onClick={() => act((f) => adopt(f, a))}>{t('bring')}</Btn>}
    </div>
  );
  switch (spot) {
    case 'compost':
      return (
        <div className="space-y-3 text-sm">
          <p className="text-white/70">{t('pitIntro')}</p>
          <Stock t={t} farm={farm} />
          {c.pit.fill > 0 ? <p className="text-amber-200">{t('pitRotting', { n: c.pit.fill, d: PIT_DAYS - c.pit.days })}</p>
            : <Btn kind="main" onClick={() => act(fillPit)}>{t('pitFill')}</Btn>}
          <p className="text-xs text-white/50">{t('pitHow')}</p>
        </div>
      );
    case 'cowshed':
      return (
        <div className="space-y-3 text-sm">
          {animal('cow', '🐄')}
          {animal('goats', '🐐')}
          {animal('hens', '🐓')}
          {c.animals.cow && c.hungry && <p className="text-amber-300 text-xs">{t('cowHungry')}</p>}
          <div className="rounded-xl bg-white/5 p-3 space-y-2">
            <p className="font-semibold">🫙 {t('drum')}</p>
            <p className="text-xs text-white/60">{t('drumHow')}</p>
            {c.brew.days > 0 ? <p className="text-amber-200 text-xs">{t('c_brewing', { n: BREW_DAYS - c.brew.days + 1 })}</p>
              : <Btn kind="soft" onClick={() => act(brewJeevamrut)}>{t('brew')}</Btn>}
          </div>
          <Stock t={t} farm={farm} />
        </div>
      );
    case 'bees':
      return <div className="space-y-3 text-sm">{animal('bees', '🐝')}<p className="text-xs text-white/60">{t('beesHow')}</p></div>;
    case 'pond':
      return (
        <div className="space-y-3 text-sm">
          <p className="text-white/70">{t('pondIntro')}</p>
          <div className="h-3 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-sky-400" style={{ width: `${c.pond}%` }} /></div>
          <p>{t('pondLevel', { n: Math.round(c.pond) })}</p>
          <p className="text-xs text-white/60">{t('wellLeft', { n: Math.max(0, WELL_BUCKETS - (c.well.day === farm.day ? c.well.used : 0)), total: WELL_BUCKETS })}</p>
        </div>
      );
    case 'mandi': {
      const store = Object.entries(farm.store).filter(([, kg]) => kg > 0);
      return (
        <div className="space-y-3 text-sm">
          <p className="text-white/70">{t('mandiIntro', { n: c.rupees })}</p>
          {store.length ? (
            <ul className="space-y-1.5">{store.map(([id, kg]) => (
              <li key={id} className="flex items-center gap-2 bg-white/5 rounded-xl px-3 py-2">
                <span aria-hidden>{CROPS[id].emoji}</span>
                <span className="flex-1">{CROPS[id].name} · {t('kg', { n: kg })}<br /><span className="text-[11px] text-white/60">{t('priceToday', { n: priceOf(id, slot) })}</span></span>
                <Btn small onClick={() => act((f) => sell(f, id, 1, slot))}>{t('sell1')}</Btn>
                <Btn small kind="soft" onClick={() => act((f) => sell(f, id, kg, slot))}>{t('sellAll')}</Btn>
              </li>
            ))}</ul>
          ) : <p className="text-white/60">{t('storeEmpty')}</p>}
          <div className="rounded-xl bg-white/5 p-3 space-y-2">
            <p className="font-semibold">🛒 {t('buy')}</p>
            <p className="text-xs text-white/60">{t('dripHow', { n: DRIP_PRICE })}</p>
            <div className="flex items-center gap-2"><span className="flex-1 text-xs">🪶 {t('perchBuy', { n: PERCH_PRICE, have: c.perches, max: MAX_PERCHES })}</span><Btn small onClick={() => act(putPerch)} disabled={c.perches >= MAX_PERCHES}>{t('put')}</Btn></div>
          </div>
          <p className="text-[11px] text-white/45">{t('playMoney')}</p>
        </div>
      );
    }
    case 'seedKeeper':
      return (
        <div className="space-y-3 text-sm">
          <p className="text-white/70">{t('about_seedKeeper')}</p>
          <div className="rounded-xl bg-white/5 p-3 space-y-2">
            <p className="font-semibold">🧪 {t('beejamrutTitle')}</p>
            <p className="text-xs text-white/60">{t('beejamrutHow', { n: c.treated })}</p>
            <Btn kind="soft" onClick={() => act(treatSeeds)}>{t('treat')}</Btn>
          </div>
        </div>
      );
    default:
      return null;
  }
}

/** At home: neem spray (once a world day). */
export function NeemMaker({ t, act, farm }: { t: Tf; act: Act; farm: Farm }) {
  const c = farm.care!;
  return (
    <div className="rounded-xl bg-white/5 p-3 space-y-2 text-sm">
      <p className="font-semibold">🌿 {t('neemTitle')}</p>
      <p className="text-xs text-white/60">{t('neemHow')}</p>
      <Btn kind="soft" onClick={() => act(makeNeem)} disabled={c.neemDay === farm.day}>{c.neemDay === farm.day ? t('c_neemTomorrow') : t('neemMake')}</Btn>
    </div>
  );
}
