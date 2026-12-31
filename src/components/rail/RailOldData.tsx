/**
 * Skrim Rail — the "old timetable, please check" note, and "This time is
 * wrong": pick the stop, say what is right (optional), send.
 */
import { useState } from 'react';
import { sendTimeIssue, type StopRow } from '../../lib/railApi';
import { useT } from '../../lib/rail/i18n';

export function oldMonth(oldSince: string, lang: string): string {
  return new Date(`${oldSince}-01T00:00:00Z`).toLocaleDateString(lang, { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export function RailOldNote({ oldSince }: { oldSince: string }) {
  const { t, lang } = useT();
  return <p role="note" className="rounded-2xl bg-amber-400/10 border border-amber-300/30 px-3 py-2 text-xs text-amber-100">{t('odNote', { d: oldMonth(oldSince, lang) })}</p>;
}

export function RailTimeWrong({ trainNumber, stops }: { trainNumber: string; stops: StopRow[] }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      await sendTimeIssue({ trainNumber, stationCode: code, note: note.trim() || undefined });
      setDone(true);
      setOpen(false);
      setNote('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : t('loadFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <button type="button" aria-expanded={open} onClick={() => { setOpen((v) => !v); setDone(false); }} className="self-start min-h-11 text-sm underline text-white/70">{t('twTitle')}</button>
      {done && <p role="status" className="text-xs text-emerald-200">{t('twThanks')}</p>}
      {open && (
        <form className="flex flex-col gap-2 rounded-2xl bg-white/5 border border-white/10 p-3" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <select value={code} onChange={(e) => setCode(e.target.value)} aria-label={t('atStation')} className="min-h-11 rounded-xl bg-[#1a1a1a] px-3 text-sm">
            <option value="">{t('atStation')}</option>
            {stops.map((s) => <option key={s.seq} value={s.code}>{s.name} ({s.code})</option>)}
          </select>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} aria-label={t('twNote')} placeholder={t('twNote')} className="min-h-11 rounded-xl bg-white/10 px-3 text-sm" />
          <button type="submit" disabled={!code || busy} className="min-h-11 rounded-xl bg-neon-blue text-black text-sm font-black disabled:opacity-50">{t('twSend')}</button>
          {err && <p role="alert" className="text-xs text-amber-200">{err}</p>}
        </form>
      )}
    </div>
  );
}
