/**
 * Sanjeevani — the camp screen: the 3D yard on top, then the supplies and
 * people counts and one card for each building (build or improve with
 * supplies). Works without 3D too: then only the cards show.
 */
import { useEffect, useRef, useState } from 'react';
import { BUILDINGS, MAX_LEVEL, build, canBuild, levelOf, loadSettlement, saveSettlement, type Settlement as Camp } from '../../lib/sanj/settlement';
import { useSanjT } from '../../lib/sanj/i18n';
import type { CampView } from '../../lib/sanj/settle3d';
import { SCENES, seenScenes, type Scene } from '../../lib/sanj/story';
import StoryScene from './StoryScene';

export default function Settlement({ gl, low }: { gl: boolean; low: boolean }) {
  const { t } = useSanjT();
  const fmt = (n: number) => n.toLocaleString('en-IN');
  const [st, setSt] = useState<Camp>(loadSettlement);
  const [replay, setReplay] = useState<Scene | null>(null);
  const seen = SCENES.filter((sc) => seenScenes().includes(sc.id));
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<CampView | null>(null);
  useEffect(() => {
    const cv = canvas.current;
    if (!gl || !cv) return;
    let gone = false;
    import('../../lib/sanj/settle3d').then(({ createCamp }) => {
      if (gone) return;
      try { view.current = createCamp(cv, low); view.current.update(st); } catch { /* the cards still work */ }
    }).catch(() => { /* the cards still work */ });
    const onResize = () => view.current?.resize();
    window.addEventListener('resize', onResize);
    return () => { gone = true; window.removeEventListener('resize', onResize); view.current?.dispose(); view.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, low]);
  useEffect(() => { view.current?.update(st); }, [st]);
  const doBuild = (id: (typeof BUILDINGS)[number]['id']) => { const n = build(st, id); if (n !== st) { saveSettlement(n); setSt(n); } };
  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-6 max-w-xl mx-auto w-full">
      {gl && <canvas ref={canvas} className="w-full h-56 rounded-2xl mb-3 block" aria-label={t('campTitle')} />}
      <div className="flex gap-2 mb-3">
        <div className="flex-1 rounded-2xl bg-white/5 p-3 text-center"><p className="text-white font-black text-xl">📦 {fmt(st.supplies)}</p><p className="text-white/55 text-[11px]">{t('campSupplies')}</p></div>
        <div className="flex-1 rounded-2xl bg-white/5 p-3 text-center"><p className="text-white font-black text-xl">🧑‍🤝‍🧑 {fmt(st.people)}</p><p className="text-white/55 text-[11px]">{t('campPeople')}</p></div>
      </div>
      <p className="text-white/60 text-xs mb-3">{t('campHow')}</p>
      <div className="space-y-2">
        {BUILDINGS.map((b) => {
          const lv = levelOf(st, b.id), c = canBuild(st, b.id);
          return (
            <div key={b.id} className="rounded-2xl bg-white/5 p-3 flex items-center gap-3">
              <span className="text-2xl" aria-hidden>{b.emoji}</span>
              <div className="flex-1 min-w-0">
                <p className="text-white font-bold text-sm">{t(`bld_${b.id}`)} {lv > 0 && <span className="text-lime-300 text-xs">· {t('campLevel', { n: fmt(lv) })}</span>}</p>
                <p className="text-white/55 text-[11px] leading-snug">{t(`bldDesc_${b.id}`)}</p>
                {!c.ok && c.why === 'people' && <p className="text-amber-300/80 text-[11px]">{t('campNeedPeople', { n: fmt(c.need) })}</p>}
              </div>
              {lv >= MAX_LEVEL ? <span className="text-lime-300 text-xs font-bold">{t('campDone')}</span> : (
                <button disabled={!c.ok} onClick={() => doBuild(b.id)}
                  className="px-3 py-2 rounded-xl text-xs font-black bg-lime-300 text-black disabled:bg-white/10 disabled:text-white/40 whitespace-nowrap">
                  {lv === 0 ? t('campBuild') : t('campUpgrade')} · 📦 {fmt(b.cost[lv])}
                </button>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-white font-black text-sm mt-6 mb-2">📖 {t('storySoFar')}</p>
      {seen.length === 0 ? <p className="text-white/50 text-xs">{t('storyNone')}</p> : (
        <div className="space-y-1.5">
          {seen.map((sc) => (
            <button key={sc.id} onClick={() => setReplay(sc)} className="w-full text-left rounded-xl bg-white/5 px-3 py-2 text-white/85 text-sm">▶ {sc.title}</button>
          ))}
        </div>
      )}
      <p className="text-white/40 text-[11px] leading-snug mt-6 text-center">ℹ️ {t('madeUp')}</p>
      {replay && <div className="fixed inset-0 z-50"><StoryScene scene={replay} onDone={() => setReplay(null)} /></div>}
    </div>
  );
}
