/**
 * src/lib/actionToast.ts
 *
 * Improvements round 3 (VIB-I01, CAL-I01, VEL-I04): a small message at the
 * bottom of the screen with one button, like "Reshared · Undo" or
 * "Couldn't reshare · Retry". It replaces browser confirm()/alert() pop-ups.
 * Like flashToast it lives on document.body, so it still shows after the
 * sheet that started it has closed.
 *
 * `delayedAction` is for deletes: the item disappears at once, the real
 * delete runs after a few seconds, and Undo inside that time cancels it, so
 * Undo really brings the item back.
 */

const HOST_ID = 'skrim-action-toast';

export interface ActionToastOptions {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
  /** Called when the toast goes away without the button being pressed. */
  onTimeout?: () => void;
}

let current: { el: HTMLElement; timer: number; finish: (pressed: boolean) => void } | null = null;

/** Close whatever action toast is showing, as if its time ran out. */
export function dismissActionToast(): void {
  current?.finish(false);
}

export function actionToast(opts: ActionToastOptions): () => void {
  if (typeof document === 'undefined' || !opts.message) return () => {};
  // A new toast settles the old one first (its pending action goes ahead).
  current?.finish(false);
  const el = document.createElement('div');
  el.id = HOST_ID;
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  Object.assign(el.style, {
    position: 'fixed',
    left: '50%',
    bottom: 'calc(env(safe-area-inset-bottom, 0px) + 88px)',
    transform: 'translateX(-50%)',
    zIndex: '100000',
    maxWidth: 'min(92vw, 420px)',
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '6px 6px 6px 16px',
    borderRadius: '9999px',
    background: 'rgba(15,15,22,0.92)',
    backdropFilter: 'blur(12px)',
    border: '1px solid rgba(255,255,255,0.18)',
    color: '#fff',
    fontSize: '13px',
    fontWeight: '600',
    boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
  } as Partial<CSSStyleDeclaration>);
  const text = document.createElement('span');
  text.textContent = opts.message;
  el.appendChild(text);
  let settled = false;
  const finish = (pressed: boolean) => {
    if (settled) return;
    settled = true;
    window.clearTimeout(timer);
    if (el.isConnected) el.remove();
    if (current?.el === el) current = null;
    if (pressed) opts.onAction?.();
    else opts.onTimeout?.();
  };
  if (opts.actionLabel && opts.onAction) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = opts.actionLabel;
    Object.assign(btn.style, {
      minHeight: '36px',
      padding: '0 14px',
      borderRadius: '9999px',
      background: 'rgba(255,255,255,0.14)',
      color: '#fff',
      fontWeight: '800',
      fontSize: '13px',
      border: 'none',
      cursor: 'pointer',
    } as Partial<CSSStyleDeclaration>);
    btn.addEventListener('click', () => finish(true));
    el.appendChild(btn);
  } else {
    el.style.padding = '10px 16px';
  }
  document.body.appendChild(el);
  const timer = window.setTimeout(() => finish(false), opts.durationMs ?? 5000);
  current = { el, timer, finish };
  return () => finish(false);
}

/**
 * Hide the item now, run `commit` after `delayMs` unless Undo is pressed.
 * `hide` and `restore` change only what's on screen. If `commit` fails the
 * item comes back and a "Couldn't … · Retry" toast shows.
 */
export function delayedAction(opts: {
  message: string;
  hide: () => void;
  restore: () => void;
  commit: () => Promise<unknown>;
  failMessage?: string;
  delayMs?: number;
}): void {
  opts.hide();
  const run = () => {
    opts.commit().catch(() => {
      opts.restore();
      actionToast({ message: opts.failMessage || "Couldn't do that. Check your connection.", actionLabel: 'Retry', onAction: () => delayedAction(opts) });
    });
  };
  actionToast({
    message: opts.message,
    actionLabel: 'Undo',
    onAction: () => opts.restore(),
    onTimeout: run,
    durationMs: opts.delayMs ?? 5000,
  });
}

/** An error with a Retry button, in place of alert(). */
export function retryToast(message: string, retry: () => void): void {
  actionToast({ message, actionLabel: 'Retry', onAction: retry, durationMs: 6000 });
}

// If the app is closed or hidden while a delete waits, do it now rather than
// lose it (Undo is no longer possible once the app is away).
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => dismissActionToast());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') dismissActionToast(); });
}
