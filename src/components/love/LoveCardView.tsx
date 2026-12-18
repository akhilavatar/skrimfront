import { useState } from 'react';
import { Heart, X, MoreVertical, ShieldCheck, MapPin, Flag, Ban, Send } from 'lucide-react';
import type { LoveCard } from '../../lib/loveApi';

const MATRIX_STYLE: Record<string, string> = {
  perfect_balance: 'from-pink-500/30 to-neon-purple/30 border-pink-400/40',
  deep_connection: 'from-neon-blue/20 to-neon-purple/20 border-neon-blue/40',
  unexpected_spark: 'from-orange-500/20 to-pink-500/20 border-orange-400/40',
  discovery_zone: 'from-white/5 to-white/5 border-white/15',
};

const INTENT_LABEL: Record<string, string> = { marriage: 'Marriage', long_term: 'Long-term', see: 'Seeing where it goes', friends: 'Friends first' };

/**
 * Round 9 (ORB-I11): "Not enough info" says why — how many answers you
 * share so far out of how many are needed — and offers Answer now.
 * Scores are worked out for the person looking, from their own answers.
 */
export function ScorePill({ label, score, help, progress, onAnswerNow }: {
  label: string;
  score: number | null;
  help: string;
  progress?: { have: number; need: number; noun: string };
  onAnswerNow?: () => void;
}) {
  return (
    <div className="tap-targets-44 flex-1 rounded-2xl bg-white/5 border border-white/10 px-3 py-2" title={help}>
      <p className="text-[10px] uppercase tracking-wide text-white/40 font-bold">{label}</p>
      {score === null ? (
        <>
          <p className="text-sm font-bold text-white/50">Not enough info</p>
          {progress && (
            <>
              <p className="text-[10px] text-white/45">{Math.min(progress.have, progress.need)} of {progress.need} {progress.noun} shared</p>
              <div className="h-1 rounded-full bg-white/10 mt-1 overflow-hidden">
                <div className="h-full bg-neon-purple" style={{ width: `${Math.min(100, Math.round((progress.have / Math.max(1, progress.need)) * 100))}%` }} />
              </div>
            </>
          )}
          {onAnswerNow && (
            <button onClick={onAnswerNow} className="text-[11px] font-bold text-neon-purple mt-1">Answer now</button>
          )}
        </>
      ) : (
        <p className="text-lg font-black text-white">{score}%</p>
      )}
    </div>
  );
}

export interface LikeTarget { targetKind: 'profile' | 'photo' | 'prompt' | 'video'; targetRef?: string | null; comment?: string | null }

export function LoveCardView({
  card,
  onLike,
  onPass,
  onReport,
  onBlock,
  likeLabel = 'Like',
  showActions = true,
  minSharedAnswers,
  onAnswerNow,
}: {
  card: LoveCard;
  onLike?: (t: LikeTarget) => void;
  onPass?: () => void;
  onReport?: () => void;
  onBlock?: () => void;
  likeLabel?: string;
  showActions?: boolean;
  /** Round 9 (ORB-I11): how many shared answers a Compatibility score needs. */
  minSharedAnswers?: number;
  onAnswerNow?: () => void;
}) {
  const [photoIdx, setPhotoIdx] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [commentFor, setCommentFor] = useState<LikeTarget | null>(null);
  const [comment, setComment] = useState('');
  const photo = card.photos[photoIdx];

  const startLike = (t: LikeTarget) => {
    if (!onLike) return;
    setComment('');
    setCommentFor(t);
  };
  const sendLike = () => {
    if (!onLike || !commentFor) return;
    onLike({ ...commentFor, comment: comment.trim() || null });
    setCommentFor(null);
  };

  return (
    <div className="tap-targets-44 rounded-3xl glass-panel border border-white/10 overflow-hidden">
      {/* Photo */}
      <div className="relative aspect-[4/5] bg-white/5">
        {photo ? (
          <img src={photo.url} alt={`${card.firstName}'s photo`} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-white/30 text-sm">No photo</div>
        )}
        {card.photos.length > 1 && (
          <>
            <div className="absolute top-2 inset-x-2 flex gap-1">
              {card.photos.map((p, i) => (
                <span key={p.id} className={`h-1 flex-1 rounded-full ${i === photoIdx ? 'bg-white' : 'bg-white/30'}`} />
              ))}
            </div>
            <button aria-label="Previous photo" className="absolute inset-y-0 left-0 w-1/3" onClick={() => setPhotoIdx((i) => Math.max(0, i - 1))} />
            <button aria-label="Next photo" className="absolute inset-y-0 right-0 w-1/3" onClick={() => setPhotoIdx((i) => Math.min(card.photos.length - 1, i + 1))} />
          </>
        )}
        <div className="absolute bottom-0 inset-x-0 p-4 bg-gradient-to-t from-black/90 to-transparent">
          <div className="flex items-end justify-between gap-2">
            <div>
              <h3 className="text-2xl font-black">
                {card.firstName}
                {card.age !== null && <span className="font-medium text-white/80">, {card.age}</span>}
              </h3>
              <p className="text-xs text-white/70 flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                {card.closeness === 'nearby' ? 'Nearby' : card.city || 'India'}
                {card.intent && <span className="ml-2">· {INTENT_LABEL[card.intent] || card.intent}</span>}
              </p>
            </div>
            {photo && onLike && (
              <button onClick={() => startLike({ targetKind: 'photo', targetRef: photo.id })} className="p-2.5 rounded-full bg-white/15 backdrop-blur active:scale-95" aria-label="Like this photo">
                <Heart className="w-5 h-5 text-pink-400" />
              </button>
            )}
          </div>
          {card.verified && (
            <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-neon-blue">
              <ShieldCheck className="w-3 h-3" /> Email/phone verified
            </p>
          )}
        </div>
        {(onReport || onBlock) && (
          <div className="absolute top-4 right-3">
            <button onClick={() => setMenuOpen((v) => !v)} className="p-1.5 rounded-full bg-black/50" aria-label="More options">
              <MoreVertical className="w-4 h-4" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 mt-1 w-40 rounded-xl bg-[#151515] border border-white/10 overflow-hidden text-sm z-10">
                {onReport && (
                  <button className="w-full px-3 py-2 flex items-center gap-2 hover:bg-white/5" onClick={() => { setMenuOpen(false); onReport(); }}>
                    <Flag className="w-4 h-4 text-orange-400" /> Report
                  </button>
                )}
                {onBlock && (
                  <button className="w-full px-3 py-2 flex items-center gap-2 hover:bg-white/5 text-red-400" onClick={() => { setMenuOpen(false); onBlock(); }}>
                    <Ban className="w-4 h-4" /> Block
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="p-4 space-y-4">
        {/* Love Matrix + scores */}
        <div className={`rounded-2xl border bg-gradient-to-br p-3 ${MATRIX_STYLE[card.matrix.key] || MATRIX_STYLE.discovery_zone}`}>
          <p className="text-sm font-black">{card.matrix.label}</p>
          <p className="text-[11px] text-white/70">{card.matrix.description}</p>
          <div className="flex gap-2 mt-3">
            <ScorePill
              label="Compatibility"
              score={card.compatibility.score}
              help="Your score: how your values, goals and lifestyle line up, from your private answers."
              progress={minSharedAnswers ? { have: card.compatibility.sharedCount, need: minSharedAnswers, noun: 'answers' } : undefined}
              onAnswerNow={onAnswerNow}
            />
            <ScorePill
              label="Vibe Check"
              score={card.vibe.score}
              help="Your score: from your this-or-that picks, likes and reactions, and chatting after a match."
              onAnswerNow={onAnswerNow}
            />
          </div>
        </div>

        {/* SoulSync */}
        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-wide text-neon-purple font-bold">SoulSync</p>
          <p className="text-sm text-white/80">{card.soulSync.summary}</p>
          {card.soulSync.strengths.length > 0 && (
            <ul className="text-xs text-white/70 space-y-1">
              {card.soulSync.strengths.map((s) => <li key={s}>✅ {s}</li>)}
            </ul>
          )}
          {card.soulSync.differences.length > 0 && (
            <ul className="text-xs text-white/60 space-y-1">
              {card.soulSync.differences.map((s) => <li key={s}>🔸 {s}</li>)}
            </ul>
          )}
          {card.soulSync.unknowns.length > 0 && (
            <ul className="text-xs text-white/40 space-y-1">
              {card.soulSync.unknowns.map((s) => <li key={s}>❔ {s}</li>)}
            </ul>
          )}
        </div>

        {card.bio && <p className="text-sm text-white/80 whitespace-pre-wrap">{card.bio}</p>}

        {card.prompts.map((p) => (
          <div key={p.promptId} className="rounded-2xl bg-white/5 border border-white/10 p-3 flex gap-3">
            <div className="flex-1">
              <p className="text-[11px] text-white/50 font-bold">{p.question}</p>
              <p className="text-base font-bold mt-1">{p.answer}</p>
            </div>
            {onLike && (
              <button onClick={() => startLike({ targetKind: 'prompt', targetRef: p.promptId })} className="self-end p-2 rounded-full bg-white/10 active:scale-95" aria-label="Like this answer">
                <Heart className="w-4 h-4 text-pink-400" />
              </button>
            )}
          </div>
        ))}

        {card.video && (
          <div className="relative rounded-2xl overflow-hidden border border-white/10">
            <video src={card.video.url} controls playsInline className="w-full max-h-80 bg-black" />
            {onLike && (
              <button onClick={() => startLike({ targetKind: 'video' })} className="absolute top-2 right-2 p-2 rounded-full bg-black/60" aria-label="Like this video">
                <Heart className="w-4 h-4 text-pink-400" />
              </button>
            )}
          </div>
        )}

        {card.interests.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {card.interests.map((i) => <span key={i} className="text-[11px] px-2 py-1 rounded-full bg-white/10">{i}</span>)}
          </div>
        )}

        {commentFor && (
          <div className="rounded-2xl bg-white/5 border border-pink-400/30 p-3 space-y-2">
            <p className="text-xs text-white/60">Add a note (optional) — it shows with your like.</p>
            <div className="flex gap-2">
              <input
                value={comment}
                onChange={(e) => setComment(e.target.value.slice(0, 200))}
                placeholder="Say something nice…"
                className="flex-1 bg-black/40 rounded-xl px-3 py-2 text-sm outline-none border border-white/10"
              />
              <button onClick={sendLike} className="px-3 rounded-xl bg-pink-500 text-white font-bold flex items-center gap-1 text-sm">
                <Send className="w-4 h-4" /> Send
              </button>
            </div>
            <button onClick={() => setCommentFor(null)} className="text-[11px] text-white/40">Cancel</button>
          </div>
        )}

        {showActions && (onPass || onLike) && !commentFor && (
          <div className="flex gap-3 pt-1">
            {onPass && (
              <button onClick={onPass} className="flex-1 py-3 rounded-2xl bg-white/10 font-bold flex items-center justify-center gap-2 active:scale-95">
                <X className="w-5 h-5" /> Pass
              </button>
            )}
            {onLike && (
              <button onClick={() => startLike({ targetKind: 'profile' })} className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-pink-500 to-neon-purple font-black flex items-center justify-center gap-2 active:scale-95">
                <Heart className="w-5 h-5" /> {likeLabel}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
