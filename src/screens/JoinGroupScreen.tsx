import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Users } from 'lucide-react';
import { previewGroupInvite, joinGroupInvite, type GroupInvitePreview } from '../lib/conversationsApi';
import { GROUPS_CHANGED_EVENT } from '../lib/groupsApi';
import { UserAvatar } from '../components/ui/UserAvatar';

/** Opens a group invite link (/join/:token): shows the group and a Join button. */
export default function JoinGroupScreen() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const [group, setGroup] = useState<GroupInvitePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    previewGroupInvite(token)
      .then(setGroup)
      .catch((e: any) => setError(e?.message || "This invite link doesn't work any more."));
  }, [token]);

  const join = async () => {
    if (joining) return;
    setJoining(true);
    setError(null);
    try {
      const r = await joinGroupInvite(token);
      window.dispatchEvent(new Event(GROUPS_CHANGED_EVENT));
      navigate(`/chat/${r.conversationId}`, { replace: true });
    } catch (e: any) {
      setError(e?.message || "Couldn't join. Please try again.");
      setJoining(false);
    }
  };

  return (
    <div className="w-full h-full bg-[#0A0A12] flex flex-col items-center justify-center px-8 text-center" data-testid="join-group-screen">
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
          <UserAvatar src={group.avatarUrl} name={group.name} size={80} className="mb-4" />
          <p className="text-white text-xl font-black mb-1">{group.name}</p>
          <p className="text-white/50 text-sm mb-6 flex items-center gap-1"><Users size={14} /> {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}</p>
          {error && <p className="text-red-400 text-xs mb-3">{error}</p>}
          {group.alreadyMember ? (
            <button onClick={() => navigate(`/chat/${group.conversationId}`, { replace: true })} className="w-full max-w-xs py-3 rounded-2xl font-bold text-sm text-white bg-white/10">
              You're already in — open chat
            </button>
          ) : (
            <button onClick={join} disabled={joining} className="w-full max-w-xs py-3 rounded-2xl font-bold text-sm text-black bg-gradient-to-r from-neon-purple to-neon-blue disabled:opacity-50">
              {joining ? 'Joining…' : 'Join group'}
            </button>
          )}
        </>
      )}
    </div>
  );
}
