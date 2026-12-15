import { useEffect, useRef, useState } from 'react';

/**
 * Shows a short notice when a game score or level progress couldn't be
 * saved online (offline, or the server refused). Progress is kept on this
 * phone and catches up the next time the game opens online.
 */
export function GameSaveNotice() {
  const [text, setText] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const onFail = (e: Event) => {
      const kind = (e as CustomEvent).detail?.kind;
      setText(kind === 'offline'
        ? "You're offline. Showing progress saved on this phone."
        : "Couldn't save online. Kept on this phone; it will sync when you're back online.");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setText(null), 4000);
    };
    window.addEventListener('skrimchat_game_save_failed', onFail);
    return () => {
      window.removeEventListener('skrimchat_game_save_failed', onFail);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  if (!text) return null;
  return (
    <div role="status" className="fixed left-1/2 -translate-x-1/2 bottom-24 z-[200] max-w-sm w-[90%] px-4 py-2.5 rounded-xl bg-black/85 border border-amber-400/40 text-amber-200 text-sm text-center shadow-lg">
      {text}
    </div>
  );
}
