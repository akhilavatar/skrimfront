/**
 * Awaaz Uchhal — game settings: hero, sound, language and picture.
 * Everything here is kept on this phone only.
 */
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { HEROES, heroUnlocked, loadAutoLighter, loadHero, loadQuality, loadShowFps, saveAutoLighter, saveHero, saveHqOk, saveQuality, saveShowFps, type QualityPref } from '../../lib/awaaz/heroes';
import { loadSound, saveSound, type SoundSettings } from '../../lib/awaaz/sound';
import { LANGS, setLang, useAwaazT, type Lang } from '../../lib/awaaz/i18n';
import { HATS, hatOpen, loadHat, loadStreak, saveHat } from '../../lib/awaaz/loop';

export function GameSettings({ open, onClose, totalStars }: { open: boolean; onClose: () => void; totalStars: number }) {
  const { t, lang } = useAwaazT();
  const [hero, setHero] = useState(loadHero);
  const [sound, setSound] = useState<SoundSettings>(loadSound);
  const [q, setQ] = useState<QualityPref>(loadQuality);
  const [fps, setFps] = useState(loadShowFps);
  const [hat, setHat] = useState(loadHat);
  const bestStreak = loadStreak().best;
  const [lighter, setLighter] = useState(loadAutoLighter);
  if (!open) return null;
  const updSound = (s: SoundSettings) => { setSound(s); saveSound(s); };
  const qualities: { id: QualityPref; key: string }[] = [{ id: 'auto', key: 'qAuto' }, { id: 'low', key: 'qLow' }, { id: 'medium', key: 'qMed' }, { id: 'high', key: 'qHigh' }];
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('gameSettings')} className="fixed inset-0 z-[400] bg-black/75 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm max-h-[85dvh] overflow-y-auto bg-[#0F0F17] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg">⚙️ {t('gameSettings')}</p>

        <p className="text-white/60 text-xs font-bold uppercase tracking-widest mt-4 mb-2">{t('hero')}</p>
        <div className="grid grid-cols-5 gap-2">
          {HEROES.map((h) => {
            const open = heroUnlocked(h.id, totalStars);
            return (
              <button key={h.id} disabled={!open} onClick={() => { setHero(h.id); saveHero(h.id); }} aria-label={`${h.name}${open ? '' : `, ${t('needStars', { n: h.stars })}`}`} aria-pressed={hero === h.id}
                className={`rounded-2xl p-2 flex flex-col items-center gap-1 border ${hero === h.id ? 'border-amber-300 bg-amber-400/15' : 'border-white/10 bg-white/5'} ${open ? '' : 'opacity-40'}`}>
                <span className="text-2xl" aria-hidden="true">{open ? h.emoji : '🔒'}</span>
                <span className="text-white text-[10px] font-bold leading-tight text-center">{open ? h.name : `★${h.stars}`}</span>
              </button>
            );
          })}
        </div>
        <p className="text-white/50 text-[11px] mt-1">{HEROES.find((h) => h.id === hero)?.line}</p>

        <p className="text-white/60 text-xs font-bold uppercase tracking-widest mt-4 mb-2">{t('hat')}</p>
        <div className="grid grid-cols-5 gap-2">
          {HATS.map((h) => {
            const open = hatOpen(h, totalStars, bestStreak);
            return (
              <button key={h.id} disabled={!open} onClick={() => { setHat(h.id); saveHat(h.id); }} aria-pressed={hat === h.id} aria-label={`${t(h.key)}${open ? '' : `, ${h.streak ? t('hatNeedStreak', { n: h.streak }) : t('needStars', { n: h.stars ?? 0 })}`}`}
                className={`rounded-2xl p-2 flex flex-col items-center gap-1 border ${hat === h.id ? 'border-amber-300 bg-amber-400/15' : 'border-white/10 bg-white/5'} ${open ? '' : 'opacity-40'}`}>
                <span className="text-2xl" aria-hidden="true">{open ? h.emoji : '🔒'}</span>
                <span className="text-white text-[10px] font-bold leading-tight text-center">{open ? t(h.key) : h.streak ? `🔥${h.streak}` : `★${h.stars}`}</span>
              </button>
            );
          })}
        </div>

        <Row label={t('music')} on={sound.music} onChange={(v) => updSound({ ...sound, music: v })} />
        <Row label={t('musicVoice')} on={sound.musicInVoice} onChange={(v) => updSound({ ...sound, musicInVoice: v })} />
        <Row label={t('effects')} on={sound.effects} onChange={(v) => updSound({ ...sound, effects: v })} />

        <p className="text-white/60 text-xs font-bold uppercase tracking-widest mt-5 mb-2">{t('language')}</p>
        <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label={t('language')}>
          {LANGS.map((l) => (
            <button key={l.code} role="radio" aria-checked={lang === l.code} onClick={() => setLang(l.code as Lang)}
              className={`py-2 rounded-xl text-xs font-bold border ${lang === l.code ? 'bg-amber-400 text-black border-amber-300' : 'bg-white/5 text-white border-white/10'}`}>{l.name}</button>
          ))}
        </div>

        <p className="text-white/60 text-xs font-bold uppercase tracking-widest mt-5 mb-2">{t('picture')}</p>
        <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label={t('picture')}>
          {qualities.map((x) => (
            <button key={x.id} role="radio" aria-checked={q === x.id} onClick={() => { setQ(x.id); saveQuality(x.id); setLighter(false); saveAutoLighter(false); if (x.id === 'high') saveHqOk(false); }}
              className={`py-2.5 rounded-xl text-xs font-bold border ${q === x.id ? 'bg-amber-400 text-black border-amber-300' : 'bg-white/5 text-white border-white/10'}`}>{t(x.key)}</button>
          ))}
        </div>

        {q === 'high' && <p className="text-white/60 text-[11px] mt-2">{t('qHighHint')}</p>}
        {lighter && <p className="text-amber-200/80 text-[11px] mt-2">{t('autoLighterNote')}</p>}
        <Row label={t('showSpeed')} on={fps} onChange={(v) => { setFps(v); saveShowFps(v); }} />

        <button onClick={onClose} className="w-full mt-6 py-3 rounded-2xl bg-amber-400 text-black font-black">{t('done')}</button>
      </div>
    </div>,
    document.body,
  );
}

function Row({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => onChange(!on)} className="w-full flex items-center justify-between gap-3 mt-4 text-left">
      <span className="text-white text-sm font-bold">{label}</span>
      <span className={`w-10 h-6 rounded-full shrink-0 relative transition ${on ? 'bg-amber-400' : 'bg-white/15'}`}>
        <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition ${on ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
    </button>
  );
}
