/**
 * Swayamvar Teer — the story (before level 1, and from settings) and the
 * settings sheet: language, music, sound effects, picture quality for cheap
 * phones, and whether the story plays.
 */
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { LANGS, setLang, useTeerT, type Lang } from '../../lib/teer/i18n';
import { loadSound, saveSound } from '../../lib/teer/sound';

const Q_KEY = 'teer_quality';
const STORY_KEY = 'teer_story';
export type Quality = 'auto' | 'low' | 'high';
export function loadQuality(): Quality { try { const q = localStorage.getItem(Q_KEY); return q === 'low' || q === 'high' ? q : 'auto'; } catch { return 'auto'; } }
export function storyOn(): boolean { try { return localStorage.getItem(STORY_KEY) !== 'off'; } catch { return true; } }

export function StorySheet({ onDone }: { onDone: () => void }) {
  const { t } = useTeerT();
  const lines = ['story_1', 'story_2', 'story_3', 'story_4'];
  const [i, setI] = useState(0);
  const art = ['🐟', '👴🏹', '💧', '🏡'];
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('story')} className="fixed inset-0 z-[400] bg-[#0b0804] flex flex-col items-center justify-center p-6 text-center">
      <p className="text-6xl mb-6" aria-hidden="true">{art[i]}</p>
      <p className="text-white/90 text-base leading-relaxed max-w-sm">{t(lines[i])}</p>
      <div className="flex gap-1.5 mt-6" aria-hidden="true">{lines.map((_, k) => <span key={k} className={`w-2 h-2 rounded-full ${k === i ? 'bg-amber-300' : 'bg-white/20'}`} />)}</div>
      <div className="flex gap-3 mt-8">
        <button onClick={onDone} className="px-5 py-2.5 rounded-xl bg-white/10 text-white text-sm font-bold">{t('skip')}</button>
        <button onClick={() => (i < lines.length - 1 ? setI(i + 1) : onDone())} className="px-6 py-2.5 rounded-xl bg-amber-300 text-black text-sm font-black">{i < lines.length - 1 ? t('nextLine') : t('play')}</button>
      </div>
    </div>,
    document.body,
  );
}

export function SettingsSheet({ onClose, onStory }: { onClose: () => void; onStory: () => void }) {
  const { t, lang } = useTeerT();
  const [sound, setSound] = useState(loadSound);
  const [quality, setQuality] = useState<Quality>(loadQuality);
  const [story, setStory] = useState(storyOn);
  const row = (label: string, on: boolean, toggle: () => void) => (
    <button onClick={toggle} role="switch" aria-checked={on} className="w-full flex items-center justify-between py-2.5">
      <span className="text-white text-sm">{label}</span>
      <span className={`px-3 py-1 rounded-full text-xs font-bold ${on ? 'bg-amber-300 text-black' : 'bg-white/10 text-white/70'}`}>{on ? t('on') : t('off')}</span>
    </button>
  );
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('settings')} className="fixed inset-0 z-[400] bg-black/75 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm bg-[#1a140c] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg mb-3">⚙️ {t('settings')}</p>
        <p className="text-white/60 text-xs font-bold mb-1.5">{t('language')}</p>
        <div className="flex flex-wrap gap-2 mb-1">
          {LANGS.map((l) => (
            <button key={l.code} onClick={() => setLang(l.code as Lang)} aria-pressed={lang === l.code} className={`px-3 py-1.5 rounded-full text-xs font-bold ${lang === l.code ? 'bg-amber-300 text-black' : 'bg-white/10 text-white'}`}>{l.name}</button>
          ))}
        </div>
        {lang !== 'en' && <p className="text-white/45 text-[11px] mb-2">{t('nativeNote')}</p>}
        <div className="divide-y divide-white/10 mt-2">
          {row(t('music'), sound.music, () => { const s = { ...sound, music: !sound.music }; setSound(s); saveSound(s); })}
          {row(t('effects'), sound.effects, () => { const s = { ...sound, effects: !sound.effects }; setSound(s); saveSound(s); })}
          {row(t('storyOn'), story, () => { const v = !story; setStory(v); try { localStorage.setItem(STORY_KEY, v ? 'on' : 'off'); } catch { /* ignore */ } })}
        </div>
        <p className="text-white/60 text-xs font-bold mt-3 mb-1.5">{t('quality')}</p>
        <div className="flex gap-2">
          {(['auto', 'low', 'high'] as Quality[]).map((q) => (
            <button key={q} onClick={() => { setQuality(q); try { localStorage.setItem(Q_KEY, q); } catch { /* ignore */ } }} aria-pressed={quality === q} className={`flex-1 px-2 py-2 rounded-xl text-[11px] font-bold ${quality === q ? 'bg-amber-300 text-black' : 'bg-white/10 text-white'}`}>{t(`q_${q}`)}</button>
          ))}
        </div>
        <button onClick={onStory} className="w-full mt-4 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">📜 {t('story')}</button>
        <button onClick={onClose} className="w-full mt-2 py-2.5 rounded-2xl text-white/70 text-sm font-bold">{t('close')}</button>
      </div>
    </div>,
    document.body,
  );
}
