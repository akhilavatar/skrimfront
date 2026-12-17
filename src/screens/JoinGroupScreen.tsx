import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Users, ChevronLeft } from 'lucide-react';
import { previewGroupInvite, joinGroupInvite, type GroupInvitePreview } from '../lib/conversationsApi';
import { GROUPS_CHANGED_EVENT } from '../lib/groupsApi';
import { UserAvatar } from '../components/ui/UserAvatar';
import { groupAvatar } from '../lib/groupAvatar';

/** Opens a group invite link (/join/:token): shows the group and a Join button. */
export default function JoinGroupScreen() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const [group, setGroup] = useState<GroupInvitePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  // CON-I32: this group's link needs an admin's yes; the request is waiting.
  const [requested, setRequested] = useState(false);

  useEffect(() => {
    previewGroupInvite(token)
      .then((g) => { setGroup(g); if (g.requested) setRequested(true); })
      .catch((e: any) => setError(e?.message || "This invite link doesn't work any more."));
  }, [token]);

  const join = async () => {
    if (joining) return;
    setJoining(true);
    setError(null);
    try {
      const r = await joinGroupInvite(token);
      if (r.requested) { setRequested(true); setJoining(false); return; }
      window.dispatchEvent(new Event(GROUPS_CHANGED_EVENT));
      navigate(`/chat/${r.conversationId}`, { replace: true });
    } catch (e: any) {
      setError(e?.message || "Couldn't join. Please try again.");
      setJoining(false);
    }
  };

  // Low round 3 (CON-B121): a way back, the group's photo and description, palette colours.
  const leave = () => { if (window.history.length > 1) navigate(-1); else navigate('/connect', { replace: true }); };

  return (
    <div className="relative w-full h-full bg-[#0A0A0A] flex flex-col items-center justify-center px-8 text-center" data-testid="join-group-screen">
      <button onClick={leave} aria-label="Back" className="absolute top-4 left-4 w-11 h-11 flex items-center justify-center rounded-full bg-white/5 border border-white/10 text-white/80 hover:bg-white/10">
        <ChevronLeft size={24} />
      </button>
      {error && !group ? (
        <>
          <div className="text-4xl mb-3">🔗</div>
          <p className="text-white font-bold mb-1">Link not working</p>
          <p className="text-white/50 text-sm mb-5">{error}</p>
          <button onClick={() => navigate('/connect', { replace: true })} className="px-5 py-2.5 rounded-full bg-white/10 text-white text-sm font-bold">Go to Connect</button>
        </>
      ) : !group ? (
        <p className="text-white/50 text-sm">Loading…</p>
      ) : (
        <>
          <UserAvatar src={groupAvatar(group.conversationId, group.avatarUrl)} name={group.name} size={80} className="mb-4 ring-2 ring-[#00F0FF]/40" />
          <p className="text-white text-xl font-black mb-1">{group.name}</p>
          <p className={`text-white/60 text-sm flex items-center gap-1 ${group.description ? 'mb-3' : 'mb-6'}`}><Users size={14} className="text-[#00F0FF]" /> {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}</p>
          {group.description && <p className="text-white/70 text-sm mb-6 max-w-xs whitespace-pre-line break-words line-clamp-4">{group.description}</p>}
          {error && <p className="text-red-400 text-xs mb-3">{error}</p>}
          {group.alreadyMember ? (
            <button onClick={() => navigate(`/chat/${group.conversationId}`, { replace: true })} className="w-full max-w-xs py-3 rounded-2xl font-bold text-sm text-white bg-white/10">
              You're already in — open chat
            </button>
          ) : requested ? (
            <p className="w-full max-w-xs py-3 rounded-2xl text-sm text-white/80 bg-white/5 border border-white/10" role="status" data-testid="join-requested">
              Request sent. An admin will let you in.
            </p>
          ) : (
            <button onClick={join} disabled={joining} className="w-full max-w-xs py-3 rounded-2xl font-bold text-sm text-white bg-gradient-to-r from-[#B026FF] to-[#00F0FF] disabled:opacity-50">
              {joining ? 'Joining…' : group.requiresApproval ? 'Ask to join' : 'Join group'}
            </button>
          )}
          <button onClick={leave} className="mt-3 w-full max-w-xs py-3 rounded-2xl font-bold text-sm text-white/70 hover:text-white">Cancel</button>
        </>
      )}
    </div>
  );
}
