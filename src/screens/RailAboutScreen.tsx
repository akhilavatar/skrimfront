/**
 * Skrim Rail — "About data": where every piece of data comes from, its
 * licence and the credit it asks for, plus the line that Skrim Rail isn't
 * part of Indian Railways. The list comes from the server's data-source
 * register (rail_data_sources), so a new source shows up here when imported.
 */
import React, { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { RailHeader } from '../components/rail/RailHeader';
import { getRailStatus, type RailSource } from '../lib/railApi';
import { useT } from '../lib/rail/i18n';

export default function RailAboutScreen() {
  const { t } = useT();
  const [sources, setSources] = useState<RailSource[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    getRailStatus()
      .then((s) => setSources(s?.sources ?? []))
      .catch((e: Error) => setErr(e.message || t('loadFailed')));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- t is a new function each render
  }, []);

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <RailHeader title={t('aboutData')} sub={t('title')} />
      <main className="px-4 pt-4 flex flex-col gap-4">
        <p className="text-sm text-white/80 leading-relaxed">{t('notAffiliated')}</p>
        <p className="text-xs text-white/60 leading-relaxed">{t('mapCredits')}</p>
        {err && <p className="text-sm text-amber-200" role="alert">{err}</p>}
        {sources && (
          <ul className="flex flex-col gap-3">
            {sources.map((s) => (
              <li key={s.id} className="rounded-2xl bg-white/5 border border-white/10 p-3">
                <p className="text-sm font-bold">{s.name}</p>
                <p className="text-xs text-white/70 mt-1">{s.attribution}</p>
                <p className="text-xs text-white/50 mt-1">{s.licence} · {s.version}</p>
                {s.url && /^https:\/\//.test(s.url) && (
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs text-neon-blue min-h-8">
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden /> {s.url.replace(/^https:\/\//, '')}
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
