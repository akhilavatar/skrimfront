import React, { useCallback, useEffect, useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { getSystemHealth, uptimeWords, type SystemHealth } from '../lib/adminSystemApi';

/** Round 11 (ADM-I05): admin "System health" card, read-only. */
export function SystemHealthCard() {
  const [health, setHealth] = useState<SystemHealth | null | undefined>(undefined);
  const [error, setError] = useState(false);
  const load = useCallback(async () => {
    setError(false);
    try { setHealth(await getSystemHealth()); } catch { setError(true); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (health === null) return null; // not an admin on the server
  const dot = (ok: boolean) => <span className={`inline-block w-2 h-2 rounded-full ${ok ? 'bg-green-400' : 'bg-red-400'}`} />;
  return (
    <section className="bg-skrim-surface p-4 rounded-xl border border-white/5" data-testid="system-health">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-xs text-gray-400 font-bold uppercase tracking-wider flex items-center gap-2"><Activity className="w-4 h-4" /> System health</h4>
        <button onClick={() => void load()} aria-label="Refresh system health" className="w-11 h-11 -m-3 flex items-center justify-center text-white/50"><RefreshCw className="w-4 h-4" /></button>
      </div>
      {error ? (
        <p className="text-sm text-red-300">Couldn't reach the server.</p>
      ) : !health ? (
        <p className="text-sm text-white/50">Checking…</p>
      ) : (
        <div className="grid grid-cols-2 gap-2 text-sm">
          <p className="flex items-center gap-2">{dot(health.postgres.ok)} Database <span className="text-white/40">{health.postgres.ms} ms</span></p>
          <p className="flex items-center gap-2">{dot(health.redis.ok)} Redis <span className="text-white/40">{health.redis.ms} ms</span></p>
          <p className="text-white/70">Up {uptimeWords(health.uptimeSeconds)}</p>
          <p className="text-white/70">{health.memoryMb} MB memory</p>
          {health.openSockets != null && <p className="text-white/70 col-span-2">{health.openSockets} open connections</p>}
        </div>
      )}
    </section>
  );
}
