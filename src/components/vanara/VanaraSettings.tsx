/**
 * Vanara Veer — game settings: language (shared with Awaaz Uchhal), music,
 * sound effects, vibration, picture quality and story scenes. All kept on this phone.
 */
import { useState } from 'react';
import { LANGS, setLang, useVanaraT, type Lang } from '../../lib/vanara/i18n';
import { loadQuality, loadSound, saveQuality, saveSound, type QualityPref, type SoundSettings } from '../../lib/vanara/sound';
import { setStoryOn, storyOn } from '../../lib/vanara/story';
import { loadVibrate, saveVibrate, vibrateChanged } from '../../lib/vanara/feel';

export function VanaraSettings({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, lang } = useVanaraT();
  const [snd, setSnd] = useState<SoundSettings>(loadSound);
  const [q, setQ] = useState<QualityPref>(loadQuality);
  const [story, setStory] = useState(storyOn);
  const [vib, setVib] = useState(loadVibrate);
  const canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  if (!open) return null;
  const sound = (patch: Partial<SoundSettings>) => { const n = { ...snd, ...patch }; setSnd(n); saveSound(n); };
  const chip = (on: boolean) => `px-3 py-2 rounded-xl text-sm font-black ${on ? 'bg-emerald-400 text-black' : 'bg-white/10 text-white'}`;
  const qualities: { id: QualityPref; key: string }[] = [{ id: 'auto', key: 'qAuto' }, { id: 'low', key: 'qLow' }, { id: 'medium', key: 'qMed' }, { id: 'high', key: 'qHigh' }];
  return (
    <div role="dialog" aria-modal="true" aria-label={t('settings')} className="fixed inset-0 z-[400] bg-black/75 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm max-h-[85dvh] overflow-y-auto bg-[#0F0F17] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg mb-3">⚙️ {t('settings')}</p>
        <p className="text-white/60 text-xs font-bold mb-1">{t('language')}</p>
        <div className="flex flex-wrap gap-2 mb-1" role="radiogroup" aria-label={t('language')}>
          {LANGS.map((l) => <button key={l.code} role="radio" aria-checked={lang === l.code} onClick={() => setLang(l.code as Lang)} className={chip(lang === l.code)}>{l.name}</button>)}
        </div>
        {lang !== 'en' && <p className="text-white/40 text-[11px] mb-3">{t('nativeNote')}</p>}
        <div className="flex items-center justify-between py-2 mt-2"><span className="text-white text-sm font-bold">{t('music')}</span><button role="switch" aria-checked={snd.music} onClick={() => sound({ music: !snd.music })} className={chip(snd.music)}>{t(snd.music ? 'on' : 'off')}</button></div>
        <div className="flex items-center justify-between py-2"><span className="text-white text-sm font-bold">{t('effects')}</span><button role="switch" aria-checked={snd.effects} onClick={() => sound({ effects: !snd.effects })} className={chip(snd.effects)}>{t(snd.effects ? 'on' : 'off')}</button></div>
        {canVibrate && <div className="flex items-center justify-between py-2"><span className="text-white text-sm font-bold">{t('vibration')}</span><button role="switch" aria-checked={vib} onClick={() => { setVib(!vib); saveVibrate(!vib); vibrateChanged(); }} className={chip(vib)}>{t(vib ? 'on' : 'off')}</button></div>}
        <div className="flex items-center justify-between py-2"><span className="text-white text-sm font-bold">{t('storyScenes')}</span><button role="switch" aria-checked={story} onClick={() => { setStory(!story); setStoryOn(!story); }} className={chip(story)}>{t(story ? 'on' : 'off')}</button></div>
        <p className="text-white/60 text-xs font-bold mt-3 mb-1">{t('picture')}</p>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t('picture')}>
          {qualities.map((x) => <button key={x.id} role="radio" aria-checked={q === x.id} onClick={() => { setQ(x.id); saveQuality(x.id); }} className={chip(q === x.id)}>{t(x.key)}</button>)}
        </div>
        <button onClick={onClose} className="w-full mt-5 py-3 rounded-2xl bg-white/10 text-white font-bold">{t('done')}</button>
      </div>
    </div>
  );
}
