import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { X, Timer, Info } from 'lucide-react';
import { useRetentionStore } from '../store/retentionStore';
import { RetentionSettingsPanel } from './RetentionSettingsPanel';

interface Props {
  onClose: () => void;
}

export const DataRetentionSettingsSheet = ({ onClose }: Props) => {
  const { settings, setCategoryDuration, hydrate, isHydrating } = useRetentionStore();
  const [saveError, setSaveError] = useState<string | null>(null);
  // Medium round 11 (SET-B11): say so when a change didn't reach the server.
  const handleChange = (...args: Parameters<typeof setCategoryDuration>) => {
    setSaveError(null);
    setCategoryDuration(...args).catch((err: unknown) => {
      setSaveError(err instanceof Error ? err.message : "That change wasn't saved. Please try again.");
    });
  };

  // Real, server-persisted settings take priority over whatever local
  // default is currently in state — without this, reopening this sheet
  // would show the last locally-cached value instead of what was actually
  // saved (e.g. on a different device, or after a failed local write).
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/60 z-[300] backdrop-blur-sm"
        onClick={onClose}
      />
      <motion.div
        initial={{ y: '100%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0 }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        className="sheet-panel w-full fixed bottom-0 left-0 right-0 max-h-[90vh] bg-skrim-surface rounded-t-3xl z-[301] flex flex-col shadow-[0_-10px_40px_rgba(0,0,0,0.5)] border-t border-white/10 overflow-hidden"
      >
        <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto my-4 shrink-0" />

        <div className="px-6 flex justify-between items-center pb-4 shrink-0 border-b border-white/5">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Timer className="w-5 h-5 text-neon-purple" /> Data Retention
            {isHydrating && <span className="text-white/30 text-xs font-normal">Syncing…</span>}
          </h2>
          <button onClick={onClose} className="p-2 bg-white/5 hover:bg-white/10 rounded-full transition-colors text-white/70 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 flex flex-col gap-5 pb-10">
          <div className="flex gap-3 bg-neon-purple/10 border border-neon-purple/20 rounded-2xl p-4">
            <Info className="w-4 h-4 text-neon-purple shrink-0 mt-0.5" />
            <p className="text-white/60 text-xs leading-relaxed">
              Choose how long each type of content sticks around before it's automatically and permanently deleted. Changing a value only affects future deletions — it won't bring back anything already removed. 💜
            </p>
          </div>

          {saveError && (
            <p role="alert" className="text-red-300 text-xs bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{saveError}</p>
          )}
          <RetentionSettingsPanel settings={settings} onChange={handleChange} />
        </div>
      </motion.div>
    </>
  );
};
