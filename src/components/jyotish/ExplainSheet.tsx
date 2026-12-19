/**
 * Jyotish Mitra round 2 — "tap to explain".
 * A bottom sheet that shows the astrologer's approved explanation for one
 * thing (a planet, a house, a Lagna, a Nakshatra, a chart, a term):
 * what it is in plain words, whether it is supportive, mixed or challenging,
 * and the expert detail for people who want it. Nothing is made up: when the
 * astrologer hasn't written an explanation yet, it says so.
 */
import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { getTexts, type ExplainText, type Tone } from '../../lib/jyotishApi';

const RTL = new Set(['ur', 'ks', 'sd', 'ar', 'fa', 'he']);
const EXPERT_KEY = 'skrim_jyotish_expert';

export function isExpertMode(): boolean {
  try { return localStorage.getItem(EXPERT_KEY) === '1'; } catch { return false; }
}
export function setExpertMode(on: boolean): void {
  try { localStorage.setItem(EXPERT_KEY, on ? '1' : '0'); } catch { /* storage blocked */ }
}

export const TONE_LABEL: Record<Tone, { label: string; className: string }> = {
  supportive: { label: 'Supportive', className: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' },
  mixed: { label: 'Mixed', className: 'bg-amber-500/15 text-amber-200 border-amber-400/30' },
  challenging: { label: 'Challenging', className: 'bg-rose-500/15 text-rose-200 border-rose-400/30' },
};

export interface ExplainTarget {
  /** Text key, e.g. "graha_in_house.sun.10". */
  key: string;
  /** Shown as the heading while loading or when no text exists yet. */
  label: string;
}

export function ExplainSheet({ target, onClose }: { target: ExplainTarget | null; onClose: () => void }) {
  const [text, setText] = useState<ExplainText | null>(null);
  const [note, setNote] = useState<ExplainText | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [showDetail, setShowDetail] = useState(isExpertMode());

  useEffect(() => {
    if (!target) return;
    let live = true;
    setState('loading');
    setText(null);
    setNote(null);
    setShowDetail(isExpertMode());
    getTexts([target.key, 'note.single_placement'])
      .then((t) => {
        if (!live) return;
        setText(t[target.key] ?? null);
        setNote(t['note.single_placement'] ?? null);
        setState('ready');
      })
      .catch(() => live && setState('error'));
    return () => { live = false; };
  }, [target?.key]);

  if (!target) return null;
  const dir = text && RTL.has(text.lang) ? 'rtl' : 'ltr';

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60" role="dialog" aria-modal="true" aria-label={target.label} onClick={onClose}>
      <div
        className="w-full max-w-lg max-h-[80vh] overflow-y-auto rounded-t-3xl bg-[#12121c] border-t border-white/10 p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 mb-3">
          <h2 className="flex-1 text-lg font-bold text-white leading-snug" dir={dir}>{text?.title ?? target.label}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="min-h-11 min-w-11 -mr-2 -mt-2 rounded-full flex items-center justify-center text-white/70 hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>
        {state === 'loading' && <p className="text-sm text-white/50">Loading…</p>}
        {state === 'error' && <p className="text-sm text-rose-300">Couldn't load this explanation. Check your internet and try again.</p>}
        {state === 'ready' && !text && (
          <p className="text-sm text-white/60">The astrologer hasn't added an explanation for this yet. It will show here once it's approved.</p>
        )}
        {state === 'ready' && text && (
          <div dir={dir} className="flex flex-col gap-3">
            {text.tone && (
              <span className={`self-start text-xs font-bold px-3 py-1 rounded-full border ${TONE_LABEL[text.tone].className}`}>{TONE_LABEL[text.tone].label}</span>
            )}
            <p className="text-[15px] text-white/90 leading-relaxed whitespace-pre-line">{text.simple}</p>
            {text.detail && (
              showDetail ? (
                <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3">
                  <p className="text-xs font-bold text-neon-blue mb-1">For those who know astrology</p>
                  <p className="text-sm text-white/75 leading-relaxed whitespace-pre-line">{text.detail}</p>
                </div>
              ) : (
                <button type="button" onClick={() => setShowDetail(true)} className="self-start min-h-11 text-sm font-bold text-neon-blue">More detail</button>
              )
            )}
            {text.tone && note && <p className="text-xs text-white/50 leading-relaxed whitespace-pre-line">{note.simple}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
