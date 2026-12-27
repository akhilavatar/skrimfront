/**
 * Awaaz Uchhal — turning the voice on: one plain line about privacy, then
 * the phone's microphone question, then a 3-second setup (room silence, a
 * normal "Hey!", one big shout), and the voice settings.
 * Nothing is recorded: the setup only keeps three loudness numbers on this phone.
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  calibrate, calibratePitch, calibrateQuick, loadPitchCalibration, loadSettings, micSupported, Microphone, saveCalibration, savePitchCalibration, saveSettings,
  type Calibration, type Sensitivity, type VoiceSettings,
} from '../../lib/awaaz/voice';
import { useAwaazT } from '../../lib/awaaz/i18n';

type Step = 'notice' | 'asking' | 'silence' | 'normal' | 'shout' | 'done' | 'denied' | 'unsupported' | 'plow' | 'phigh' | 'pdone' | 'pfail';

const STEP_TEXT: Record<'silence' | 'normal' | 'shout', { title: string; line: string }> = {
  silence: { title: 'stepSilence', line: 'Listening to your room…' },
  normal: { title: 'stepNormal', line: 'Like calling a friend across the room.' },
  shout: { title: 'stepShout', line: 'As loud as you like to play. Whisper mode is in settings.' },
};

export function VoiceSetup({ open, onClose, onReady, startAt = 'notice' }: {
  open: boolean;
  onClose: () => void;
  /** called with the new setup once the 3 steps are done */
  onReady: (c: Calibration) => void;
  startAt?: 'notice' | 'settings';
}) {
  const { t } = useAwaazT();
  const [step, setStep] = useState<Step>('notice');
  const [settings, setSettings] = useState<VoiceSettings>(loadSettings);
  const [meter, setMeter] = useState(0);
  const mic = useRef<Microphone | null>(null);
  const readings = useRef<{ silence: number[]; normal: number[]; shout: number[] }>({ silence: [], normal: [], shout: [] });
  const [showSettings, setShowSettings] = useState(startAt === 'settings');

  useEffect(() => {
    if (!open) return;
    setStep(micSupported() ? 'notice' : 'unsupported');
    setShowSettings(startAt === 'settings');
    return () => { mic.current?.stop(); mic.current = null; };
  }, [open, startAt]);

  const updateSettings = (s: VoiceSettings) => { setSettings(s); saveSettings(s); };

  /** quick = about 3 seconds (quiet, then "Hey!"; the shout is learned while you play); full = the 3-step setup */
  const [quick, setQuick] = useState(true);
  const begin = async (fast: boolean) => {
    setQuick(fast);
    setStep('asking');
    try {
      mic.current = new Microphone();
      await mic.current.start();
    } catch {
      mic.current = null;
      setStep('denied');
      return;
    }
    readings.current = { silence: [], normal: [], shout: [] };
    for (const s of (fast ? ['silence', 'normal'] : ['silence', 'normal', 'shout']) as ('silence' | 'normal' | 'shout')[]) {
      setStep(s);
      // a short beat to get ready, then about a second of listening
      await new Promise((r) => setTimeout(r, s === 'silence' ? (fast ? 150 : 300) : (fast ? 600 : 900)));
      const until = performance.now() + (fast && s === 'silence' ? 800 : 1200);
      while (performance.now() < until) {
        const db = mic.current?.read() ?? -100;
        readings.current[s].push(db);
        setMeter(Math.max(0, Math.min(1, (db + 70) / 60)));
        await new Promise((r) => requestAnimationFrame(() => r(null)));
      }
    }
    mic.current?.stop(); mic.current = null;
    const c = fast ? calibrateQuick(readings.current.silence, readings.current.normal) : calibrate(readings.current.silence, readings.current.normal, readings.current.shout);
    saveCalibration(c);
    setStep('done');
    onReady(c);
  };

  /** Sur mode setup: hum a low note, then sing a high one (about 4 seconds). Only the two notes' pitch is kept. */
  const beginPitch = async () => {
    setShowSettings(false);
    setStep('asking');
    try { mic.current = new Microphone(); await mic.current.start({ pitch: true }); } catch { mic.current = null; setStep('denied'); return; }
    const notes: Record<'plow' | 'phigh', number[]> = { plow: [], phigh: [] };
    for (const s of ['plow', 'phigh'] as const) {
      setStep(s);
      await new Promise((r) => setTimeout(r, 900));
      const until = performance.now() + 1600;
      while (performance.now() < until) {
        const db = mic.current?.read() ?? -100;
        notes[s].push(mic.current?.readPitch() ?? 0);
        setMeter(Math.max(0, Math.min(1, (db + 70) / 60)));
        await new Promise((r) => requestAnimationFrame(() => r(null)));
      }
    }
    mic.current?.stop(); mic.current = null;
    const pc = calibratePitch(notes.plow, notes.phigh);
    if (!pc) { setStep('pfail'); return; }
    savePitchCalibration(pc);
    updateSettings({ ...settings, pitch: true });
    setStep('pdone');
  };

  if (!open) return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Play with your voice" className="fixed inset-0 z-[400] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm bg-[#0F0F17] border border-white/10 rounded-t-3xl sm:rounded-3xl p-6 pb-8" onClick={(e) => e.stopPropagation()}>
        {showSettings ? (
          <Settings settings={settings} onChange={(v) => { if (v.pitch && !settings.pitch && !loadPitchCalibration()) void beginPitch(); else updateSettings(v); }} onPitchSetup={() => void beginPitch()} onSetupAgain={() => { setShowSettings(false); setStep('notice'); }} onClose={onClose} />
        ) : step === 'plow' || step === 'phigh' ? (
          <>
            <p className="text-white/50 text-xs font-bold uppercase tracking-widest">{t('surMode')} · {step === 'plow' ? 1 : 2} / 2</p>
            <p className="text-white font-black text-lg mt-1">{t(step === 'plow' ? 'pitchLow' : 'pitchHigh')}</p>
            <div className="h-3 rounded-full bg-white/10 mt-5 overflow-hidden" aria-hidden="true"><div className="h-full bg-sky-400 transition-[width] duration-75" style={{ width: `${meter * 100}%` }} /></div>
            <p className="text-white/40 text-[11px] mt-3">🎤 {t('pitchPrivacy')}</p>
          </>
        ) : step === 'pdone' || step === 'pfail' ? (
          <>
            <p className="text-white font-black text-lg">{t(step === 'pdone' ? 'allSet' : 'pitchFail')}</p>
            <p className="text-white/70 text-sm mt-2">{t(step === 'pdone' ? 'readyPitch' : 'pitchFailLine')}</p>
            <button onClick={step === 'pdone' ? onClose : () => void beginPitch()} className="w-full mt-5 py-3 rounded-2xl bg-amber-400 text-black font-black">{t(step === 'pdone' ? 'play' : 'tryAgain')}</button>
            <button onClick={() => setShowSettings(true)} className="w-full mt-2 py-2.5 rounded-2xl text-white/70 text-sm font-bold">Voice settings</button>
          </>
        ) : step === 'notice' ? (
          <>
            <p className="text-3xl">🎤</p>
            <p className="text-white font-black text-lg mt-2">{t('playWithVoice')}</p>
            <p className="text-white/80 text-sm mt-2">{t('privacyLine')}</p>
            <p className="text-white/50 text-xs mt-2">Your phone will ask to use the microphone. It's only on while you play a level.</p>
            <button onClick={() => void begin(true)} className="w-full mt-5 py-3 rounded-2xl bg-amber-400 text-black font-black">{t('turnOnMic')}</button>
            <button onClick={() => void begin(false)} className="w-full mt-2 py-2 rounded-2xl bg-white/5 text-white/80 text-xs font-bold">{t('fineTune')}</button>
            <button onClick={onClose} className="w-full mt-2 py-2.5 rounded-2xl text-white/70 text-sm font-bold">{t('useTouch')}</button>
          </>
        ) : step === 'asking' ? (
          <p className="text-white text-sm py-6 text-center">Waiting for your phone's microphone question…</p>
        ) : step === 'denied' || step === 'unsupported' ? (
          <>
            <p className="text-white font-black text-lg">The microphone is off</p>
            <p className="text-white/70 text-sm mt-2">
              {step === 'unsupported'
                ? 'This page can’t use the microphone. Phones only allow it on secure (https) pages. You can play with touch.'
                : 'The microphone wasn’t allowed, so you can play with touch. To use your voice later, allow the microphone for SkrimChat in your browser or phone settings.'}
            </p>
            <button onClick={onClose} className="w-full mt-5 py-3 rounded-2xl bg-white/10 text-white font-bold">Play with touch</button>
          </>
        ) : step === 'done' ? (
          <>
            <p className="text-white font-black text-lg">{t('allSet')}</p>
            <p className="text-white/70 text-sm mt-2">{t('readyVoice')}</p>
            <button onClick={onClose} className="w-full mt-5 py-3 rounded-2xl bg-amber-400 text-black font-black">{t('play')}</button>
            <button onClick={() => setShowSettings(true)} className="w-full mt-2 py-2.5 rounded-2xl text-white/70 text-sm font-bold">Voice settings</button>
          </>
        ) : (
          <>
            <p className="text-white/50 text-xs font-bold uppercase tracking-widest">Step {step === 'silence' ? 1 : step === 'normal' ? 2 : 3} of {quick ? 2 : 3}</p>
            <p className="text-white font-black text-lg mt-1">{t(STEP_TEXT[step].title)}</p>
            <p className="text-white/60 text-sm mt-1">{STEP_TEXT[step].line}</p>
            <div className="h-3 rounded-full bg-white/10 mt-5 overflow-hidden" aria-hidden="true"><div className="h-full bg-amber-400 transition-[width] duration-75" style={{ width: `${meter * 100}%` }} /></div>
            <p className="text-white/40 text-[11px] mt-3">🎤 Measuring loudness only. Nothing is recorded.</p>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

function Settings({ settings, onChange, onSetupAgain, onClose, onPitchSetup }: { settings: VoiceSettings; onChange: (s: VoiceSettings) => void; onSetupAgain: () => void; onClose: () => void; onPitchSetup: () => void }) {
  const { t } = useAwaazT();
  const sens: { id: Sensitivity; label: string }[] = [{ id: 'quiet', label: 'Quiet room' }, { id: 'normal', label: 'Normal' }, { id: 'noisy', label: 'Noisy street' }];
  return (
    <>
      <p className="text-white font-black text-lg">Voice settings</p>
      <p className="text-white/60 text-xs font-bold uppercase tracking-widest mt-4 mb-2">Where are you playing?</p>
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Sensitivity">
        {sens.map((s) => (
          <button key={s.id} role="radio" aria-checked={settings.sensitivity === s.id} onClick={() => onChange({ ...settings, sensitivity: s.id })}
            className={`py-2.5 rounded-xl text-xs font-bold border ${settings.sensitivity === s.id ? 'bg-amber-400 text-black border-amber-300' : 'bg-white/5 text-white border-white/10'}`}>{s.label}</button>
        ))}
      </div>
      <Toggle label="Whisper mode" hint="Much softer sounds work. For public places, night time, or if shouting is hard." on={settings.whisper} onChange={(v) => onChange({ ...settings, whisper: v })} />
      <Toggle label="Blow mode" hint="The hen runs by itself; blow into the mic (or make any loud sound) to jump." on={settings.blow} onChange={(v) => onChange({ ...settings, blow: v })} />
      <Toggle label={t('autoRunChase')} hint={t('autoRunChaseHint')} on={settings.autoRunChase} onChange={(v) => onChange({ ...settings, autoRunChase: v })} />
      <Toggle label={t('surMode')} hint={t('surModeHint')} on={settings.pitch} onChange={(v) => onChange({ ...settings, pitch: v })} />
      {settings.pitch && <button onClick={onPitchSetup} className="w-full mt-2 py-2 rounded-xl bg-white/5 text-white/80 text-xs font-bold">{t('pitchAgain')}</button>}
      <p className="text-white/50 text-[11px] mt-3">In a noisy place, earphones with a mic work best.</p>
      <button onClick={onSetupAgain} className="w-full mt-4 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">Set up my voice again</button>
      <button onClick={onClose} className="w-full mt-2 py-3 rounded-2xl bg-amber-400 text-black font-black">Done</button>
    </>
  );
}

function Toggle({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => onChange(!on)} className="w-full flex items-start gap-3 mt-4 text-left">
      <span className={`mt-0.5 w-10 h-6 rounded-full shrink-0 relative transition ${on ? 'bg-amber-400' : 'bg-white/15'}`}>
        <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition ${on ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
      <span><span className="block text-white text-sm font-bold">{label}</span><span className="block text-white/55 text-xs">{hint}</span></span>
    </button>
  );
}
