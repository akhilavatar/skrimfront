import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { getFollowers, getFollowing, type UserProfile } from '../lib/userProfileApi';
import { DEFAULT_AVATAR } from '../lib/defaultAvatar';

/**
 * Medium round 10 (IDN-B04): the list behind the Followers and Following
 * counts, on your own Identity and on other people's profiles. Loads 50 at
 * a time with a "Show more" button; a failure says so and offers a retry.
 */
export function FollowListSheet({
  userId,
  kind,
  onClose,
}: {
  userId: string;
  kind: 'followers' | 'following';
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [people, setPeople] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const PAGE = 50;

  const load = async (offset: number) => {
    setLoading(true);
    setFailed(false);
    try {
      const page = await (kind === 'followers' ? getFollowers : getFollowing)(userId, { limit: PAGE, offset });
      setPeople((prev) => (offset === 0 ? page : [...prev, ...page]));
      setHasMore(page.length === PAGE);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPeople([]);
    void load(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, kind]);

  const title = kind === 'followers' ? 'Followers' : 'Following';

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-md max-h-[75vh] rounded-t-2xl bg-skrim-bg border-t border-white/10 flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <h2 className="text-white font-semibold">{title}</h2>
          <button onClick={onClose} className="p-2 -mr-2 text-gray-400 hover:text-white" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-2 py-2">
          {people.map((p) => (
            <button
              key={p.userId}
              className="w-full flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5 text-left min-h-[44px]"
              onClick={() => {
                if (!p.username) return;
                onClose();
                navigate(`/profile/${p.username}`);
              }}
              disabled={!p.username}
            >
              <img src={p.avatarUrl || DEFAULT_AVATAR} alt="" className="w-10 h-10 rounded-full object-cover" />
              <span className="flex flex-col min-w-0">
                <span className="text-white text-sm font-medium truncate">{p.displayName || p.username || 'Member'}</span>
                {p.username && <span className="text-gray-400 text-xs truncate">@{p.username}</span>}
              </span>
            </button>
          ))}
          {loading && <p className="text-center text-gray-400 text-sm py-4">Loading…</p>}
          {!loading && failed && (
            <div className="text-center py-4">
              <p className="text-gray-300 text-sm mb-2">Couldn't load this list.</p>
              <button className="text-sm text-cyan-400 font-semibold min-h-[44px] px-4" onClick={() => void load(people.length)}>Try again</button>
            </div>
          )}
          {!loading && !failed && people.length === 0 && (
            <p className="text-center text-gray-400 text-sm py-6">{kind === 'followers' ? 'No followers yet.' : 'Not following anyone yet.'}</p>
          )}
          {!loading && !failed && hasMore && (
            <button className="w-full text-sm text-cyan-400 font-semibold py-3 min-h-[44px]" onClick={() => void load(people.length)}>Show more</button>
          )}
        </div>
      </div>
    </div>
  );
}
