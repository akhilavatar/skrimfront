import { useState } from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck, ArrowRight } from 'lucide-react';
import { RetentionSettingsPanel } from '../components/RetentionSettingsPanel';
import { useRetentionStore } from '../store/retentionStore';
import { RetentionSettings, RetentionCategory, RetentionDurationDays } from '../lib/dataRetention';

interface Props {
  onComplete: () => void;
  /** Round 9 (ORB-I12): shown as a sheet over the app, with Skip for now. */
  asSheet?: boolean;
  onSkip?: () => void;
}

export default function RetentionSetupScreen({ onComplete, asSheet, onSkip }: Props) {
  const { completeOnboarding, settings } = useRetentionStore();
  // Medium round 11 (TRM-B09): start from what this account already saved
  // on the server (loaded before this screen shows), not fixed defaults.
  const [draft, setDraft] = useState<RetentionSettings>({ ...settings });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleChange = (category: RetentionCategory, duration: RetentionDurationDays) => {
    setDraft(prev => ({ ...prev, [category]: duration }));
  };

  const handleContinue = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await completeOnboarding(draft);
      onComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Your choices couldn't be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={asSheet ? 'fixed inset-0 z-[9998] bg-black/60 flex items-end justify-center' : 'fixed inset-0 z-[9998] bg-skrim-bg flex flex-col'}
      role={asSheet ? 'dialog' : undefined}
      aria-modal={asSheet ? true : undefined}
      aria-label={asSheet ? 'Set up data keeping' : undefined}
    >
      <div className={asSheet ? 'w-full max-w-[640px] max-h-[88vh] bg-skrim-bg rounded-t-3xl border-t border-white/10 flex flex-col overflow-hidden' : 'contents'}>
      <div className={`overflow-y-auto flex-1 px-5 ${asSheet ? 'pt-6' : 'pt-10'} pb-8 flex flex-col gap-6`}>
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center text-center gap-3"
        >
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-neon-purple to-neon-blue flex items-center justify-center shadow-[0_0_30px_rgba(176,38,255,0.4)]">
            <ShieldCheck className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-black text-white">Set up Data Retention</h1>
          <p className="text-white/50 text-sm max-w-sm">
            Choose how long each type of your content is kept before it's automatically deleted. You can change these anytime later in Settings.
          </p>
        </motion.div>

        <RetentionSettingsPanel settings={draft} onChange={handleChange} />
      </div>

      <div className="shrink-0 p-5 bg-skrim-bg border-t border-white/5"><div className="w-full max-w-[640px] mx-auto">
        {error && <p role="alert" className="text-red-300 text-sm text-center mb-3">{error}</p>}
        <button
          onClick={handleContinue}
          disabled={saving}
          className="btn-primary w-full text-base py-4"
        >
          {saving ? 'Saving…' : <>Continue <ArrowRight className="w-5 h-5" /></>}
        </button>
        {asSheet && onSkip && (
          <>
            <button onClick={onSkip} disabled={saving} className="min-h-11 w-full mt-2 text-sm font-bold text-white/60 hover:text-white">
              Skip for now
            </button>
            <p className="text-[11px] text-white/40 text-center">Skipping keeps everything until you choose. You can set this later in Settings.</p>
          </>
        )}
      </div>
      </div>
      </div>
    </div>
  );
}
