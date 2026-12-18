import { useEffect, useState } from 'react';
import { Check, Image as ImageIcon, FastForward, Trash2 } from 'lucide-react';
import { AUTOPLAY_OPTIONS, useDataModeStore } from '../../store/dataModeStore';
import { SettingSwitch } from '../ui/SettingSwitch';
import { formatBytes } from '../../lib/settings/dataStorage';

const CACHE_NOTE = 'Removes saved copies of pictures and videos on this device. Your chats, posts and account are not touched.';

/**
 * Improvements round 2 (SET-I17): Data & Storage. Auto-play (always,
 * only on Wi-Fi, never), photo quality for uploads, pre-loading the next
 * Vibe, storage used on this device and a "Clear cache" button.
 */
export function DataStoragePanel({ onToast }: { onToast?: (msg: string) => void }) {
  const { autoPlay, setAutoPlay, photoQuality, setPhotoQuality, preloadNextVibe, setPreloadNextVibe } = useDataModeStore();
  const [used, setUsed] = useState<number | null>(null);
  const [clearing, setClearing] = useState(false);

  const measure = async () => {
    try {
      const est = await navigator.storage?.estimate?.();
      setUsed(typeof est?.usage === 'number' ? est.usage : null);
    } catch { setUsed(null); }
  };
  useEffect(() => { void measure(); }, []);

  const clearCache = async () => {
    if (clearing) return;
    setClearing(true);
    try {
      if (typeof caches !== 'undefined') {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      await measure();
      onToast?.('Cache cleared');
    } catch {
      onToast?.("Couldn't clear the cache. Please try again.");
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="flex flex-col gap-5" data-testid="data-storage-panel">
      <section aria-labelledby="ds-autoplay">
        <h3 id="ds-autoplay" className="text-[11px] font-bold uppercase tracking-wider text-white/40 px-1 mb-2">Auto-play videos</h3>
        <div className="flex flex-col gap-2" role="radiogroup" aria-labelledby="ds-autoplay">
          {AUTOPLAY_OPTIONS.map((o) => {
            const on = autoPlay === o.id;
            return (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => { setAutoPlay(o.id); onToast?.(`Auto-play: ${o.label}`); }}
                className={`flex items-start gap-3 p-4 rounded-2xl border text-left transition ${on ? 'bg-[#1DB954]/10 border-[#1DB954]' : 'bg-white/5 border-transparent hover:bg-white/10'}`}
              >
                <span className="text-xl w-8 text-center" aria-hidden="true">{o.icon}</span>
                <span className="flex-1">
                  <span className={`block font-bold ${on ? 'text-[#1DB954]' : 'text-white'}`}>{o.label}</span>
                  <span className="block text-white/60 text-sm mt-0.5">{o.description}</span>
                </span>
                {on && <Check className="w-5 h-5 text-[#1DB954] mt-1 shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="ds-photo">
        <h3 id="ds-photo" className="text-[11px] font-bold uppercase tracking-wider text-white/40 px-1 mb-2 flex items-center gap-1.5"><ImageIcon className="w-3.5 h-3.5" aria-hidden="true" /> Photos you upload</h3>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-labelledby="ds-photo">
          {([
            { id: 'standard', label: 'Standard', hint: 'Faster, less data' },
            { id: 'high', label: 'High quality', hint: 'Sharper, more data' },
          ] as const).map((o) => {
            const on = photoQuality === o.id;
            return (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPhotoQuality(o.id)}
                className={`min-h-14 p-3 rounded-2xl border text-left transition ${on ? 'bg-neon-blue/15 border-neon-blue/60' : 'bg-white/5 border-transparent hover:bg-white/10'}`}
              >
                <span className="block font-bold text-white text-sm">{o.label}</span>
                <span className="block text-white/50 text-xs">{o.hint}</span>
              </button>
            );
          })}
        </div>
      </section>

      <SettingSwitch
        title="Pre-load the next Vibe"
        description="The next video starts at once. Turned off by itself when Data Saver is on."
        icon={<FastForward className="w-5 h-5 text-neon-purple" />}
        checked={preloadNextVibe}
        onChange={(v) => setPreloadNextVibe(v)}
        testId="ds-preload"
      />

      <section aria-labelledby="ds-storage" className="p-4 bg-white/5 rounded-2xl border border-white/5">
        <h3 id="ds-storage" className="font-bold text-white">Storage on this device</h3>
        <p className="text-white/60 text-sm mt-1" data-testid="ds-storage-used">
          {used === null ? "This browser doesn't say how much it uses." : `SkrimChat is using about ${formatBytes(used)}.`}
        </p>
        <p className="text-white/40 text-xs mt-2">{CACHE_NOTE}</p>
        <button
          type="button"
          onClick={() => void clearCache()}
          disabled={clearing}
          className="mt-3 min-h-11 px-4 inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-semibold text-white disabled:opacity-50"
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" /> {clearing ? 'Clearing…' : 'Clear cache'}
        </button>
      </section>
    </div>
  );
}
