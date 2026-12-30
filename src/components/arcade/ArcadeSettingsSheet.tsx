/**
 * The arcade kit: a game's settings. The things you can pick (each says how
 * many levels open it), picture quality for cheap phones and the language
 * (one choice for all the games).
 */
import { Lock, X } from 'lucide-react';
import { LANGS, setLang, type Lang } from '../../lib/arcade/i18n';
import { optionOpen, saveSettings, type Quality, type Settings } from '../../lib/arcade/settings';
import type { ArcadeSpec } from '../../lib/arcade/spec';
import { FeelSwitches } from './FeelSwitches';

export function ArcadeSettingsSheet<L>({ spec, settings, done, onChange, onClose }: { spec: ArcadeSpec<L>; settings: Settings; done: number; onChange: (s: Settings) => void; onClose: () => void }) {
  const { t, lang } = spec.useT();
  const set = (s: Settings) => { saveSettings(spec.settingsKey, s); onChange(s); };
  const on = (on: boolean) => (on ? 'text-black' : 'bg-white/5 text-white/70');
  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#18181b] p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center mb-3">
          <h2 className="flex-1 text-white font-black text-lg">{t('gearTitle')}</h2>
          <button onClick={onClose} aria-label={t('back')} className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center"><X className="w-5 h-5 text-white" /></button>
        </div>
        {(spec.picks ?? []).map((g) => (
          <div key={g.key} className="mb-4">
            <p className="text-white/70 text-xs font-bold mb-2">{t(`pick_${g.key}`)}</p>
            <div className="grid grid-cols-2 gap-2">
              {g.options.map((o) => {
                const open = optionOpen(o, done), chosen = settings.picks[g.key] === o.id;
                return (
                  <button key={o.id} disabled={!open} onClick={() => set({ ...settings, picks: { ...settings.picks, [g.key]: o.id } })} className={`rounded-2xl p-3 text-left border ${chosen ? 'bg-white/10' : 'bg-white/5 border-transparent'} ${open ? '' : 'opacity-50'}`} style={chosen ? { borderColor: spec.accent } : undefined}>
                    {o.swatch && <span className="flex gap-1 mb-1">{o.swatch.map((c) => <span key={c} className="w-4 h-4 rounded-full" style={{ background: c }} />)}</span>}
                    <span className="block text-white text-xs font-bold">{t(`${g.key}_${o.id}`)}</span>
                    {!open && <span className="flex items-center gap-1 text-white/50 text-[10px]"><Lock className="w-3 h-3" />{t('opensAfter', { n: o.opensAt })}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <p className="text-white/70 text-xs font-bold mb-2">{t('quality')}</p>
        <div className="grid grid-cols-4 gap-1.5">
          {(['auto', 'low', 'medium', 'high'] as Quality[]).map((q) => (
            <button key={q} onClick={() => set({ ...settings, quality: q })} className={`py-2 rounded-xl text-[11px] font-bold ${on(settings.quality === q)}`} style={settings.quality === q ? { background: spec.accent } : undefined}>{t(`q_${q}`)}</button>
          ))}
        </div>
        <p className="text-white/50 text-[11px] mt-1">{t('qualityLine')}</p>
        <FeelSwitches lang={lang} accent={spec.accent} />
        <p className="text-white/70 text-xs font-bold mt-4 mb-2">{t('language')}</p>
        <div className="grid grid-cols-5 gap-1.5">
          {LANGS.map((l) => (
            <button key={l.code} onClick={() => setLang(l.code as Lang)} className={`py-2 rounded-xl text-[11px] font-bold ${on(lang === l.code)}`} style={lang === l.code ? { background: spec.accent } : undefined}>{l.name}</button>
          ))}
        </div>
        {lang !== 'en' && <p className="text-white/50 text-[11px] mt-1">{t('nativeNote')}</p>}
      </div>
    </div>
  );
}
