import { useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

/**
 * /post/:postId — the address shared links use. A post opens in the Pulse
 * feed, pinned on top (PulseScreen's ?id= handling), with every normal
 * action available: react, comment, repost, vote, share.
 * (Fix Nov 2026: this page used to only understand old sample-data ids, so
 * every real post link showed "not found".)
 */
export default function PostDetailScreen() {
  const { postId } = useParams<{ postId: string }>();
  const navigate = useNavigate();
  const [qs] = useSearchParams();
  const comment = qs.get('comment');
  useEffect(() => {
    // Low round 8 (SIG-B13): keep ?comment= so the comments open.
    navigate(postId ? `/?id=${encodeURIComponent(postId)}${comment ? `&comment=${encodeURIComponent(comment)}` : ''}` : '/', { replace: true });
  }, [postId, comment, navigate]);
  return (
    <div className="w-full h-full flex items-center justify-center bg-black">
      <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-neon-purple animate-spin" aria-label="Opening post" />
    </div>
  );
}
