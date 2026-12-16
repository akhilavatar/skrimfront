// -----------------------------------------------------------------------------
// CALL-B22: "Saved calls" — the calls bookmarked during a call, newest
// first. Tap one to open the chat with that person; remove ones you don't
// need. Group calls open nothing (the bookmark only knows the group's name).
// -----------------------------------------------------------------------------
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bookmark, Phone, Video, Trash2, Users, ChevronLeft } from 'lucide-react';
import { useCallBookmarksStore, type CallBookmark } from '../store/callBookmarksStore';
import { openOrRequestDirectChat } from '../lib/directChat';
import { flashToast } from '../lib/flashToast';

function formatLength(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  return m > 0 ? `${m} min ${s % 60} s in` : `${s} s in`;
}

function formatWhen(ms: number): string {
  return new Date(ms).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/** Older bookmarks stored a chat id ("dm-a:b") instead of a person's id; those can't open a chat. */
function looksLikeUserId(id: string): boolean {
  return !!id && !id.startsWith('dm-') && !id.includes(':');
}

export default function SavedCallsScreen() {
  const navigate = useNavigate();
  const bookmarks = useCallBookmarksStore((s) => s.bookmarks);
  const loadError = useCallBookmarksStore((s) => s.error);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    void useCallBookmarksStore.getState().hydrate().finally(() => setLoading(false));
  }, []);

  const open = async (b: CallBookmark) => {
    if (b.isGroupCall) { flashToast('Open the group from your chats to call again.'); return; }
    if (b.contactId.startsWith('dm-')) { navigate(`/chat/${b.contactId}`); return; }
    if (!looksLikeUserId(b.contactId)) { flashToast("This saved call can't open a chat."); return; }
    setBusyId(b.id);
    try {
      const out = await openOrRequestDirectChat(b.contactId);
      if (out.kind === 'conversation') navigate(`/chat/${out.conversation.conversationId}`);
      else flashToast(out.kind === 'request_sent' ? "Request sent — you don't follow each other yet." : out.message);
    } catch {
      flashToast("Couldn't open the chat. Try again.");
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (b: CallBookmark) => {
    if (!window.confirm(`Remove the saved call with ${b.contactName}?`)) return;
    const ok = await useCallBookmarksStore.getState().removeBookmark(b.id);
    if (!ok) flashToast("Couldn't remove it. Check your connection and try again.");
  };

  const sorted = [...bookmarks].sort((a, b) => b.bookmarkedAt - a.bookmarkedAt);

  return (
    <div className="min-h-screen bg-[#0A0A14] pb-24">
      <header className="sticky top-0 z-20 bg-[#0A0A14]/80 backdrop-blur-xl flex items-center gap-3 px-4 py-3 border-b border-white/5">
        <button onClick={() => navigate(-1)} aria-label="Back" className="min-w-11 min-h-11 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/10 transition-colors">
          <ChevronLeft className="w-6 h-6 text-white" />
        </button>
        <h1 className="text-lg font-bold text-white flex items-center gap-2">
          <Bookmark className="w-4 h-4 text-neon-purple" /> Saved calls
        </h1>
      </header>

      {loadError && <p role="status" className="mx-4 mt-3 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">{loadError}</p>}

      {loading && sorted.length === 0 ? (
        <p className="text-center text-white/40 text-sm mt-16">Loading…</p>
      ) : sorted.length === 0 ? (
        <div className="text-center mt-16 px-8">
          <Bookmark className="w-10 h-10 text-white/15 mx-auto mb-3" />
          <p className="text-white/60 text-sm">No saved calls yet.</p>
          <p className="text-white/30 text-xs mt-1">During a call, tap the bookmark button to save it here.</p>
        </div>
      ) : (
        <ul className="px-4 pt-3 flex flex-col gap-2">
          {sorted.map((b) => (
            <li key={b.id} className="flex items-center gap-3 bg-white/5 rounded-2xl px-3 py-3">
              <button onClick={() => void open(b)} disabled={busyId === b.id} className="flex items-center gap-3 flex-1 min-w-0 text-left disabled:opacity-50">
                <div className="w-10 h-10 rounded-full bg-white/10 overflow-hidden flex items-center justify-center shrink-0">
                  {b.contactAvatar ? <img src={b.contactAvatar} alt="" className="w-full h-full object-cover" /> : b.isGroupCall ? <Users className="w-4 h-4 text-white/60" /> : <span className="text-white font-bold">{b.contactName.charAt(0)}</span>}
                </div>
                <div className="min-w-0">
                  <p className="text-white text-sm font-semibold truncate">{b.contactName}</p>
                  <p className="text-white/40 text-xs flex items-center gap-1">
                    {b.type === 'video' ? <Video className="w-3 h-3" /> : <Phone className="w-3 h-3" />}
                    {formatWhen(b.bookmarkedAt)} · {formatLength(b.durationAtBookmark)}
                  </p>
                  {b.note && <p className="text-white/60 text-xs truncate mt-0.5">{b.note}</p>}
                </div>
              </button>
              <button onClick={() => void remove(b)} aria-label={`Remove saved call with ${b.contactName}`} className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4 text-white/40" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
