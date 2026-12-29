/**
 * Vikram aur Betaal — the opening story (shown the first time) and the
 * settings sheet (language, music, sounds, vibration).
 */
import { useEffect, useState } from 'react';
import { LANGS, setLang, useBetaalT, type Lang } from '../../lib/betaal/i18n';
import type { SoundSettings } from '../../lib/betaal/sound';
import { can3D } from '../../lib/threeD';
import type { PicturePref } from '../../lib/betaal/picture';
import { StoryArt } from './TaleArt';
import { fetchReminder, saveReminder, type BetaalReminder } from '../../lib/betaal/api';

const SEEN = 'betaal_story_seen';
export function storySeen(): boolean { try { return localStorage.getItem(SEEN) === '1'; } catch { return true; } }
export function markStorySeen() { try { localStorage.setItem(SEEN, '1'); } catch { /* ignore */ } }

export function StorySheet({ onDone }: { onDone: () => void }) {
  const { t } = useBetaalT();
  const [i, setI] = useState(0);
  const last = i === 3;
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-3xl bg-[#f4ead2] text-[#2b1d12] p-5 shadow-2xl">
        <StoryArt index={i} />
        <p className="mt-4 leading-relaxed">{t(`story_${i + 1}`)}</p>
        <div className="flex items-center justify-between mt-4">
          <span className="text-xs text-[#7a5a3a]">{i + 1} / 4</span>
          <button onClick={() => (last ? onDone() : setI(i + 1))} className="px-5 py-2 rounded-xl bg-[#3b2a6a] text-white font-bold">{last ? t('storyStart') : t('next')}</button>
        </div>
      </div>
    </div>
  );
}

export function SettingsSheet({ sound, onSound, vibrate, onVibrate, onStory, onClose, picture, onPicture }: { picture?: PicturePref; onPicture?: (p: PicturePref) => void; sound: SoundSettings; onSound: (s: SoundSettings) => void; vibrate?: boolean; onVibrate?: (on: boolean) => void; onStory: () => void; onClose: () => void }) {
  const { lang, t } = useBetaalT();
  const row = (label: string, on: boolean, flip: () => void) => (
    <button onClick={flip} className="w-full flex items-center justify-between py-3 border-b border-[#d8c8a8]">
      <span>{label}</span><span className={`px-3 py-1 rounded-lg text-sm font-semibold ${on ? 'bg-emerald-600 text-white' : 'bg-[#d8c8a8]'}`}>{on ? t('on') : t('off')}</span>
    </button>
  );
  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="w-full max-w-md rounded-3xl bg-[#f4ead2] text-[#2b1d12] p-5" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-bold text-lg mb-2">{t('settings')}</h2>
        <label className="flex items-center justify-between py-3 border-b border-[#d8c8a8]">
          <span>{t('language')}</span>
          <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="bg-white rounded-lg px-2 py-1">
            {LANGS.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
        </label>
        {picture && onPicture && (
          <label className="flex items-center justify-between py-3 border-b border-[#d8c8a8]">
            <span>{t('picture')}</span>
            <select value={picture} onChange={(e) => onPicture(e.target.value as PicturePref)} className="bg-white rounded-lg px-2 py-1">
              <option value="auto">{t('pictureAuto')}</option>
              <option value="simple">{t('pictureSimple')}</option>
              <option value="medium" disabled={!can3D()}>{t('pictureMedium')}</option>
              <option value="high" disabled={!can3D()}>{t('pictureHigh')}</option>
            </select>
          </label>
        )}
        {picture && onPicture && !can3D() && <p className="text-[11px] text-[#7a5a3a] py-1">{t('pictureNeeds3d')}</p>}
        {row(t('music'), sound.music, () => onSound({ ...sound, music: !sound.music }))}
        {row(t('sound'), sound.effects, () => onSound({ ...sound, effects: !sound.effects }))}
        {onVibrate && row(t('vibration'), vibrate ?? true, () => onVibrate(!(vibrate ?? true)))}
        <ReminderRow />
        <button onClick={onStory} className="w-full text-left py-3">{t('storyAgain')}</button>
        <button onClick={onClose} className="w-full mt-2 py-2 rounded-xl bg-[#2b1d12] text-[#f4ead2] font-semibold">{t('back')}</button>
      </div>
    </div>
  );
}

/** Round 10: the opt-in nightly reminder. Hidden when the server can't be reached (or is older). */
function ReminderRow() {
  const { t } = useBetaalT();
  const [r, setR] = useState<BetaalReminder | null>(null);
  useEffect(() => { fetchReminder().then(setR).catch(() => setR(null)); }, []);
  if (!r) return null;
  const change = (next: BetaalReminder) => { setR(next); saveReminder(next).then(setR).catch(() => setR(r)); };
  return (
    <div className="py-3 border-b border-[#d8c8a8]">
      <div className="flex items-center justify-between">
        <span>{t('reminder')}</span>
        <button onClick={() => change({ ...r, enabled: !r.enabled })} className={`px-3 py-1 rounded-lg text-sm font-semibold ${r.enabled ? 'bg-emerald-600 text-white' : 'bg-[#d8c8a8]'}`}>{r.enabled ? t('on') : t('off')}</button>
      </div>
      {r.enabled && (
        <label className="flex items-center justify-between mt-2 text-sm">
          <span>{t('reminderAt')}</span>
          <select value={r.hour} onChange={(e) => change({ ...r, hour: Number(e.target.value) })} className="bg-white rounded-lg px-2 py-1">
            {[18, 19, 20, 21, 22, 23].map((h) => <option key={h} value={h}>{`${h > 12 ? h - 12 : h}:00 pm`}</option>)}
          </select>
        </label>
      )}
      <p className="text-[11px] text-[#7a5a3a] mt-1">{t('reminderLine')}</p>
    </div>
  );
}
