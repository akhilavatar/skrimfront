/**
 * India Unbound — the settings sheet, in three groups (round 22): how it
 * looks (blood, picture quality, outfit, language), how it plays (easier
 * fights, auto-drive) and sound (sound, music), with the help lines at the end.
 */
import { useState } from 'react';
import { loadAutoDrive, loadBlood, loadEasyFights, loadMusic, loadQuality, loadSound, saveAutoDrive, saveBlood, saveEasyFights, saveMusic, saveQuality, saveSound, type Quality } from '../../lib/unbound/settings';
import { LANGS, setLang, useUnboundT, type Lang } from '../../lib/unbound/i18n';
import { HELPLINES } from '../../lib/unbound/helplines';
import { loadOutfit, saveOutfit } from '../../lib/unbound/settings';
import { OUTFITS } from '../../lib/unbound/unlocks';
import { setOutfitColour } from '../../lib/unbound/city/render3d';

function Row({ label, line, on, set }: { label: string; line?: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <button onClick={() => set(!on)} role="switch" aria-checked={on} className="w-full flex items-center gap-3 py-3 border-b border-white/10 text-left">
      <span className="flex-1"><span className="block text-white font-bold text-sm">{label}</span>{line && <span className="block text-white/55 text-xs">{line}</span>}</span>
      <span className={`w-11 h-6 rounded-full p-0.5 transition-colors ${on ? 'bg-amber-400' : 'bg-white/15'}`}><span className={`block w-5 h-5 rounded-full bg-white transition-transform ${on ? 'translate-x-5' : ''}`} /></span>
    </button>
  );
}

export function SettingsSheet({ onClose, outfits = [0] }: { onClose: () => void; outfits?: number[] }) {
  const { t, lang } = useUnboundT();
  const Head = ({ k }: { k: string }) => <p className="text-amber-300/90 text-[11px] font-black uppercase tracking-widest mt-3">{t(k)}</p>;
  const [blood, setBlood] = useState(loadBlood);
  const [easy, setEasy] = useState(loadEasyFights);
  const [auto, setAuto] = useState(loadAutoDrive);
  const [sound, setSound] = useState(loadSound);
  const [music, setMusic] = useState(loadMusic);
  const [q, setQ] = useState<Quality>(loadQuality);
  const [outfit, setOutfit] = useState(loadOutfit);
  return (
    <div className="fixed inset-0 z-[320] bg-black/70 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={t('settings')} onClick={onClose}>
      <div className="w-full max-w-sm max-h-[88dvh] overflow-y-auto rounded-3xl bg-[#14161c] border border-white/10 p-5" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg">⚙️ {t('settings')}</p>
        <Head k="secLook" />
        <Row label={t('blood')} line={t('bloodLine')} on={blood} set={(v) => { setBlood(v); saveBlood(v); }} />
        <div className="py-3 border-b border-white/10">
          <p className="text-white font-bold text-sm mb-2">{t('language')}</p>
          <div className="grid grid-cols-5 gap-1.5">
            {LANGS.map((l) => (
              <button key={l.code} onClick={() => setLang(l.code as Lang)} className={`py-2 rounded-xl text-[11px] font-bold ${lang === l.code ? 'bg-amber-400 text-black' : 'bg-white/5 text-white/70'}`}>{l.name}</button>
            ))}
          </div>
        </div>
        <div className="py-3">
          <p className="text-white font-bold text-sm mb-2">{t('quality')}</p>
          <div className="grid grid-cols-4 gap-1.5">
            {(['auto', 'low', 'medium', 'high'] as Quality[]).map((k) => (
              <button key={k} onClick={() => { setQ(k); saveQuality(k); }} className={`py-2 rounded-xl text-xs font-bold ${q === k ? 'bg-amber-400 text-black' : 'bg-white/5 text-white/70'}`}>{t(`q_${k}`)}</button>
            ))}
          </div>
        </div>
        {outfits.length > 1 && (
          <div className="py-3 border-t border-white/10">
            <p className="text-white font-bold text-sm mb-2">{t('outfit')}</p>
            <div className="flex flex-wrap gap-2">
              {outfits.map((i) => (
                <button key={i} onClick={() => { setOutfit(i); saveOutfit(i); setOutfitColour(OUTFITS[i].colour); }} aria-label={OUTFITS[i].name} title={OUTFITS[i].name}
                  className={`w-9 h-9 rounded-full border-2 ${outfit === i ? 'border-amber-400' : 'border-white/20'}`} style={{ background: OUTFITS[i].colour }} />
              ))}
            </div>
            <p className="text-white/55 text-xs mt-1">{OUTFITS[outfit]?.name}</p>
          </div>
        )}
        <Head k="secPlay" />
        <Row label={t('easyFights')} line={t('easyLine')} on={easy} set={(v) => { setEasy(v); saveEasyFights(v); }} />
        <Row label={t('autoDrive')} line={t('autoLine')} on={auto} set={(v) => { setAuto(v); saveAutoDrive(v); }} />
        <Head k="secSound" />
        <Row label={t('sound')} on={sound} set={(v) => { setSound(v); saveSound(v); }} />
        <Row label={t('music')} on={music} set={(v) => { setMusic(v); saveMusic(v); }} />
        <Head k="secHelp" />
        {(Object.keys(HELPLINES) as (keyof typeof HELPLINES)[]).map((h) => <p key={h} className="text-white/70 text-xs mt-2 rounded-xl bg-white/5 p-3">ℹ️ {t(HELPLINES[h].key)}</p>)}
        <button onClick={onClose} className="w-full mt-4 py-3 rounded-2xl bg-white/10 text-white font-black">{t('close')}</button>
      </div>
    </div>
  );
}
