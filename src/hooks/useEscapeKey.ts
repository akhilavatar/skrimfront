import { useEffect, useRef } from 'react';

/**
 * Medium round 14 (IDN-B23): Esc closes the sheet or pop-up on top.
 * Only the most recently opened one reacts, so one key press never closes
 * two layers at once.
 */
const stack: number[] = [];
let nextId = 1;

export function useEscapeKey(active: boolean, onEscape: () => void) {
  const cb = useRef(onEscape);
  cb.current = onEscape;
  useEffect(() => {
    if (!active) return;
    const id = nextId++;
    stack.push(id);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (stack[stack.length - 1] !== id) return;
      e.preventDefault();
      cb.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      const i = stack.indexOf(id);
      if (i >= 0) stack.splice(i, 1);
    };
  }, [active]);
}
