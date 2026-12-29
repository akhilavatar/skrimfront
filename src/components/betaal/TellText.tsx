/**
 * Vikram aur Betaal — text that appears word by word as Betaal tells it
 * (about 30 words a second). Tap to show it all at once. With reduced motion
 * the whole text shows at once. Words not yet told keep their space, so the
 * card never jumps; screen readers get the whole text straight away.
 */
import { useEffect, useRef, useState } from 'react';

const WORDS_PER_SECOND = 30;

export function TellText({ text, onDone, className, wps = WORDS_PER_SECOND }: { text: string; onDone?: () => void; className?: string; wps?: number }) {
  // words and the spaces between them, so the text keeps its own spacing
  const parts = text.split(/(\s+)/);
  const words = parts.filter((w) => w.trim()).length;
  const reduce = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // how many words are out, for which text (so a new text never counts the old one's words)
  const [told, setTold] = useState({ text, n: reduce ? words : 0 });
  const shown = told.text === text ? told.n : reduce ? words : 0;
  const doneRef = useRef<(() => void) | undefined>(onDone);
  doneRef.current = onDone;
  const saidFor = useRef<string | null>(null);

  // start again whenever the text changes
  useEffect(() => {
    if (reduce || words === 0) { setTold({ text, n: words }); return; }
    setTold({ text, n: 0 });
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const n = Math.min(words, Math.floor(((now - start) / 1000) * wps) + 1);
      setTold((t) => (t.text === text && t.n >= n ? t : { text, n }));
      if (n < words) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, words, wps, reduce]);

  // say once per text when the whole of it is out
  useEffect(() => {
    if (told.text === text && told.n >= words && saidFor.current !== text) { saidFor.current = text; doneRef.current?.(); }
  }, [told, text, words]);

  let w = 0;
  return (
    <p className={className} onClick={() => setTold({ text, n: words })} style={{ cursor: shown < words ? 'pointer' : undefined }}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {parts.map((part, i) => {
          if (!part.trim()) return part;
          const visible = w++ < shown;
          return <span key={i} style={{ opacity: visible ? 1 : 0, transition: 'opacity 0.18s ease-out' }}>{part}</span>;
        })}
      </span>
    </p>
  );
}
