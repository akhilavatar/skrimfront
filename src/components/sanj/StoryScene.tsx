/**
 * Sanjeevani — one story scene: a line at a time, with who is speaking. Tap
 * to go on; Skip closes it. Calm: no sudden sounds or pictures.
 */
import { useState } from 'react';
import { SPEAKER_EMOJI, type Scene } from '../../lib/sanj/story';
import { useSanjT } from '../../lib/sanj/i18n';

export default function StoryScene({ scene, onDone }: { scene: Scene; onDone: () => void }) {
  const { t } = useSanjT();
  const [i, setI] = useState(0);
  const line = scene.lines[i];
  const next = () => (i + 1 < scene.lines.length ? setI(i + 1) : onDone());
  return (
    <div className="absolute inset-0 z-40 bg-black/75 flex items-end sm:items-center justify-center p-4" onPointerDown={(e) => e.stopPropagation()}>
      <div className="w-full max-w-sm rounded-3xl bg-[#14201a] border border-lime-300/25 p-5" role="dialog" aria-label={scene.title}>
        <p className="text-lime-300/90 text-[11px] font-bold uppercase tracking-wide">{t('storyLabel')}</p>
        <p className="text-white font-black text-lg mb-3">{scene.title}</p>
        <button onClick={next} className="w-full text-left flex gap-3 items-start min-h-[7rem]" aria-live="polite">
          <span className="w-12 h-12 shrink-0 rounded-full bg-white/10 flex items-center justify-center text-2xl" aria-hidden>{SPEAKER_EMOJI[line.who]}</span>
          <span className="flex-1">
            {line.who !== 'narrator' && <span className="block text-amber-200 text-xs font-bold mb-0.5">{t(`who_${line.who}`)}</span>}
            <span className={`block text-white/90 text-sm leading-relaxed ${line.who === 'narrator' ? 'italic' : ''}`}>{line.text}</span>
          </span>
        </button>
        <div className="flex items-center gap-2 mt-4">
          <span className="flex-1 text-white/40 text-[11px]">{i + 1} / {scene.lines.length}</span>
          <button onClick={onDone} className="px-3 py-2 rounded-xl bg-white/5 text-white/70 text-xs font-bold">{t('skip')}</button>
          <button onClick={next} className="px-4 py-2 rounded-xl bg-lime-300 text-black text-sm font-black">{i + 1 < scene.lines.length ? t('nextLine') : t('gotIt')}</button>
        </div>
      </div>
    </div>
  );
}
