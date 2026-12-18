/**
 * Orbit → Love mode. Compatibility (values, goals, lifestyle — from private
 * answers) vs Vibe Check (chemistry from picks, likes and chatting).
 * 18+ only and opt-in; every safety rule is enforced by the server.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { friendlyError } from '../lib/friendlyError';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Heart, Loader2, MessageCircle, FlaskConical, ShieldCheck, Sparkles, ChevronLeft } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import {
  getLoveCatalog, getLoveMe, enableLove, discoverLove, likeLove, passLove, listLoveLikes, listLoveMatches,
  unmatchLove, reportLove, blockLove, revealLoveMatch,
  type LoveCatalog, type MyLoveProfile, type Eligibility, type LoveCard, type LikeView, type MatchView, type DiscoveryMode,
} from '../lib/loveApi';
import { LoveCardView, ScorePill, type LikeTarget } from '../components/love/LoveCardView';
import { LoveProfileEditor, missingLabel } from '../components/love/LoveProfileEditor';
import { ExperimentSheet } from '../components/love/ExperimentSheet';

type Tab = 'discover' | 'likes' | 'matches' | 'profile';
const TABS: { id: Tab; label: string }[] = [
  { id: 'discover', label: 'Discover' },
  { id: 'likes', label: 'Likes' },
  { id: 'matches', label: 'Matches' },
  { id: 'profile', label: 'My profile' },
];

const REPORT_REASONS = [
  { id: 'fake_profile', label: 'Fake profile' },
  { id: 'inappropriate_photos', label: 'Inappropriate photos' },
  { id: 'harassment', label: 'Harassment or rude' },
  { id: 'underage', label: 'Looks under 18' },
  { id: 'scam', label: 'Scam or asking for money' },
  { id: 'other', label: 'Something else' },
];

// Improvement round 5 (VIS-I03): Love's empty areas use the shared glass card.
function Empty({ emoji, title, text, action }: { emoji: string; title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="tap-targets-44 py-10 px-4">
      <EmptyState emoji={emoji} title={title} line={text} action={action} />
    </div>
  );
}

function ReportSheet({ card, onClose, onDone }: { card: LoveCard; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('fake_profile');
  const [details, setDetails] = useState('');
  const [block, setBlock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async () => {
    setBusy(true);
    try {
      await reportLove(card.publicId, reason, details, block);
      onDone();
    } catch (e: any) {
      setError(friendlyError(e, "Couldn't send the report. Try again."));
      setBusy(false);
    }
  };
  return (
    <div role="dialog" aria-modal="true" className="tap-targets-44 fixed inset-0 z-[80] bg-black/70 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#0f0f12] border border-white/10 p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-black">Report {card.firstName}</h2>
        <p className="text-xs text-white/50">Our team reviews every report. They won't know you reported them.</p>
        <div className="space-y-1.5">
          {REPORT_REASONS.map((r) => (
            <label key={r.id} className="flex items-center gap-2 text-sm">
              <input type="radio" checked={reason === r.id} onChange={() => setReason(r.id)} className="accent-neon-purple" /> {r.label}
            </label>
          ))}
        </div>
        <textarea value={details} onChange={(e) => setDetails(e.target.value.slice(0, 1000))} rows={2} placeholder="Anything else? (optional)" className="w-full bg-black/40 rounded-xl px-3 py-2 text-sm border border-white/10 outline-none resize-none" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={block} onChange={(e) => setBlock(e.target.checked)} className="accent-neon-purple" /> Also block them everywhere</label>
        {error && <p className="text-xs text-red-400">{error}</p>}
        <div className="flex gap-2">
          <button onClick={onClose} className="min-h-11 flex-1 py-2.5 rounded-xl bg-white/10 font-bold text-sm">Cancel</button>
          <button onClick={send} disabled={busy} className="min-h-11 flex-1 py-2.5 rounded-xl bg-orange-500 font-black text-sm">{busy ? 'Sending…' : 'Report'}</button>
        </div>
      </div>
    </div>
  );
}


/**
 * Round 9 (ORB-I10): show what they liked — your photo, or your prompt
 * and answer — instead of just "Liked your photo".
 */
function LikedWhat({ like, profile, catalog }: { like: LikeView; profile: MyLoveProfile | null; catalog: LoveCatalog }) {
  if (like.comment) {
    return <p className="text-xs bg-pink-500/15 border border-pink-400/30 rounded-xl px-3 py-2">💬 “{like.comment}”</p>;
  }
  if (like.kind === 'photo') {
    const photo = profile?.photos.find((p) => p.id === like.targetRef);
    return (
      <div className="flex items-center gap-2 text-[11px] text-white/55">
        {photo && <img src={photo.url} alt="" className="w-8 h-8 rounded-lg object-cover" />}
        Liked your photo
      </div>
    );
  }
  if (like.kind === 'prompt') {
    const mine = profile?.prompts.find((p) => p.promptId === like.targetRef);
    const question = catalog.prompts.find((p) => p.id === like.targetRef)?.text;
    return (
      <div className="text-[11px] text-white/55 rounded-xl bg-white/5 px-3 py-2">
        <p>Liked your answer{question ? ` to “${question}”` : ''}</p>
        {mine?.answer && <p className="text-white/80 mt-0.5">“{mine.answer}”</p>}
      </div>
    );
  }
  if (like.kind === 'video') return <p className="text-[11px] text-white/50">Liked your video</p>;
  return null;
}

const LOVE_MODE_KEY = 'orbit_love_discovery_mode';
export default function LoveScreen() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'discover') as Tab;
  const setTab = (t: Tab) => setParams({ tab: t }, { replace: true });

  const [catalog, setCatalog] = useState<LoveCatalog | null>(null);
  const [eligibility, setEligibility] = useState<Eligibility | null>(null);
  const [profile, setProfile] = useState<MyLoveProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [enableError, setEnableError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [agree, setAgree] = useState(false);
  const [enabling, setEnabling] = useState(false);

  // ORB-B29: remember the discovery mode the person picked on this device.
  const [mode, setModeState] = useState<DiscoveryMode | null>(() => {
    try {
      const saved = localStorage.getItem(LOVE_MODE_KEY);
      return saved === 'compatibility' || saved === 'vibe' || saved === 'both' ? saved : null;
    } catch {
      return null;
    }
  });
  const setMode = (m: DiscoveryMode) => {
    setModeState(m);
    try { localStorage.setItem(LOVE_MODE_KEY, m); } catch { /* storage full or blocked */ }
  };
  const [discoverError, setDiscoverError] = useState<string | null>(null);
  const [cards, setCards] = useState<LoveCard[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [likes, setLikes] = useState<{ incoming: LikeView[]; outgoing: LikeView[] }>({ incoming: [], outgoing: [] });
  const [matches, setMatches] = useState<MatchView[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [reporting, setReporting] = useState<LoveCard | null>(null);
  const [experimentFor, setExperimentFor] = useState<MatchView | null>(null);
  const [confirmUnmatch, setConfirmUnmatch] = useState<string | null>(null);

  const loadMe = useCallback(async () => {
    setError(null);
    try {
      const [c, me] = await Promise.all([getLoveCatalog(), getLoveMe()]);
      setCatalog(c);
      setEligibility(me.eligibility);
      setProfile(me.profile);
    } catch (e: any) {
      setError(friendlyError(e, "Couldn't load Love mode."));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void loadMe(); }, [loadMe]);

  const ready = !!profile?.enabled && !!profile?.consentedAt;

  // Low round 12 (ORB-S02): when the first Discover load tells us the saved
  // mode, setting it must not load Discover a second time.
  const modeFromServerRef = useRef(false);
  const loadTab = useCallback(async () => {
    if (!ready) return;
    if (tab === 'discover' && modeFromServerRef.current) { modeFromServerRef.current = false; return; }
    setListLoading(true);
    setNotice(null);
    setDiscoverError(null);
    try {
      if (tab === 'discover') {
        const r = await discoverLove(mode ?? undefined);
        setCards(r.cards);
        setMissing(r.missing);
        if (!mode && r.mode) { modeFromServerRef.current = true; setModeState(r.mode); }
      } else if (tab === 'likes') {
        setLikes(await listLoveLikes());
      } else if (tab === 'matches') {
        setMatches(await listLoveMatches());
      }
    } catch (e: any) {
      const msg = friendlyError(e, 'Something went wrong. Try again.');
      if (tab === 'discover') setDiscoverError(msg);
      else setNotice(msg);
    } finally {
      setListLoading(false);
    }
  }, [ready, tab, mode]);
  useEffect(() => { void loadTab(); }, [loadTab]);

  const doLike = async (card: LoveCard, t: LikeTarget) => {
    try {
      const r = await likeLove(card.publicId, t);
      setCards((cs) => cs.filter((c) => c.publicId !== card.publicId));
      setLikes((l) => ({ ...l, incoming: l.incoming.filter((x) => x.card.publicId !== card.publicId) }));
      setNotice(r.matched ? `💜 It's a match with ${card.firstName}! Find them in Matches.` : `Like sent to ${card.firstName}.`);
    } catch (e: any) {
      setNotice(friendlyError(e, "Couldn't send the like."));
    }
  };
  const doPass = async (card: LoveCard) => {
    // ORB-B09: hide the card straight away, but put it back if the pass didn't save.
    const prevCards = cards;
    const prevLikes = likes;
    setCards((cs) => cs.filter((c) => c.publicId !== card.publicId));
    setLikes((l) => ({ ...l, incoming: l.incoming.filter((x) => x.card.publicId !== card.publicId) }));
    try {
      await passLove(card.publicId);
    } catch (e: any) {
      setCards(prevCards);
      setLikes(prevLikes);
      setNotice(friendlyError(e, `Couldn't pass on ${card.firstName}. Please try again.`));
    }
  };
  const [revealBusy, setRevealBusy] = useState<string | null>(null);
  const doReveal = async (m: MatchView) => {
    setRevealBusy(m.matchId);
    try {
      const updated = await revealLoveMatch(m.matchId);
      if (updated) setMatches((ms) => ms.map((x) => (x.matchId === m.matchId ? updated : x)));
    } catch (e: any) {
      setNotice(friendlyError(e, "Couldn't show your account right now. Please try again."));
    } finally {
      setRevealBusy(null);
    }
  };
  // Round 9 (ORB-I11): Answer now opens My profile at the questions.
  const answerNow = () => {
    setTab('profile');
    setTimeout(() => document.getElementById('love-answers')?.scrollIntoView({ behavior: 'smooth' }), 300);
  };
  const doUnmatch = async (m: MatchView) => {
    try {
      await unmatchLove(m.matchId);
      setConfirmUnmatch(null);
      setMatches((ms) => ms.filter((x) => x.matchId !== m.matchId));
    } catch (e: any) {
      setNotice(friendlyError(e, `Couldn't unmatch ${m.card.firstName}. Please try again.`));
    }
  };
  const doBlock = async (card: LoveCard) => {
    try {
      await blockLove(card.publicId);
      setCards((cs) => cs.filter((c) => c.publicId !== card.publicId));
      setLikes((l) => ({ incoming: l.incoming.filter((x) => x.card.publicId !== card.publicId), outgoing: l.outgoing.filter((x) => x.card.publicId !== card.publicId) }));
      setMatches((ms) => ms.filter((m) => m.card.publicId !== card.publicId));
      setNotice(`${card.firstName} is blocked. They can't see you anywhere on SkrimChat.`);
    } catch (e: any) {
      setNotice(friendlyError(e, `Couldn't block ${card.firstName}. Try again.`));
    }
  };

  const header = (
    <div className="px-4 pt-4 pb-3 border-b border-white/5 shrink-0 space-y-3">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/orbit')} className="min-h-11 p-2 rounded-full glass-panel min-w-11 inline-flex items-center justify-center" aria-label="Back to Orbit"><ChevronLeft className="w-4 h-4" /></button>
        <div>
          <h1 className="text-xl font-black">💜 Love</h1>
          <p className="text-[11px] text-white/40">Compatibility meets Vibe Check — inside Orbit</p>
        </div>
      </div>
      {ready && (
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${tab === t.id ? 'bg-neon-purple text-black' : 'bg-white/5 text-white/70'}`}
            >
              {t.label}
              {t.id === 'likes' && likes.incoming.length > 0 && tab !== 'likes' ? ` (${likes.incoming.length})` : ''}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const content = () => {
    if (loading) return <Loader2 className="w-6 h-6 animate-spin mx-auto my-20 text-neon-purple" />;
    if (error) {
      return <Empty emoji="⚠️" title="Couldn't load Love mode" text={error} action={<button onClick={() => { setLoading(true); void loadMe(); }} className="min-h-11 px-4 py-2 rounded-full bg-white/10 text-sm font-bold">Try again</button>} />;
    }
    if (eligibility && !eligibility.eligible) {
      return eligibility.hasDateOfBirth ? (
        <Empty emoji="🔞" title="Love mode is for 18+" text="You can still use the rest of Orbit and SkrimChat." />
      ) : (
        <Empty
          emoji="🎂"
          title="Add your date of birth"
          text="Love mode is only for people 18 and older. Add your date of birth in Identity → Settings → Personal details. It's never shown to anyone — only your age."
          action={<button onClick={() => navigate('/identity?openSettings=personal')} className="min-h-11 px-4 py-2 rounded-full bg-neon-purple text-black text-sm font-black">Add date of birth</button>}
        />
      );
    }
    if (!catalog) return null;
    if (!ready) {
      return (
        <div className="p-4 max-w-md mx-auto space-y-4">
          <div className="rounded-3xl glass-panel border border-white/10 p-5 space-y-3">
            <p className="text-3xl">💜</p>
            <h2 className="text-lg font-black">Turn on Love mode</h2>
            <p className="text-sm text-white/70">Meet people by how well you fit (Compatibility) and how you click (Vibe Check). It's separate from your main profile.</p>
            <ul className="text-xs text-white/70 space-y-2">
              <li>🔒 Only people who also turned on Love mode can see your dating profile.</li>
              <li>🙈 Others see your first name, age, photos and prompts — never your username — until you both like each other.</li>
              <li>🤫 Your answers stay private. Others see only a score and plain reasons.</li>
              <li>🛡️ Every photo is checked first. You can block, report, pause or delete your dating data any time.</li>
              <li>📊 Scores are a guide, not a promise. Real connection is for you two to find out.</li>
            </ul>
            <label className="flex items-start gap-2 text-xs text-white/80">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 accent-neon-purple" />
              I'm 18 or older, I'll be respectful, and I agree to share my dating profile with other Love mode users.
            </label>
            <button
              disabled={!agree || enabling}
              onClick={async () => {
                setEnabling(true);
                setEnableError(null);
                try { setProfile(await enableLove()); setTab('profile'); } catch (e: any) { setEnableError(friendlyError(e, "Couldn't turn on Love mode. Try again.")); } finally { setEnabling(false); }
              }}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-pink-500 to-neon-purple font-black text-sm disabled:opacity-40"
            >
              {enabling ? 'Turning on…' : 'Turn on Love mode'}
            </button>
            {/* Low round 7 (ORB-B28): a failed turn-on stays on this screen, in plain words. */}
            {enableError && <p role="alert" className="text-xs text-red-400">{enableError}</p>}
          </div>
        </div>
      );
    }

    if (tab === 'profile') {
      return (
        <div className="p-4 max-w-md mx-auto">
          <LoveProfileEditor catalog={catalog} profile={profile!} onChange={setProfile} onDeleted={() => { setProfile(null); setAgree(false); setTab('discover'); }} />
        </div>
      );
    }

    const body = () => {
      if (listLoading) return <Loader2 className="w-6 h-6 animate-spin mx-auto my-16 text-neon-purple" />;
      if (tab === 'discover') {
        if (missing.length) {
          return (
            <Empty
              emoji="📝"
              title="Finish your dating profile"
              text={`Still needed: ${missing.map(missingLabel).join(' · ')}`}
              action={<button onClick={() => setTab('profile')} className="min-h-11 px-4 py-2 rounded-full bg-neon-purple text-black text-sm font-black">Finish profile</button>}
            />
          );
        }
        if (profile?.paused) {
          return <Empty emoji="⏸️" title="Love mode is paused" text="Others can't see you right now. Unpause in My profile to start discovering again." />;
        }
        if (discoverError) {
          return <Empty emoji="⚠️" title="Couldn't load people" text={discoverError} action={<button onClick={() => { void loadTab(); }} className="min-h-11 px-4 py-2 rounded-full bg-white/10 text-sm font-bold">Try again</button>} />;
        }
        if (!cards.length) {
          return (
            <Empty
              emoji="🌙"
              title="No one new right now"
              text={profile?.distance === 'india' ? 'Check back later — new people join every day.' : 'Try "All India" or a wider age range in My profile, or check back later.'}
            />
          );
        }
        return (
          <div className="space-y-4">
            {(profile?.answers.length ?? 0) < (catalog.limits.minSharedAnswers) && (
              <p className="text-[11px] text-white/50 rounded-xl bg-white/5 p-2 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-neon-purple shrink-0" /> Answer a few Compatibility questions in My profile to see real scores.
              </p>
            )}
            {cards.slice(0, 5).map((c) => (
              <LoveCardView key={c.publicId} card={c} minSharedAnswers={catalog.limits.minSharedAnswers} onAnswerNow={answerNow} onLike={(t) => doLike(c, t)} onPass={() => doPass(c)} onReport={() => setReporting(c)} onBlock={() => doBlock(c)} />
            ))}
          </div>
        );
      }
      if (tab === 'likes') {
        if (!likes.incoming.length && !likes.outgoing.length) {
          return <Empty emoji="💌" title="No likes yet" text="When someone likes you, they'll show up here. Like them back to match." />;
        }
        return (
          <div className="space-y-5">
            {likes.incoming.length > 0 && (
              <div className="space-y-3">
                <p className="text-xs font-bold text-white/60">Liked you ({likes.incoming.length})</p>
                {likes.incoming.map((l) => (
                  <div key={l.card.publicId} className="space-y-1.5">
                    {l.comment && <p className="text-xs bg-pink-500/15 border border-pink-400/30 rounded-xl px-3 py-2">💬 “{l.comment}”</p>}
                    <LikedWhat like={l} profile={profile} catalog={catalog} />
                    <LoveCardView card={l.card} likeLabel="Like back" minSharedAnswers={catalog.limits.minSharedAnswers} onAnswerNow={answerNow} onLike={(t) => doLike(l.card, t)} onPass={() => doPass(l.card)} onReport={() => setReporting(l.card)} onBlock={() => doBlock(l.card)} />
                  </div>
                ))}
              </div>
            )}
            {likes.outgoing.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-white/60">You liked ({likes.outgoing.length}) — waiting for them</p>
                <div className="grid grid-cols-3 gap-2">
                  {likes.outgoing.map((l) => (
                    <div key={l.card.publicId} className="rounded-xl overflow-hidden bg-white/5">
                      {l.card.photos[0] && <img src={l.card.photos[0].url} alt="" className="w-full aspect-[3/4] object-cover" />}
                      <p className="text-[11px] font-bold px-1.5 py-1 truncate">{l.card.firstName}{l.card.age ? `, ${l.card.age}` : ''}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      }
      // matches
      if (!matches.length) {
        return <Empty emoji="💞" title="No matches yet" text="When you and someone both like each other, you'll match and can chat here." />;
      }
      return (
        <div className="space-y-3">
          {matches.map((m) => (
            <div key={m.matchId} className="rounded-3xl glass-panel border border-white/10 p-3 space-y-3">
              <div className="flex items-center gap-3">
                <img src={m.person.avatarUrl || m.card.photos[0]?.url || ''} alt="" className="w-14 h-14 rounded-full object-cover bg-white/10" />
                <div className="flex-1 min-w-0">
                  {/* Round 9 (ORB-I10): first name only until you both choose to show your accounts. */}
                  <p className="font-black truncate">{m.person.displayName || m.card.firstName}{m.card.age ? `, ${m.card.age}` : ''}</p>
                  {m.person.username && <p className="text-[11px] text-white/50 truncate">@{m.person.username}</p>}
                  <p className="text-[11px] text-neon-purple font-bold">{m.card.matrix.label}</p>
                </div>
              </div>
              {m.reveal && !(m.reveal.me && m.reveal.them) && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2">
                  <p className="text-[11px] text-white/55">
                    {m.reveal.me ? `Waiting for ${m.card.firstName} to show their account too.` : m.reveal.them ? `${m.card.firstName} is ready to show their account.` : 'Your SkrimChat accounts stay hidden until you both choose to show them.'}
                  </p>
                  {!m.reveal.me && (
                    <button onClick={() => { void doReveal(m); }} disabled={revealBusy === m.matchId} className="min-h-11 px-3 rounded-full bg-white/10 text-[11px] font-bold shrink-0 disabled:opacity-50">
                      {revealBusy === m.matchId ? '…' : 'Show my account'}
                    </button>
                  )}
                </div>
              )}
              <div className="flex gap-2 text-[11px]">
                <ScorePill label="Compatibility" score={m.card.compatibility.score} help="Your score, from your answers." progress={{ have: m.card.compatibility.sharedCount, need: catalog.limits.minSharedAnswers, noun: 'answers' }} onAnswerNow={answerNow} />
                <ScorePill label="Vibe Check" score={m.card.vibe.score} help="Your score, from your picks and chats." onAnswerNow={answerNow} />
              </div>
              <p className="text-xs text-white/60">{m.card.soulSync.summary}</p>
              <div className="flex gap-2">
                <button onClick={() => navigate(`/chat/${m.conversationId}`)} className="min-h-11 flex-1 py-2 rounded-xl bg-neon-purple text-black font-black text-sm flex items-center justify-center gap-1.5">
                  <MessageCircle className="w-4 h-4" /> Chat
                </button>
                <button onClick={() => setExperimentFor(m)} className="min-h-11 flex-1 py-2 rounded-xl bg-white/10 font-bold text-sm flex items-center justify-center gap-1.5">
                  <FlaskConical className="w-4 h-4" />
                  {m.experiment && ['invited', 'active', 'revealed'].includes(m.experiment.status) ? (m.experiment.status === 'invited' && !m.experiment.invitedByMe ? 'Invite waiting!' : 'Experiment') : 'The Experiment'}
                </button>
              </div>
              {confirmUnmatch === m.matchId ? (
                <div className="flex gap-2 text-xs">
                  <button onClick={() => setConfirmUnmatch(null)} className="min-h-11 flex-1 py-1.5 rounded-lg bg-white/10">Keep</button>
                  <button onClick={() => { void doUnmatch(m); }} className="min-h-11 flex-1 py-1.5 rounded-lg bg-red-500/80 font-bold">Unmatch</button>
                </div>
              ) : (
                <div className="flex justify-between text-[11px] text-white/40">
                  <button onClick={() => setConfirmUnmatch(m.matchId)}>Unmatch</button>
                  <button onClick={() => setReporting(m.card)}>Report</button>
                  <button onClick={() => doBlock(m.card)} className="min-h-11 text-red-400/70">Block</button>
                </div>
              )}
            </div>
          ))}
        </div>
      );
    };

    return (
      <div className="p-4 max-w-md mx-auto space-y-4">
        {tab === 'discover' && !missing.length && (
          <div className="flex gap-1.5">
            {(['compatibility', 'vibe', 'both'] as DiscoveryMode[]).map((m) => (
              <button key={m} onClick={() => setMode(m)} className={`flex-1 py-2 rounded-xl text-[11px] font-bold border ${mode === m ? 'bg-white/15 border-white/30' : 'bg-white/5 border-white/10 text-white/60'}`}>
                {m === 'compatibility' ? 'Compatibility first' : m === 'vibe' ? 'Vibe Check first' : 'Both'}
              </button>
            ))}
          </div>
        )}
        {notice && <p className="text-xs rounded-xl bg-white/5 border border-white/10 px-3 py-2">{notice}</p>}
        {body()}
        <p className="text-[10px] text-white/55 text-center flex items-center justify-center gap-1 pt-2">
          <ShieldCheck className="w-3 h-3" /> Scores are a guide from what you both shared — not a promise. <Heart className="w-3 h-3" />
        </p>
      </div>
    );
  };

  return (
    <div className="tap-targets-44 w-full h-full flex flex-col bg-skrim-bg text-white overflow-hidden">
      {header}
      <div className="flex-1 overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h)+3rem)]">{content()}</div>
      {reporting && (
        <ReportSheet
          card={reporting}
          onClose={() => setReporting(null)}
          onDone={() => {
            const c = reporting;
            setReporting(null);
            setCards((cs) => cs.filter((x) => x.publicId !== c.publicId));
            setMatches((ms) => ms.filter((x) => x.card.publicId !== c.publicId));
            setNotice('Thanks — our team will review this report.');
          }}
        />
      )}
      {experimentFor && catalog && (
        <ExperimentSheet match={experimentFor} catalog={catalog} onClose={() => { setExperimentFor(null); void loadTab(); }} onChanged={() => {}} />
      )}
    </div>
  );
}
