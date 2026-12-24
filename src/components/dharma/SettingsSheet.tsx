/**
 * Dharmakshetra — settings: sound, music, fewer effects, picture quality
 * and the game language (the same one for all games).
 */
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { LANGS, setLang, useDharmaT } from '../../lib/dharma/i18n';
import { loadSound, saveSound } from '../../lib/dharma/sound';
import { loadLight, loadMusic, loadQuality, saveLight, saveMusic, saveQuality, type Quality } from '../../lib/dharma/settings';

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const { t, lang } = useDharmaT();
  const [sound, setSound] = useState(loadSound);
  const [light, setLight] = useState(loadLight);
  const [music, setMusic] = useState(loadMusic);
  const [quality, setQuality] = useState<Quality>(loadQuality);
  const row = (label: string, line: string, on: boolean, flip: () => void) => (
    <button onClick={flip} role="switch" aria-checked={on} className="w-full flex items-center gap-3 rounded-2xl bg-white/5 border border-white/10 p-3 mb-2 text-left">
      <span className="flex-1"><span className="block text-white font-black text-sm">{label}</span><span className="block text-white/55 text-xs">{line}</span></span>
      <span className={`w-12 h-7 rounded-full p-1 ${on ? 'bg-lime-500' : 'bg-white/20'}`}><span className={`block w-5 h-5 rounded-full bg-white transition-transform ${on ? 'translate-x-5' : ''}`} /></span>
    </button>
  );
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('settings')} className="fixed inset-0 z-[300] bg-black/70 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm bg-[#1c1410] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg mb-3">{t('settings')}</p>
        {row(t('sound'), t('soundLine'), sound, () => { const v = !sound; setSound(v); saveSound(v); })}
        {row(t('music'), t('musicLine'), music, () => { const v = !music; setMusic(v); saveMusic(v); })}
        {row(t('lightMode'), t('lightLine'), light, () => { const v = !light; setLight(v); saveLight(v); })}
        <p className="text-white font-black text-sm mt-3 mb-2">{t('quality')}</p>
        <div className="grid grid-cols-2 gap-2">
          {(['auto', 'low', 'medium', 'high'] as Quality[]).map((q) => (
            <button key={q} onClick={() => { setQuality(q); saveQuality(q); }} aria-pressed={quality === q}
              className={`px-3 py-2 rounded-xl text-xs font-bold border text-left ${quality === q ? 'bg-amber-300 text-black border-amber-300' : 'bg-white/5 text-white border-white/10'}`}>{t(`quality_${q}`)}</button>
          ))}
        </div>
        <p className="text-white/45 text-[11px] mt-1">{t('qualityNote')}</p>
        <p className="text-white font-black text-sm mt-3 mb-2">{t('language')}</p>
        <div className="flex flex-wrap gap-2">
          {LANGS.map((l) => (
            <button key={l.code} onClick={() => setLang(l.code)} aria-pressed={lang === l.code}
              className={`px-3 py-2 rounded-xl text-sm font-bold border ${lang === l.code ? 'bg-amber-300 text-black border-amber-300' : 'bg-white/5 text-white border-white/10'}`}>{l.name}</button>
          ))}
        </div>
        <p className="text-white/55 text-[11px] mt-3">ℹ️ {t('ageNote')} · {t('ageNoteLine')}</p>
        <button onClick={onClose} className="w-full mt-4 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">{t('close')}</button>
      </div>
    </div>,
    document.body,
  );
}
