/**
 * Skrim Rail round 6 — the bar that shows while this phone is sharing its
 * place on a train: what's happening, how many places have gone, and Stop.
 * If the server has a journey open that this phone isn't sharing (the page
 * was reloaded), it offers to carry on from here or stop.
 */
import React, { useEffect, useState } from 'react';
import { Radio } from 'lucide-react';
import { getActiveJourney, getTrain, endJourney, type Journey } from '../../lib/railApi';
import { railSharing, type SharingState } from '../../lib/rail/sharing';
import { useT } from '../../lib/rail/i18n';

export function useRailSharing(): SharingState {
  const [s, setS] = useState<SharingState>(railSharing.get());
  useEffect(() => railSharing.subscribe(setS), []);
  return s;
}

export function RailSharingBar() {
  const { t } = useT();
  const s = useRailSharing();
  const [orphan, setOrphan] = useState<Journey | null>(null);

  useEffect(() => {
    if (s.journey) { setOrphan(null); return; }
    let live = true;
    getActiveJourney().then((j) => { if (live) setOrphan(j); }).catch(() => undefined);
    return () => { live = false; };
  }, [s.journey]);

  const resume = async (j: Journey) => {
    const tr = await getTrain(j.trainNumber).catch(() => null);
    const dest = tr?.stops.find((x) => x.code === j.toCode);
    railSharing.start(j, { dest: dest && dest.lat !== null && dest.lon !== null ? [dest.lon, dest.lat] : null, notice: { title: t('bgTitle'), message: t('bgMessage', { n: j.trainNumber }) } });
  };

  if (!s.journey && s.endedReason && s.status === 'idle') {
    return (
      <div role="status" className="mx-4 mt-3 rounded-2xl bg-emerald-400/10 border border-emerald-300/30 px-3 py-2 text-xs text-emerald-100">
        {s.endedReason === 'arrived' ? t('arrivedStop') : t('serverStop')}
      </div>
    );
  }
  if (!s.journey && orphan) {
    return (
      <div className="mx-4 mt-3 rounded-2xl bg-white/5 border border-white/10 px-3 py-2 flex items-center gap-2">
        <p className="flex-1 text-xs text-white/80">{t('resumeLine', { n: orphan.trainNumber })}</p>
        <button type="button" onClick={() => void resume(orphan)} className="min-h-9 px-3 rounded-full bg-neon-blue text-black text-xs font-black">{t('resume')}</button>
        <button type="button" onClick={() => { void endJourney(orphan.id).then(() => setOrphan(null)); }} className="min-h-9 px-3 rounded-full bg-white/10 text-xs font-bold">{t('stopShare')}</button>
      </div>
    );
  }
  if (!s.journey) return null;
  const line = s.status === 'no_permission' ? t('noPermission')
    : s.status === 'unsupported' ? t('unsupported')
    : s.status === 'error' ? t('locError')
    : s.status === 'waiting_fix' ? t('sharingWait')
    : s.queued >= 20 ? t('queuedN', { n: s.queued })
    : t('sharingSent', { n: s.sent });
  return (
    <div className="mx-4 mt-3 rounded-2xl bg-emerald-400/10 border border-emerald-300/30 px-3 py-2 flex items-center gap-3" role="status">
      <Radio className="w-5 h-5 text-emerald-300 shrink-0 animate-pulse" aria-hidden />
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold text-emerald-100 truncate">{t('sharingOn', { n: s.journey.trainNumber })}</p>
        <p className="text-[11px] text-emerald-100/70">{line}</p>
      </div>
      <button type="button" onClick={() => void railSharing.stop('user')} className="min-h-9 px-3 rounded-full bg-white/10 text-xs font-bold text-white">{t('stopShare')}</button>
    </div>
  );
}
