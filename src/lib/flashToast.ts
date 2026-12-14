/**
 * src/lib/flashToast.ts
 *
 * A small message at the top of the screen that shows for a few seconds.
 * It lives on document.body, so it still shows after the sheet or screen
 * that triggered it has closed (several "send" sheets used to close with
 * no word at all on whether the send worked).
 */

const HOST_ID = 'skrim-flash-toast';

export function flashToast(message: string, durationMs = 3500): void {
  if (typeof document === 'undefined' || !message) return;
  document.getElementById(HOST_ID)?.remove();
  const el = document.createElement('div');
  el.id = HOST_ID;
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.textContent = message;
  Object.assign(el.style, {
    position: 'fixed',
    top: '24px',
    left: '50%',
    transform: 'translateX(-50%)',
    zIndex: '100000',
    maxWidth: '90vw',
    padding: '8px 16px',
    borderRadius: '9999px',
    background: 'rgba(0,0,0,0.9)',
    border: '1px solid rgba(255,255,255,0.2)',
    color: '#fff',
    fontSize: '12px',
    fontWeight: '700',
    textAlign: 'center',
    pointerEvents: 'none',
  } as Partial<CSSStyleDeclaration>);
  document.body.appendChild(el);
  window.setTimeout(() => { if (el.isConnected) el.remove(); }, durationMs);
}

let listening = false;

/**
 * Many screens announce a result by firing a `skrimchat_toast` window
 * event, but nothing was listening, so those messages never showed (group
 * admin actions, server refusals, upload errors). Call once at app start.
 */
export function installSkrimToastListener(): () => void {
  if (listening || typeof window === 'undefined') return () => {};
  listening = true;
  const onToast = (e: Event) => {
    const detail = (e as CustomEvent).detail;
    const text = typeof detail === 'string' ? detail : detail?.message;
    if (typeof text === 'string' && text.trim()) flashToast(text);
  };
  window.addEventListener('skrimchat_toast', onToast);
  return () => { window.removeEventListener('skrimchat_toast', onToast); listening = false; };
}
