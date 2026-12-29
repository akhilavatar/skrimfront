/**
 * UPI Scam Buster — settings: Parents mode (bigger text and buttons, twice
 * the time), sound, and the game language (the same one for all games).
 */
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { loadLight, loadParents, saveLight, saveParents } from '../../lib/scam/learn';
import { LANGS, setLang } from '../../lib/scam/i18n';
import { loadSound, saveSound } from '../../lib/scam/sound';
import { useScamT } from '../../lib/scam/i18n';
import { loadScamPicture, saveScamPicture, type ScamPicture } from '../../lib/scam/picture';
import { can3D } from '../../lib/threeD';
import { loadContrast, loadLessMotion, loadReadAloud, loadVibrate, saveContrast, saveLessMotion, saveReadAloud, saveVibrate } from '../../lib/scam/access';

export function SettingsSheet({ onClose, onParents, onHowTo }: { onClose: () => void; onParents?: (on: boolean) => void; onHowTo?: () => void }) {
  const { t, lang } = useScamT();
  const [parents, setParents] = useState(loadParents);
  const [light, setLight] = useState(loadLight);
  const [sound, setSound] = useState(loadSound);
  const [pic, setPic] = useState(loadScamPicture);
  const [can3d] = useState(can3D);
  const [vib, setVib] = useState(loadVibrate);
  const [read, setRead] = useState(() => loadReadAloud(loadParents()));
  const [still, setStill] = useState(loadLessMotion);
  const [contrast, setContrast] = useState(loadContrast);
  const row = (label: string, line: string, on: boolean, flip: () => void) => (
    <button onClick={flip} role="switch" aria-checked={on} className="w-full flex items-center gap-3 rounded-2xl bg-white/5 border border-white/10 p-3 mb-2 text-left">
      <span className="flex-1"><span className="block text-white font-black text-sm">{label}</span><span className="block text-white/55 text-xs">{line}</span></span>
      <span className={`w-12 h-7 rounded-full p-1 ${on ? 'bg-lime-500' : 'bg-white/20'}`}><span className={`block w-5 h-5 rounded-full bg-white transition-transform ${on ? 'translate-x-5' : ''}`} /></span>
    </button>
  );
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('settings')} className="fixed inset-0 z-[300] bg-black/70 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm max-h-[88dvh] overflow-y-auto overscroll-contain bg-[#0f1a24] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg mb-3">{t('settings')}</p>
        {onHowTo && (
          <button onClick={onHowTo} className="w-full flex items-center gap-3 rounded-2xl bg-sky-300/10 border border-sky-300/30 p-3 mb-2 text-left">
            <span className="text-xl" aria-hidden="true">❓</span>
            <span className="flex-1"><span className="block text-white font-black text-sm">{t('howTo')}</span><span className="block text-white/55 text-xs">{t('howToLine')}</span></span>
          </button>
        )}
        {row(t('parents'), t('parentsLine'), parents, () => { const v = !parents; setParents(v); saveParents(v); onParents?.(v); })}
        {row(t('sound'), t('soundLine'), sound, () => { const v = !sound; setSound(v); saveSound(v); })}
        {row(t('vibrate'), t('vibrateLine'), vib, () => { const v = !vib; setVib(v); saveVibrate(v); })}
        {row(t('readAloud'), t('readAloudLine'), read, () => { const v = !read; setRead(v); saveReadAloud(v); })}
        {row(t('lessMotion'), t('lessMotionLine'), still, () => { const v = !still; setStill(v); saveLessMotion(v); })}
        {row(t('contrast'), t('contrastLine'), contrast, () => { const v = !contrast; setContrast(v); saveContrast(v); })}
        {row(t('lightMode'), t('lightModeLine'), light, () => { const v = !light; setLight(v); saveLight(v); })}
        <div className="rounded-2xl bg-white/5 border border-white/10 p-3 mb-2">
          <span className="block text-white font-black text-sm">{t('picture')}</span>
          <span className="block text-white/55 text-xs mb-2">{light ? t('pic_lightOn') : can3d ? t('pictureLine') : t('pic_no3d')}</span>
          {can3d && !light && (
            <div className="flex gap-2" role="radiogroup" aria-label={t('picture')}>
              {(['flat', 'medium', 'high'] as ScamPicture[]).map((p) => (
                <button key={p} role="radio" aria-checked={pic === p} onClick={() => { setPic(p); saveScamPicture(p); }}
                  className={`flex-1 py-2 rounded-xl text-sm font-bold border ${pic === p ? 'bg-sky-300 text-black border-sky-300' : 'bg-white/5 text-white border-white/10'}`}>{t(`pic_${p}`)}</button>
              ))}
            </div>
          )}
        </div>
        <p className="text-white font-black text-sm mt-3 mb-2">{t('language')}</p>
        <div className="flex flex-wrap gap-2">
          {LANGS.map((l) => (
            <button key={l.code} onClick={() => setLang(l.code)} aria-pressed={lang === l.code}
              className={`px-3 py-2 rounded-xl text-sm font-bold border ${lang === l.code ? 'bg-sky-300 text-black border-sky-300' : 'bg-white/5 text-white border-white/10'}`}>{l.name}</button>
          ))}
        </div>
        {lang !== 'en' && <p className="text-white/55 text-xs mt-2">{t('someEnglish')}</p>}
        <button onClick={onClose} className="w-full mt-2 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">{t('close')}</button>
      </div>
    </div>,
    document.body,
  );
}
