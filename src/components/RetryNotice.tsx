import React, { useEffect, useState } from 'react';
import { RETRY_EVENT, retryChipText, type RateLimitedDetail } from '../lib/system/retryFetch';

/** Round 11 (ADM-I03): a small chip while the server asks the app to slow down. */
export function RetryNotice() {
  const [detail, setDetail] = useState<RateLimitedDetail | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;
    const on = (e: Event) => {
      const d = (e as CustomEvent<RateLimitedDetail>).detail;
      if (!d) return;
      setDetail(d);
      if (t) clearTimeout(t);
      t = setTimeout(() => setDetail(null), Math.min(8, Math.max(3, d.seconds)) * 1000);
    };
    window.addEventListener(RETRY_EVENT, on);
    return () => { window.removeEventListener(RETRY_EVENT, on); if (t) clearTimeout(t); };
  }, []);
  if (!detail) return null;
  return (
    <div className="fixed top-3 inset-x-0 z-[600] flex justify-center pointer-events-none" role="status" aria-live="polite" data-testid="retry-notice">
      <span className="px-3 py-1.5 rounded-full bg-skrim-surface-2 border border-white/10 text-white/80 text-xs font-medium shadow-lg">
        {retryChipText(detail)}
      </span>
    </div>
  );
}
