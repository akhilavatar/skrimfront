/**
 * Medium round 15 (DIS-B09, SIG-B07, VIB-B08, WLD-D01): cards and rows that are
 * built as <div role="button" tabIndex={0}> can be focused with Tab, and this
 * makes Enter or Space press them, the same as a real button.
 */
export function installKeyboardActivate(): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented || (e.key !== 'Enter' && e.key !== ' ')) return;
    const el = e.target as HTMLElement | null;
    if (!el || el.getAttribute('role') !== 'button') return;
    const tag = el.tagName;
    if (tag === 'BUTTON' || tag === 'A' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable) return;
    e.preventDefault();
    el.click();
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}
