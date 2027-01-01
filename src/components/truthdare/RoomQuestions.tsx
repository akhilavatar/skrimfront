import React, { useCallback, useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { roomQuestions, type RoomQuestions as Qs } from '../../lib/truthdare/partyApi';
import { checkOwnPrompt, OWN_MAX_LEN } from '../../lib/truthdare/ownPrompts';

/**
 * Jan 2027: write your own truths and dares for a Truth or Dare room. The
 * bottle deals them mixed in with the pack; the others only see how many
 * there are until one comes up. Anyone can report one that comes up. They're
 * deleted when the room closes.
 */
export function RoomQuestionsBox({ roomId }: { roomId: string }) {
  const [qs, setQs] = useState<Qs | null>(null);
  const [kind, setKind] = useState<'T' | 'D'>('T');
  const [text, setText] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => { roomQuestions.list(roomId).then(setQs).catch(() => setQs({ mine: [], total: 0 })); }, [roomId]);
  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  const add = async () => {
    const c = checkOwnPrompt(text);
    if (!c.ok) { setErr(c.reason); return; }
    setBusy(true); setErr(null);
    try { setQs(await roomQuestions.add(roomId, kind, c.text)); setText(''); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  };
  const remove = async (id: number) => {
    try { setQs(await roomQuestions.remove(roomId, id)); } catch (e) { setErr((e as Error).message); }
  };

  const others = qs ? qs.total - qs.mine.length : 0;
  return (
    <div className="rounded-2xl bg-white/5 border border-white/10 p-3" data-testid="room-questions">
      <p className="text-white font-bold text-sm">✍️ Add your own questions</p>
      <p className="text-white/50 text-[11px] mt-0.5">They get mixed into the deck. Keep them fun and not explicit. Anyone can report one, and they're deleted when the room closes.</p>
      <div className="flex gap-2 mt-2" role="group" aria-label="Truth or dare">
        {(['T', 'D'] as const).map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}
            className={`min-h-10 px-4 rounded-xl text-xs font-black border ${kind === k ? (k === 'T' ? 'bg-sky-500/25 border-sky-300 text-white' : 'bg-orange-500/25 border-orange-300 text-white') : 'bg-white/5 border-white/10 text-white/60'}`}>
            {k === 'T' ? 'Truth' : 'Dare'}
          </button>
        ))}
      </div>
      <div className="flex gap-2 mt-2">
        <input value={text} onChange={(e) => { setText(e.target.value.slice(0, OWN_MAX_LEN)); setErr(null); }} onKeyDown={(e) => e.key === 'Enter' && void add()}
          placeholder={kind === 'T' ? 'Write a truth question…' : 'Write a dare…'} aria-label={kind === 'T' ? 'Your truth question' : 'Your dare'}
          className="flex-1 min-h-11 rounded-xl bg-black/30 border border-white/15 px-3 text-sm text-white placeholder:text-white/40" />
        <button type="button" aria-label="Add your question" disabled={busy || !text.trim()} onClick={() => void add()} className="min-w-11 rounded-xl bg-amber-400 text-black flex items-center justify-center disabled:opacity-40">
          <Plus className="w-5 h-5" />
        </button>
      </div>
      {err && <p className="text-red-300 text-xs mt-1" role="alert">{err}</p>}
      {qs && qs.mine.length > 0 && (
        <ul className="mt-2 space-y-1">
          {qs.mine.map((q) => (
            <li key={q.id} className="flex items-start gap-2 text-sm text-white/90 bg-black/20 rounded-xl px-2.5 py-1.5">
              <span className={`text-[10px] font-black mt-0.5 ${q.kind === 'T' ? 'text-sky-300' : 'text-orange-300'}`}>{q.kind === 'T' ? 'TRUTH' : 'DARE'}</span>
              <span className="flex-1">{q.text}</span>
              <button type="button" aria-label="Remove this question" onClick={() => void remove(q.id)} className="min-w-8 min-h-8 flex items-center justify-center rounded-full hover:bg-white/10"><X className="w-3.5 h-3.5 text-white/60" /></button>
            </li>
          ))}
        </ul>
      )}
      {others > 0 && <p className="text-white/50 text-[11px] mt-2">Your friends added {others} more. They're a surprise.</p>}
    </div>
  );
}
