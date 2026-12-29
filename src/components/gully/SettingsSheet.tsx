/**
 * Gully Cricket Super Over — settings: sound, light mode, picture quality
 * and the game language (the same one for all games).
 */
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { LANGS, setLang, useGullyT } from '../../lib/gully/i18n';
import { loadSound, saveSound } from '../../lib/gully/sound';
import { loadLefty, loadLight, loadQuality, loadRing, loadVibe, saveLefty, saveLight, saveQuality, saveRing, saveVibe, type Quality } from '../../lib/gully/settings';

export function SettingsSheet({ onClose, onHow }: { onClose: () => void; onHow?: () => void }) {
  const { t, lang } = useGullyT();
  const [sound, setSound] = useState(loadSound);
  const [light, setLight] = useState(loadLight);
  const [quality, setQuality] = useState<Quality>(loadQuality);
  const [vibe, setVibe] = useState(loadVibe);
  const [lefty, setLefty] = useState(loadLefty);
  const [ring, setRing] = useState(loadRing);
  const row = (label: string, line: string, on: boolean, flip: () => void) => (
    <button onClick={flip} role="switch" aria-checked={on} className="w-full flex items-center gap-3 rounded-2xl bg-white/5 border border-white/10 p-3 mb-2 text-left">
      <span className="flex-1"><span className="block text-white font-black text-sm">{label}</span><span className="block text-white/55 text-xs">{line}</span></span>
      <span className={`w-12 h-7 rounded-full p-1 ${on ? 'bg-lime-500' : 'bg-white/20'}`}><span className={`block w-5 h-5 rounded-full bg-white transition-transform ${on ? 'translate-x-5' : ''}`} /></span>
    </button>
  );
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('settings')} className="fixed inset-0 z-[300] bg-black/70 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto overscroll-contain bg-[#1c1917] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-[calc(env(safe-area-inset-bottom)+2rem)]" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg mb-3">{t('settings')}</p>
        {row(t('sound'), t('soundLine'), sound, () => { const v = !sound; setSound(v); saveSound(v); })}
        {row(t('lightMode'), t('lightLine'), light, () => { const v = !light; setLight(v); saveLight(v); })}
        {row(t('vibe'), t('vibeLine'), vibe, () => { const v = !vibe; setVibe(v); saveVibe(v); })}
        {row(t('ringSet'), t('ringLine'), ring, () => { const v = !ring; setRing(v); saveRing(v); })}
        {row(t('lefty'), t('leftyLine'), lefty, () => { const v = !lefty; setLefty(v); saveLefty(v); })}
        {onHow && <button onClick={onHow} className="w-full flex items-center gap-3 rounded-2xl bg-white/5 border border-white/10 p-3 mb-2 text-left"><span className="flex-1 text-white font-black text-sm">❓ {t('howToPlay')}</span><span className="text-white/40 text-xs">›</span></button>}
        <p className="text-white font-black text-sm mt-3 mb-2">{t('quality')}</p>
        <div className="grid grid-cols-2 gap-2">
          {(['auto', 'low', 'medium', 'high'] as Quality[]).map((q) => (
            <button key={q} onClick={() => { setQuality(q); saveQuality(q); }} aria-pressed={quality === q}
              className={`px-3 py-2 rounded-xl text-xs font-bold border text-left ${quality === q ? 'bg-amber-300 text-black border-amber-300' : 'bg-white/5 text-white border-white/10'}`}>{t(`q_${q}`)}</button>
          ))}
        </div>
        {quality === 'high' && <p className="text-amber-200/80 text-[11px] mt-2">{t('highNote')}</p>}
        <p className="text-white/45 text-[11px] mt-1">{t('qualityNote')}</p>
        <p className="text-white font-black text-sm mt-3 mb-2">{t('language')}</p>
        <div className="flex flex-wrap gap-2">
          {LANGS.map((l) => (
            <button key={l.code} onClick={() => setLang(l.code)} aria-pressed={lang === l.code}
              className={`px-3 py-2 rounded-xl text-sm font-bold border ${lang === l.code ? 'bg-amber-300 text-black border-amber-300' : 'bg-white/5 text-white border-white/10'}`}>{l.name}</button>
          ))}
        </div>
        <button onClick={onClose} className="w-full mt-4 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">{t('close')}</button>
      </div>
    </div>,
    document.body,
  );
}
