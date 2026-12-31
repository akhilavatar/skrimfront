/**
 * Skrim Rail live-map round 1 — the "Demo" mark. Anything made up for testing
 * carries it, so nobody plans a real trip with it.
 */
import { FlaskConical } from 'lucide-react';
import { useT } from '../../lib/rail/i18n';

export function RailDemoBadge() {
  const { t } = useT();
  return <span className="inline-flex shrink-0 items-center rounded-full bg-amber-300 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-black">{t('demo')}</span>;
}

/** The full line, for a page about one made-up train or station. */
export function RailDemoNote() {
  const { t } = useT();
  return (
    <p role="note" className="flex items-center gap-2 rounded-2xl border border-amber-300/40 bg-amber-300/10 px-3 py-2 text-xs text-amber-100">
      <FlaskConical className="h-4 w-4 shrink-0" aria-hidden /> <span><b>{t('demo')}.</b> {t('demoLine')}</span>
    </p>
  );
}
