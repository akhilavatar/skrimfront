/**
 * Skrim Rail live-map round 3 — a station in 3D, by day or night.
 */
import { Suspense, lazy, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MapPin, Moon, Sun } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { RailDemoBadge } from '../components/rail/RailDemoBadge';
import { RailHeader } from '../components/rail/RailHeader';
import { getStation, RailApiError, type StationRow } from '../lib/railApi';
import { can3D } from '../lib/threeD';
import { useT } from '../lib/rail/i18n';

const RailStation3D = lazy(() => import('../components/rail/RailStation3D'));

/** After dark in India, start at night. */
export function darkInIndia(nowMs = Date.now()): boolean {
  const h = ((nowMs / 3_600_000 + 5.5) % 24 + 24) % 24;
  return h < 6 || h >= 18.5;
}

export default function RailStation3DScreen() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const { t } = useT();
  const [station, setStation] = useState<StationRow | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [able, setAble] = useState(can3D);
  const [night, setNight] = useState(darkInIndia);

  useEffect(() => {
    let alive = true;
    setErr(null);
    setStation(null);
    getStation(code)
      .then((d) => { if (alive) setStation(d.station); })
      .catch((e: unknown) => { if (alive) setErr(e instanceof RailApiError && e.status === 404 ? t('notFound') : e instanceof Error ? e.message : t('loadFailed')); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- t is a new function each render
  }, [code]);

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white">
      <RailHeader
        title={station?.name ?? code}
        sub={t('st3dTitle')}
        right={able && station ? (
          <button type="button" onClick={() => setNight((v) => !v)} aria-label={night ? t('st3dDay') : t('st3dNight')} className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
            {night ? <Sun className="w-5 h-5 text-amber-200" /> : <Moon className="w-5 h-5 text-white/70" />}
          </button>
        ) : undefined}
      />
      <div className="relative flex-1 min-h-0">
        {err && <div className="px-4 py-10"><EmptyState icon={MapPin} title={err} /></div>}
        {!err && !able && <div className="px-4 py-10"><EmptyState icon={MapPin} title={t('no3d')} line={t('no3dLine')} actionLabel={t('openStation')} onAction={() => navigate(`/rail/station/${encodeURIComponent(code)}`)} /></div>}
        {!err && able && station && (
          <>
            <Suspense fallback={<div className="absolute inset-0 animate-pulse bg-white/5" role="status" aria-label={t('st3dTitle')} />}>
              <RailStation3D station={station} kind="Express" night={night} label={t('st3dLabel', { a: station.name })} onFail={() => setAble(false)} />
            </Suspense>
            <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
              <p className="rounded-full bg-black/60 px-3 py-1.5 text-[11px] text-white/80">{t('st3dHint')}</p>
              {station.demo && <RailDemoBadge />}
            </div>
            <p className="pointer-events-none absolute inset-x-0 bottom-[calc(var(--bottom-nav-h,0px)+0.75rem)] text-center text-[11px] text-white drop-shadow">{t('st3dOwn')}</p>
          </>
        )}
      </div>
    </div>
  );
}
