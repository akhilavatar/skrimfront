/**
 * The Pulse mood row + "Mood Weather".
 *
 *  - Chips: All + the 6 moods. A glowing dot marks a mood with posts newer
 *    than the last time you opened it.
 *  - Mood Weather: a slim live bar showing how SkrimChat feels right now —
 *    the real mix of moods posted in the last 24 hours ("Today SkrimChat
 *    feels 🔥 42% Hype"). Tap a colour to jump to that mood.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { MOODS } from '../lib/moods';
import { getMoodWeather, type MoodWeather } from '../lib/pulseContentApi';

export const ALL = 'all';
const SEEN_KEY = 'skrimchat_mood_seen';
const REFRESH_MS = 2 * 60 * 1000;

function readSeen(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {}; } catch { return {}; }
}

export function MoodBar({ selectedMood, onSelect }: { selectedMood: string; onSelect: (id: string) => void }) {
  const [weather, setWeather] = useState<MoodWeather | null>(null);
  const [seen, setSeen] = useState<Record<string, string>>(readSeen);

  useEffect(() => {
    let active = true;
    const load = () => getMoodWeather().then(w => active && setWeather(w)).catch(() => { /* bar simply stays hidden */ });
    load();
    const t = window.setInterval(load, REFRESH_MS);
    return () => { active = false; window.clearInterval(t); };
  }, []);

  // Opening a mood marks it as seen.
  useEffect(() => {
    if (selectedMood === ALL) return;
    const next = { ...readSeen(), [selectedMood]: new Date().toISOString() };
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    setSeen(next);
  }, [selectedMood]);

  const isFresh = (id: string) => {
    const latest = weather?.latestAt?.[id];
    if (!latest || id === selectedMood) return false;
    const last = seen[id];
    // Never opened: only flag moods with something from the last 24 hours.
    if (!last) return Date.now() - new Date(latest).getTime() < 24 * 3600 * 1000;
    return new Date(latest).getTime() > new Date(last).getTime();
  };

  const segments = useMemo(() => {
    const total = weather?.total24h || 0;
    if (!total) return [];
    return MOODS.map(m => ({ ...m, n: weather!.last24h[m.id] || 0, pct: Math.round(((weather!.last24h[m.id] || 0) / total) * 100) }))
      .filter(s => s.n > 0)
      .sort((a, b) => b.n - a.n);
  }, [weather]);
  const top = segments[0];

  return (
    <div>
      <div className="flex gap-2 px-4 pr-10 py-2 overflow-x-auto no-scrollbar" style={{ maskImage: 'linear-gradient(to right, black 85%, transparent)', WebkitMaskImage: 'linear-gradient(to right, black 85%, transparent)' }}>
        {[{ id: ALL, label: 'All', emoji: '✨', color: '#B026FF' }, ...MOODS].map(m => {
          const active = selectedMood === m.id;
          const fresh = m.id !== ALL && isFresh(m.id);
          return (
            <button
              key={m.id}
              type="button"
              aria-pressed={active}
              aria-label={fresh ? `${m.label} — new posts` : m.label}
              title={'hint' in m ? (m as any).hint : 'Every mood'}
              onClick={() => { if (!active) onSelect(m.id); }}
              className={`relative shrink-0 flex items-center gap-1 min-h-9 px-3 py-1.5 rounded-full border text-xs font-bold transition-all duration-200 ${
                active ? 'text-white scale-105' : 'border-white/10 bg-white/5 text-gray-300 hover:bg-white/10'
              }`}
              style={active ? { borderColor: m.color, backgroundColor: `${m.color}26`, color: m.color, boxShadow: `0 0 12px ${m.color}40` } : undefined}
            >
              <span className="text-base">{m.emoji}</span> {m.label}
              {fresh && (
                <span aria-hidden className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-skrim-bg motion-safe:animate-pulse" style={{ backgroundColor: m.color, boxShadow: `0 0 8px ${m.color}` }} />
              )}
            </button>
          );
        })}
      </div>

      {weather && (
        <div className="px-4 pb-2">
          {top ? (
            <>
              <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-white/5" role="img" aria-label={`Mood Weather: ${segments.map(s => `${s.label} ${s.pct}%`).join(', ')}`}>
                {segments.map(s => (
                  <button
                    key={s.id}
                    type="button"
                    tabIndex={-1}
                    title={`${s.emoji} ${s.label} · ${s.pct}%`}
                    onClick={() => onSelect(s.id)}
                    className="h-full transition-[filter] hover:brightness-125"
                    style={{ width: `${Math.max(s.pct, 3)}%`, backgroundColor: s.color }}
                  />
                ))}
              </div>
              <p className="mt-1 text-[11px] text-white/45">
                Today SkrimChat feels <span className="font-bold" style={{ color: top.color }}>{top.emoji} {top.pct}% {top.label}</span>
              </p>
            </>
          ) : (
            <p className="text-[11px] text-white/35">Mood Weather: quiet so far today — set the mood with your post ✨</p>
          )}
        </div>
      )}
    </div>
  );
}
