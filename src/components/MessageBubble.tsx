import { COLORS } from '../constants/colors';
import React, { useState, useRef, useEffect } from 'react';
import { UserAvatar } from './ui/UserAvatar';
import { Check, CheckCheck, Clock, WifiOff, Play, Pause, File, Download, MapPin, Copy, Music, Crown, Loader2, Megaphone, BarChart3, Reply, SmilePlus, MoreHorizontal, Star, Trophy } from 'lucide-react';
import { isSwipeReply, swipeOffset, movedTooFar, isDoubleTap } from '../lib/chat/bubbleGestures';
import { winnerLine } from '../lib/chat/pollTemplates';
import { flashToast } from '../lib/flashToast';
import { motion, useAnimation, AnimatePresence } from 'motion/react';
import { Message, Mood, Theme } from '../types';
import { CHAT_MOODS } from '../constants/moods';
import { TranslatableText } from './TranslatableText';
import { vyaporaCardFromText } from '../lib/vyapora/round10';
import { AudioWaveformPlayer } from './AudioWaveformPlayer';
import { inviteStateLabel } from '../lib/games/round11';

interface Props {
  message: Message;
  isConsecutiveTop: boolean;
  isConsecutiveBottom: boolean;
  mood?: Mood;
  theme: Theme;
  isPinned?: boolean;
  onLongPress?: (message: Message) => void;
  onReactionClick?: (message: Message) => void;
  onAcceptChallenge?: () => void;
  onDeclineChallenge?: () => void;
  onRematchChallenge?: () => void;
  onVotePoll?: (messageId: string, optionId: string) => void;
  onEndPoll?: (messageId: string) => void;
  /** Round 4 (CON-I07): swipe right on a message to reply to it. */
  onSwipeReply?: () => void;
  /** Round 4 (CON-I07): double-tap a message to react with ❤️. */
  onDoubleTap?: () => void;
  /** Round 4 (CON-I21): running score with this friend, shown on game results. */
  tallyText?: string;
  /** Round 4 (CON-I23): this message is starred. */
  isStarred?: boolean;
}

const VoiceContent = ({ message, isMe }: { message: any, isMe: boolean }) => {
  const { duration, uri, cdnUrl } = message;

  // Phase 5: a real encrypted voice note has a cdnUrl but no local `uri`
  // yet until this device has fetched + decrypted it — show that state
  // honestly instead of silently playing the unrelated demo fallback mp3.
  if (!uri && cdnUrl) {
    return (
      <div className="flex items-center gap-2 px-4 py-3 text-white/50 text-sm">
        <Loader2 className="w-4 h-4 animate-spin" /> Decrypting voice note…
      </div>
    );
  }

  // Fallback to a public audio file if no uri is present (legacy/mock voice messages with no attachment data at all)
  const audioSrc = uri || "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3";

  return (
    <AudioWaveformPlayer
      src={audioSrc}
      duration={duration}
      isMe={isMe}
      barCount={40}
    />
  );
};
const defaultSentGradient = `linear-gradient(135deg, ${COLORS.primary.neonPurpleGradient}, ${COLORS.primary.neonPurple})`;

// Medium round 13 (CON-B112): group sender names use colours from the app's
// palette that read well on the dark chat (all 7:1 or better).
const SENDER_NAME_COLORS = ['#C77DFF', '#00F0FF', '#FF8AC4', '#FCD34D', '#93C5FD', '#D8B4FE', '#5EEAD4'];
function senderNameColor(key: string | undefined): string {
  const k = key || '';
  let h = 0;
  for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0;
  return SENDER_NAME_COLORS[h % SENDER_NAME_COLORS.length];
}

export function MessageBubble({ message, isConsecutiveTop, isConsecutiveBottom, mood, theme, isPinned, onLongPress, onReactionClick, onAcceptChallenge, onDeclineChallenge, onRematchChallenge, onVotePoll, onEndPoll, onSwipeReply, onDoubleTap, tallyText, isStarred }: Props) {
  const isMe = message.sender === 'me';
  
  const [isActive, setIsActive] = useState(false);
  const pressTimer = useRef<any>(null);

  const [songPlaying, setSongPlaying] = useState(false);
  const songAudioRef = useRef<HTMLAudioElement | null>(null);
  const [showEditHistory, setShowEditHistory] = useState(false);

  useEffect(() => {
    return () => {
      if (songAudioRef.current) {
        songAudioRef.current.pause();
      }
    };
  }, []);

  const handleTogglePlaySong = (uri?: string) => {
    if (!uri) return;
    if (!songAudioRef.current) {
      songAudioRef.current = new Audio(uri);
      songAudioRef.current.onended = () => setSongPlaying(false);
    }
    if (songPlaying) {
      songAudioRef.current.pause();
      setSongPlaying(false);
    } else {
      songAudioRef.current.play().catch(() => {});
      setSongPlaying(true);
    }
  };

  // Round 4 (CON-I07): hold for the menu, swipe right to reply, double-tap
  // to react. Moving the finger (scrolling) cancels the hold.
  const pressStart = useRef<{ x: number; y: number; id: number; touch: boolean; onControl: boolean } | null>(null);
  const longPressed = useRef(false);
  const lastTapAt = useRef(0);
  const [dragX, setDragX] = useState(0);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== undefined && e.button !== 0) return;
    const onControl = !!(e.target as HTMLElement | null)?.closest?.('button, a, input, audio, video, [role="radio"]');
    pressStart.current = { x: e.clientX, y: e.clientY, id: e.pointerId, touch: e.pointerType !== 'mouse', onControl };
    longPressed.current = false;
    pressTimer.current = setTimeout(() => {
      longPressed.current = true;
      setIsActive(true);
      if (navigator.vibrate) navigator.vibrate(50);
      onLongPress?.(message);
      setTimeout(() => setIsActive(false), 200);
    }, 350);
  };

  const clearTimer = () => {
    if (pressTimer.current) clearTimeout(pressTimer.current);
    setIsActive(false);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const s = pressStart.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (movedTooFar(dx, dy)) clearTimer();
    if (s.touch && onSwipeReply && !s.onControl) setDragX(swipeOffset(dx, dy));
  };

  const endPress = (e: React.PointerEvent, cancelled: boolean) => {
    clearTimer();
    const s = pressStart.current;
    pressStart.current = null;
    setDragX(0);
    if (!s || cancelled || longPressed.current) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (s.touch && onSwipeReply && !s.onControl && isSwipeReply(dx, dy)) {
      if (navigator.vibrate) navigator.vibrate(10);
      onSwipeReply();
      return;
    }
    if (movedTooFar(dx, dy) || s.onControl) return;
    const now = Date.now();
    if (onDoubleTap && isDoubleTap(lastTapAt.current, now)) {
      lastTapAt.current = 0;
      onDoubleTap();
      return;
    }
    lastTapAt.current = now;
  };

  // Border radius logic based on consecutive messages
  // Normally:
  // Me: top-right 18, bottom-right 4, top-left 18, bottom-left 18
  // Them: top-left 18, bottom-left 4, top-right 18, bottom-right 18
  
  let borderRadius = '';
  if (isMe) {
    const tr = isConsecutiveTop ? '4px' : '18px';
    const br = isConsecutiveBottom ? '4px' : '4px';
    borderRadius = `18px ${tr} ${br} 18px`;
  } else {
    const tl = isConsecutiveTop ? '4px' : '18px';
    const bl = isConsecutiveBottom ? '4px' : '4px';
    borderRadius = `${tl} 18px 18px ${bl}`;
  }

  const wrapperProps = {
    className: `flex w-full mb-${isConsecutiveBottom ? '1' : '3'} ${isMe ? 'justify-end' : 'justify-start'}`,
  };

  // No percentage max-width here: the bubble's parent (max-w-[82%] / 70%)
  // is sized to fit its content, so "75% of the parent" made every bubble
  // 75% as wide as its own text and short words split ("go / od"). The
  // parent already caps the width; long words and links still wrap there
  // (break-words on the text).
  const bubbleStyle: React.CSSProperties = {
    borderRadius,
    position: 'relative',
  };

  const isPulsed = message.type === 'text' && message.isPulsed;
  // Improvements round 10 (VYA-I01): a Vyapora listing link shows as a listing card on both sides.
  const vyaporaCard = message.type === 'text' ? vyaporaCardFromText(message.text) : null;
  const shownPreview = vyaporaCard || (message as any).linkPreview as import('../types').LinkPreview | undefined;

  if (message.type === 'gif' || message.type === 'sticker' || message.type === 'photo' || message.type === 'video' || message.type === 'file' || message.type === 'song' || message.type === 'location' || message.type === 'challenge' || message.type === 'challenge_result' || message.type === 'spark_share' || message.type === 'post_share' || message.type === 'contact_share' || message.type === 'poll') {
    bubbleStyle.background = 'transparent';
    bubbleStyle.border = 'none';
    bubbleStyle.boxShadow = 'none';
    bubbleStyle.backdropFilter = 'none';
  } else {
    if (isMe) {
      const currentMoodObj = CHAT_MOODS.find(m => m.id === message.mood);
      bubbleStyle.background = currentMoodObj ? `linear-gradient(135deg, ${currentMoodObj.bubbleGradient[0]}, ${currentMoodObj.bubbleGradient[1]})` : defaultSentGradient;
      bubbleStyle.boxShadow = `0 2px 12px ${currentMoodObj ? currentMoodObj.glow : 'rgba(176,38,255,0.3)'}`;
    } else {
      if (message.senderName === "📢 ANNOUNCEMENT" || (message as { announcement?: boolean }).announcement) {
        // Medium round 13 (CON-B113): an announcement looks like a notice,
        // not like an ordinary message.
        bubbleStyle.background = 'linear-gradient(135deg, rgba(0, 240, 255, 0.12), rgba(176, 38, 255, 0.18))';
        bubbleStyle.border = '1.5px solid rgba(0, 240, 255, 0.45)';
        bubbleStyle.boxShadow = '0 0 18px rgba(0, 240, 255, 0.18)';
        bubbleStyle.backdropFilter = 'blur(10px)';
      } else {
        bubbleStyle.background = 'rgba(255,255,255,0.08)';
        bubbleStyle.backdropFilter = 'blur(10px)';
        bubbleStyle.border = isPulsed ? `1px solid ${COLORS.gold}` : '1px solid rgba(255,255,255,0.06)';
        if (isPulsed) {
          bubbleStyle.boxShadow = '0 0 10px rgba(255,215,0,0.5)';
        }
      }
    }

    if (isMe && isPulsed) {
      bubbleStyle.border = `1px solid ${COLORS.gold}`;
      bubbleStyle.boxShadow = '0 0 10px rgba(255,215,0,0.5), 0 2px 12px rgba(176,38,255,0.3)';
    }
  }

  const renderStatus = () => {
    if (!isMe || !message.status) return null;
    
    switch (message.status) {
      case 'sending':
        return <Clock size={12} className="text-white/60 ml-1 inline" />;
      case 'queued':
        return <span className="text-white/50 ml-1 inline-flex items-center gap-1"><WifiOff size={12} className="inline" /> Waiting to send</span>;
      case 'sent':
        return <Check size={14} className="text-white/60 ml-1 inline" />;
      case 'delivered':
        return <CheckCheck size={14} className="text-white/60 ml-1 inline" />;
      case 'read':
        return <CheckCheck size={14} className="text-[#00B4FF] ml-1 inline drop-shadow-[0_0_2px_rgba(0,180,255,0.8)]" />;
      case 'failed':
        return (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); window.dispatchEvent(new CustomEvent('skrimchat:retry-message', { detail: { id: String(message.id) } })); }}
            className="text-red-400 ml-1.5 font-bold underline-offset-2 hover:underline"
            data-testid="message-failed-retry"
          >
            Not sent · Tap to retry
          </button>
        );
    }
  };

  const renderTimeAndStatus = () => (
    <div className={`text-[10px] text-white/50 flex items-center mt-1 select-none ${isMe ? 'justify-end' : 'justify-start'}`}>
      {message.time} {isMe && renderStatus()}
    </div>
  );

  const renderContent = () => {
    const msgType = (message as any).type;
    // CON-B56: an attachment that couldn't be downloaded or opened.
    if ((message as any).attachmentFailed && !(message as any).uri) return (
      <div className="px-4 py-2.5 text-[13px] text-white/50 flex items-center gap-1.5" data-testid="attachment-failed"><span>⚠️</span> Couldn't load this file</div>
    );
    if (message.recalled) return (
      <div className="px-4 py-2.5 text-[14px] text-white/30 italic flex items-center gap-1.5"><span>🚫</span> This message was recalled</div>
    );
    // Legacy local-only "unsent" messages created before Phase 4a's real
    // recall existed — kept renderable so old localStorage data doesn't
    // break, but nothing produces this type going forward.
    if (msgType === 'unsent') return (
      <div className="px-4 py-2.5 text-[14px] text-white/30 italic flex items-center gap-1.5"><span>↩</span> You unsent a message</div>
    );
    // Phase 4b: view-once text — same locked-card pattern as view-once
    // photo/video below, so a recipient must explicitly tap to reveal it
    // (and it's then purged — see ChatThreadScreen's handleOpenMediaViewer).
    if (message.type === 'text' && message.viewOnce) {
      if (message.sender !== 'me') {
        const isOpened = message.viewOnceOpened;
        return (
          <div
            onClick={!isOpened ? () => window.dispatchEvent(new CustomEvent('open-media-viewer', { detail: message })) : undefined}
            className={`flex items-center gap-3 px-4 py-3 rounded-2xl border w-[200px] ${isOpened ? 'bg-white/5 border-white/10 cursor-default' : 'bg-neon-purple/10 border-neon-purple/40 cursor-pointer hover:bg-neon-purple/20 transition-all active:scale-95'}`}
          >
            <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${isOpened ? 'bg-white/10' : 'bg-neon-purple/30'}`}>
              <span className="text-xl">{isOpened ? '✅' : '👁️'}</span>
            </div>
            <div>
              <p className={`text-sm font-bold ${isOpened ? 'text-white/40' : 'text-white'}`}>{isOpened ? 'Opened' : 'Message • Tap to view'}</p>
              <p className="text-[10px] text-white/40">{isOpened ? 'View once · expired' : 'View once · disappears after opening'}</p>
            </div>
          </div>
        );
      }
      return (
        <div className="flex items-center gap-3 px-4 py-3 rounded-2xl border w-[200px] bg-white/5 border-white/10">
          <div className="w-10 h-10 rounded-full bg-neon-purple/20 flex items-center justify-center shrink-0">
            <span className="text-xl">👁️</span>
          </div>
          <div>
            <p className="text-sm font-bold text-white">Message</p>
            <p className="text-[10px] text-neon-purple">{message.viewOnceOpened ? 'Opened · expired' : 'View once · not yet opened'}</p>
          </div>
        </div>
      );
    }
    switch (message.type) {
      case 'unsent' as any:
        return null; // handled above

      case 'text':
        if (message.announcement) {
          return (
            <div className="px-4 py-3 break-words max-w-[340px]" role="note" aria-label="Announcement">
              <div className="flex items-center gap-2 mb-2 pb-2 border-b border-white/10">
                <span className="w-7 h-7 rounded-full bg-neon-blue/15 border border-neon-blue/40 flex items-center justify-center shrink-0">
                  <Megaphone size={14} className="text-neon-blue" />
                </span>
                <span className="text-xs font-bold tracking-wide uppercase text-neon-blue">Announcement</span>
              </div>
              <div className="text-[15px] font-semibold leading-relaxed text-white whitespace-pre-wrap">
                <TranslatableText text={message.text || ''} allowTranslate={!isMe} mentionNames={(message as any).mentionNames} />
              </div>
            </div>
          );
        }
        return (
          <div className="px-4 py-2.5 text-[15px] leading-relaxed text-white break-words">
            {(message as any).mentionsMe && (
              <div className="text-[11px] font-bold text-amber-300 mb-0.5" data-testid="mentioned-you">@ Mentioned you</div>
            )}
            {isPulsed ? (
              <div className="text-gold text-sm font-bold flex items-center gap-1 mb-1">⚡ <TranslatableText text={message.text || ''} allowTranslate={!isMe} mentionNames={(message as any).mentionNames} /> ⚡</div>
            ) : (
              <TranslatableText text={message.text || ''} allowTranslate={!isMe} mentionNames={(message as any).mentionNames} />
            )}
            {isPulsed && <div className="text-gold/80 text-[10px] mt-1">[Pulsed with energy! 🔥]</div>}
            {shownPreview && (
              <a
                href={shownPreview.url}
                target={vyaporaCard ? undefined : "_blank"}
                rel="noopener noreferrer"
                className="block mt-2 rounded-xl overflow-hidden border border-white/10 bg-white/5 hover:bg-white/10 transition-colors no-underline"
                onClick={e => e.stopPropagation()}
              >
                {shownPreview.image && (
                  <div className="w-full h-32 overflow-hidden bg-white/5">
                    <img
                      src={shownPreview.image || null}
                      alt={shownPreview.title}
                      className="w-full h-full object-cover"
                      onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                  </div>
                )}
                <div className="px-3 py-2.5">
                  {shownPreview.siteName && (
                    <div className="flex items-center gap-1.5 mb-1">
                      {shownPreview.favicon && <span className="text-sm">{shownPreview.favicon}</span>}
                      <span className="text-[11px] text-white/50 uppercase tracking-wide font-medium">{shownPreview.siteName}</span>
                    </div>
                  )}
                  <div className="text-[13px] font-semibold text-white leading-snug line-clamp-2">{shownPreview.title}</div>
                  {shownPreview.description && (
                    <div className="text-[11px] text-white/50 mt-0.5 line-clamp-2">{shownPreview.description}</div>
                  )}
                </div>
              </a>
            )}
            {message.editHistory && message.editHistory.length > 0 && (
              <button
                onClick={(e) => { e.stopPropagation(); setShowEditHistory(v => !v); }}
                className="block mt-1 text-[11px] text-white/40 hover:text-white/60 italic"
              >
                edited {showEditHistory ? '▲' : '▼'}
              </button>
            )}
            {showEditHistory && message.editHistory && (
              <div className="mt-1.5 pt-1.5 border-t border-white/10 flex flex-col gap-1">
                {message.editHistory.map((version, i) => (
                  <div key={i} className="text-[12px] text-white/40 italic break-words">{version.text}</div>
                ))}
              </div>
            )}
          </div>
        );

      case 'voice':
        return <VoiceContent message={message} isMe={isMe} />;

      case 'gif':
        return (
          <div className="rounded-2xl overflow-hidden relative w-48 h-32 bg-black/30">
            <img
              src={message.gif.previewUrl || message.gif.url}
              alt="GIF"
              className="w-full h-full object-cover"
              loading="lazy"
            />
          </div>
        );

      case 'sticker':
        return (
          <motion.div 
            whileTap={{ scale: 0.85, transition: { duration: 0.1 } }}
            className="flex flex-col items-center justify-center p-2 mb-2 select-none max-w-full"
          >
            <span className="text-[80px] leading-none mb-1 filter drop-shadow-xl animate-sticker-pop cursor-pointer">
              {message.sticker.emoji}
            </span>
            <span className="text-[10px] text-white/60 uppercase font-bold tracking-widest px-2 py-0.5 rounded-full bg-black/40 backdrop-blur-md">
              {message.sticker.label}
            </span>
          </motion.div>
        );

      case 'challenge':
        const isChallenger = isMe;
        return (
          <div className={`p-4 min-w-[240px] ${isMe ? 'opacity-90' : ''}`} style={{
            border: isMe ? '1px solid rgba(255,255,255,0.2)' : `1px solid ${COLORS.semantic.successAlt}`,
            borderRadius: borderRadius,
            background: isMe ? 'transparent' : 'rgba(16, 185, 129, 0.1)',
          }}>
            <div className={`text-[10px] font-bold uppercase tracking-wider mb-2 ${isMe ? 'text-white/70' : 'text-skrim-success-2'}`}>
              🎮 Game Challenge!
            </div>
            
            <div className="flex flex-col items-center mb-3 text-center">
              <span className="text-4xl drop-shadow-md">{message.gameEmoji}</span>
              <span className="font-bold text-lg text-white mt-1">{message.gameLabel}</span>
            </div>

            <div className="bg-black/20 p-3 rounded-lg mb-3">
              <p className="text-white text-sm font-medium italic">"{message.challengeMessage}"</p>
            </div>

            {message.score !== undefined && (
              <>
                <div className="flex justify-between items-center mb-1 text-sm">
                  <span className="text-white/70">🏆 Score to beat:</span>
                  <span className="text-yellow-400 font-bold">{message.score} ⚡</span>
                </div>
                <p className="text-white/30 text-[10px] mb-3">Self-reported — not yet verified by real multiplayer play.</p>
              </>
            )}

            {message.delivered === false && (
              <p className="text-orange-400/80 text-[10px] mb-3">⚠️ Not delivered — {message.status === 'sending' ? 'sending…' : 'this game/chat can\'t reach the other person yet.'}</p>
            )}

            <div className="flex justify-between items-center text-[11px] text-white/50 mb-4 font-mono bg-black/30 p-2 rounded">
              <span>⏰ Expires in</span>
              <span>{Math.max(1, Math.floor((message.expiresAt - Date.now()) / 3600000))}h</span>
            </div>

            {message.challengeStatus === 'pending' && typeof message.expiresAt === 'number' && message.expiresAt < Date.now() ? (
              // Improvements round 11 (GAM-I07): a challenge nobody answered in time says so.
              <div className="w-full text-center text-xs text-white/40 bg-black/20 py-2.5 rounded-lg">
                {inviteStateLabel('expired')} ⏰
              </div>
            ) : message.challengeStatus === 'pending' ? (
              isMe ? (
                // GAM-I07: "Sent" only once the server has the challenge.
                <div className="w-full text-center text-xs text-white/60 bg-black/20 py-2.5 rounded-lg" role="status">
                  {message.status === 'sending' ? inviteStateLabel('sending')
                    : message.status === 'failed' || message.delivered === false ? inviteStateLabel('failed')
                    : `${inviteStateLabel('delivered')} · waiting for them ⏳`}
                </div>
              ) : (
                <div className="flex gap-2">
                  <button onClick={onAcceptChallenge} className="flex-1 bg-skrim-success-2 hover:bg-[#059669] text-white text-xs font-bold py-2.5 rounded-lg transition-colors">
                    🎮 Accept!
                  </button>
                  <button onClick={onDeclineChallenge} className="bg-white/10 hover:bg-white/20 text-white/70 text-xs font-medium px-4 py-2.5 rounded-lg transition-colors">
                    Decline
                  </button>
                </div>
              )
            ) : message.challengeStatus === 'accepted' ? (
              <>
              {isMe && <p className="text-center text-emerald-300 text-[11px] font-bold mb-2">{inviteStateLabel('accepted')} ✓</p>}
              <button onClick={onAcceptChallenge} className="w-full min-h-[44px] text-center text-xs font-bold text-white bg-blue-500/80 hover:bg-blue-500 py-2.5 rounded-lg transition-colors">
                🎮 Join match
              </button>
              </>
            ) : message.challengeStatus === 'declined' ? (
              <div className="w-full text-center text-xs text-white/50 bg-black/20 py-2.5 rounded-lg">
                {inviteStateLabel('declined')} 😅
              </div>
            ) : message.challengeStatus === 'completed' ? (
              <div className="flex gap-2">
                <div className="flex-1 text-center text-xs text-white/60 bg-emerald-500/10 py-2.5 rounded-lg">
                  Finished ✓
                </div>
                {onRematchChallenge && (
                  <button type="button" onClick={(e) => { e.stopPropagation(); onRematchChallenge(); }} className="min-h-11 px-4 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-lg">
                    🔁 Rematch
                  </button>
                )}
              </div>
            ) : (
               <div className="w-full text-center text-xs text-white/40 bg-black/20 py-2.5 rounded-lg">
                Expired ⏰
              </div>
            )}
          </div>
        );

      case 'challenge_result':
        const iWon = message.winnerId === 'me';
        const isTie = message.winnerId === 'tie';
        const color = isTie ? 'border-gray-500 text-gray-400 bg-gray-500/10' : iWon ? 'border-yellow-500 text-yellow-400 bg-yellow-500/10' : 'border-purple-500 text-purple-400 bg-purple-500/10';
        const titleEmoji = isTie ? '🤝' : iWon ? '🏆' : '😱';
        
        return (
          <div className={`p-4 min-w-[240px] border ${color}`} style={{ borderRadius }}>
            <div className="text-[10px] font-bold uppercase tracking-wider mb-2">
              {titleEmoji} Challenge Result!
            </div>
            
            <div className="flex flex-col items-center mb-3">
              <span className="text-3xl mb-1">{message.gameEmoji}</span>
              <span className="font-bold text-white mb-2">{message.gameLabel}</span>
            </div>

            <div className="space-y-1 mb-3 text-sm">
              <div className="flex justify-between items-center text-white">
                <span className="font-medium">{message.challengerName}:</span>
                <div className="flex items-center gap-2">
                  {message.challengerScore !== undefined && <span className="font-bold">{message.challengerScore} ⚡</span>}
                  {message.winnerId === message.challengerId && <span className="text-xs">👑 WINNER!</span>}
                </div>
              </div>
               <div className="flex justify-between items-center text-white">
                <span className="font-medium">{message.opponentName}:</span>
                <div className="flex items-center gap-2">
                  {message.opponentScore !== undefined && <span className="font-bold">{message.opponentScore} ⚡</span>}
                  {message.winnerId === message.opponentId && <span className="text-xs">👑 WINNER!</span>}
                </div>
              </div>
            </div>

            <div className="bg-black/20 p-2 rounded mb-3 text-center">
              <p className="text-white/80 text-xs italic">"{message.resultMessage}"</p>
            </div>

            {tallyText && (
              <div className="mb-3 flex items-center justify-center gap-1.5 text-[13px] font-bold text-white" data-testid="challenge-tally">
                <Trophy size={14} className="text-yellow-400" aria-hidden /> {tallyText}
              </div>
            )}

            <div className="flex gap-2">
               <button type="button" onClick={(e) => { e.stopPropagation(); onRematchChallenge?.(); }} className="flex-1 min-h-11 bg-white/10 hover:bg-white/20 text-white text-sm font-bold rounded-lg transition-colors flex items-center justify-center gap-1">
                  🔄 Rematch
               </button>
            </div>
          </div>
        );

      case 'spark_share':
        return (
          <div
            className="w-[230px] rounded-2xl overflow-hidden cursor-pointer group relative"
            style={{ border: '1px solid rgba(176,38,255,0.35)', background: 'rgba(176,38,255,0.06)' }}
            onClick={() => { try { (window as any).__skrimNavigate?.(`/spark/${message.sparkId}`); } catch(e){} }}
          >
            {/* Thumbnail */}
            <div className="relative w-full aspect-[3/4] overflow-hidden">
              <img
                src={message.sparkThumbnail || null}
                alt=""
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />

              {/* Repost badge */}
              {message.isRepost && (
                <div className="absolute top-2 left-2 bg-black/60 backdrop-blur px-2 py-0.5 rounded-full flex items-center gap-1">
                  <span className="text-[10px]">🔄</span>
                  <span className="text-[9px] text-white/90 font-bold uppercase tracking-wide">Reposted</span>
                </div>
              )}

              {/* Spark badge top-right */}
              <div className="absolute top-2 right-2 bg-gradient-to-r from-neon-purple to-neon-blue px-2 py-0.5 rounded-full flex items-center gap-1 shadow-lg">
                <span className="text-[10px]">⚡</span>
                <span className="text-[9px] text-white font-black uppercase tracking-wide">Spark</span>
              </div>

              {/* User info bottom of thumbnail */}
              <div className="absolute bottom-2 left-2 right-2 flex items-center gap-2">
                <img src={message.sparkUser.avatar || null} alt="" className="w-6 h-6 rounded-full border border-white/40 object-cover" />
                <span className="text-white text-xs font-bold truncate drop-shadow">{message.sparkUser.user}</span>
              </div>
            </div>

            {/* Caption + CTA */}
            <div className="p-3 bg-[#0d0d12]">
              {message.sparkCaption && (
                <p className="text-white/80 text-xs leading-snug mb-2 line-clamp-2">{message.sparkCaption}</p>
              )}
              <div className="flex items-center justify-center gap-1.5 bg-gradient-to-r from-neon-purple to-neon-blue rounded-full py-2 text-white text-xs font-bold group-hover:opacity-90 transition-opacity">
                <span>⚡</span> View Spark
              </div>
            </div>
          </div>
        );

      case 'post_share':
        return (
          <div
            className="w-[230px] rounded-2xl overflow-hidden cursor-pointer group relative"
            style={{ border: '1px solid rgba(0,240,255,0.3)', background: 'rgba(0,240,255,0.05)' }}
            onClick={() => { try { (window as any).__skrimNavigate?.((message as any).shareKind === 'vibe' ? `/vibes?id=${encodeURIComponent(message.postId)}` : `/post/${message.postId}`); } catch(e){} }}
          >
            {message.postThumbnail ? (
              <div className="relative w-full aspect-square overflow-hidden cursor-zoom-in"
                   onClick={(e) => {
                     e.stopPropagation();
                     window.dispatchEvent(new CustomEvent('open-media-viewer', { 
                       detail: { 
                         type: 'post_photo', 
                         photoUrl: message.postThumbnail,
                         time: message.time,
                         sender: message.sender,
                         postCaption: message.postCaption,
                         postUser: message.postUser
                       }
                     }));
                   }}>
                <img
                  src={message.postThumbnail || null}
                  alt=""
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
                <div className="absolute bottom-2 left-2 right-2 flex items-center gap-2">
                  <img src={message.postUser.avatar || null} alt="" className="w-6 h-6 rounded-full border border-white/40 object-cover" />
                  <span className="text-white text-xs font-bold truncate drop-shadow">{message.postUser.user}</span>
                </div>
              </div>
            ) : (
              <div className="p-3 flex items-center gap-2 bg-black/20">
                <img src={message.postUser.avatar || null} alt="" className="w-6 h-6 rounded-full object-cover" />
                <span className="text-white text-xs font-bold truncate">{message.postUser.user}</span>
              </div>
            )}

            <div className="p-3 bg-[#0d0d12]">
              {message.postCaption && (
                <p className="text-white/80 text-xs leading-snug mb-2 line-clamp-2">{message.postCaption}</p>
              )}
              <div className="flex items-center justify-center gap-1.5 bg-gradient-to-r from-neon-blue to-[#00B8CC] rounded-full py-2 text-black text-xs font-bold group-hover:opacity-90 transition-opacity">
                <span>📄</span> View Post
              </div>
            </div>
          </div>
        );

      case 'photo':
        const isPhotoUploading = (message.uploadProgress ?? 100) < 100;
        // View-once sealed state
        if (message.viewOnce && message.sender !== 'me') {
          const isOpened = message.viewOnceOpened;
          return (
            <div
              onClick={!isOpened ? () => window.dispatchEvent(new CustomEvent('open-media-viewer', { detail: message })) : undefined}
              className={`flex items-center gap-3 px-4 py-3 rounded-2xl border w-[200px] ${isOpened ? 'bg-white/5 border-white/10 cursor-default' : 'bg-neon-purple/10 border-neon-purple/40 cursor-pointer hover:bg-neon-purple/20 transition-all active:scale-95'}`}
            >
              <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${isOpened ? 'bg-white/10' : 'bg-neon-purple/30'}`}>
                <span className="text-xl">{isOpened ? '✅' : '👁️'}</span>
              </div>
              <div>
                <p className={`text-sm font-bold ${isOpened ? 'text-white/40' : 'text-white'}`}>
                  {isOpened ? 'Opened' : 'Photo • Tap to view'}
                </p>
                <p className="text-[10px] text-white/40">{isOpened ? 'View once · expired' : 'View once · disappears after opening'}</p>
              </div>
            </div>
          );
        }
        // Sender's own view-once sent indicator
        if (message.viewOnce && message.sender === 'me') {
          return (
            <div className="flex items-center gap-3 px-4 py-3 rounded-2xl border w-[200px] bg-white/5 border-white/10">
              <div className="w-10 h-10 rounded-full bg-neon-purple/20 flex items-center justify-center shrink-0">
                <span className="text-xl">👁️</span>
              </div>
              <div>
                <p className="text-sm font-bold text-white">Photo</p>
                <p className="text-[10px] text-neon-purple">{message.viewOnceOpened ? 'Opened · expired' : 'View once · not yet opened'}</p>
              </div>
            </div>
          );
        }
        return (
          <div className="flex flex-col">
             <div 
               onClick={!isPhotoUploading ? () => window.dispatchEvent(new CustomEvent('open-media-viewer', { detail: message })) : undefined}
               className={`w-[220px] aspect-[4/5] rounded-xl flex flex-col relative overflow-hidden ${!isPhotoUploading ? 'cursor-pointer hover:opacity-90 transition-opacity' : ''}`} 
               style={{ 
                 backgroundColor: message.photo.color || 'rgba(255,255,255,0.05)', 
                 filter: isPhotoUploading ? 'blur(4px)' : 'none',
                 transition: 'filter 0.3s ease'
               }}
             >
                {message.photo.uri ? (
                  <img 
                    src={message.photo.uri || null} 
                    alt="Uploaded media" 
                    className="w-full h-full object-cover"
                    style={{ 
                      filter: message.photo.filter === 'Vivid' ? 'saturate(200%)' : message.photo.filter === 'Cool' ? 'hue-rotate(90deg)' : message.photo.filter === 'Warm' ? 'sepia(50%)' : 'none'
                    }}
                  />
                ) : (
                  /* Mock photo content */
                  <div 
                    className="flex-1 flex items-center justify-center text-8xl"
                    style={{ 
                      filter: message.photo.filter === 'Vivid' ? 'saturate(200%)' : message.photo.filter === 'Cool' ? 'hue-rotate(90deg)' : message.photo.filter === 'Warm' ? 'sepia(50%)' : 'none'
                    }}
                  >
                    {message.photo.emoji}
                  </div>
                )}
             </div>
             
             {isPhotoUploading && (
               <div className="mt-2 px-1 text-white text-xs font-mono flex items-center gap-2">
                 <div className="flex-1 h-1 bg-white/20 rounded-full overflow-hidden">
                   <div className="h-full bg-neon-purple rounded-full" style={{ width: `${message.uploadProgress}%` }} />
                 </div>
                 {Math.round(message.uploadProgress || 0)}%
               </div>
             )}
             
             {message.photo.caption && !isPhotoUploading && (
               <div className="px-2 pt-2 pb-1 text-sm text-white max-w-full break-words">
                 {message.photo.caption}
               </div>
             )}
          </div>
        );

      case 'video':
        const isVideoUploading = (message.uploadProgress ?? 100) < 100;
        return (
          <div className="flex flex-col">
             <div 
               onClick={!isVideoUploading ? () => window.dispatchEvent(new CustomEvent('open-media-viewer', { detail: message })) : undefined}
               className={`w-[240px] aspect-video rounded-xl flex relative overflow-hidden ${!isVideoUploading ? 'cursor-pointer hover:opacity-90 transition-opacity' : ''}`} 
               style={{ 
                 backgroundColor: message.video.color,
                 filter: isVideoUploading ? 'blur(4px)' : 'none',
                 transition: 'filter 0.3s ease'
               }}
             >
                {message.video.uri ? (
                  <video 
                    src={message.video.uri || null} 
                    className="w-full h-full object-cover" 
                    muted 
                    playsInline 
                    loop
                    autoPlay
                  />
                ) : (
                  <div className="flex-1 flex items-center justify-center text-6xl">
                    {message.video.emoji}
                  </div>
                )}
                <div className="absolute inset-0 bg-black/20 flex flex-col items-center justify-center pointer-events-none">
                   {!isVideoUploading && <Play fill="white" size={32} className="text-white opacity-90 drop-shadow-lg" />}
                </div>
                {!isVideoUploading && (
                  <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/60 text-[10px] text-white font-mono flex items-center gap-1 backdrop-blur-sm">
                    <Play size={8} fill="white" /> {message.video.duration}
                  </div>
                )}
             </div>
             
             {isVideoUploading && (
               <div className="mt-2 px-1 text-white text-xs font-mono flex items-center gap-2">
                 <div className="flex-1 h-1 bg-white/20 rounded-full overflow-hidden">
                   <div className="h-full bg-neon-purple rounded-full" style={{ width: `${message.uploadProgress}%` }} />
                 </div>
                 {Math.round(message.uploadProgress || 0)}%
               </div>
             )}
          </div>
        );

      case 'file':
        const isFileUploading = (message.uploadProgress ?? 100) < 100;
        const [downloading, setDownloading] = useState(false);
        const [downloaded, setDownloaded] = useState(false);
        
        const handleDownload = () => {
           setDownloading(true);
           setTimeout(() => {
              setDownloading(false);
              setDownloaded(true);
           }, 1500);
        };
        
        const fileType = message.file.fileType || (message.file as any).type || 'file';
        
        return (
          <div className="flex flex-col">
            <div className={`p-4 rounded-xl flex items-center gap-3 w-[260px] ${isMe ? 'bg-black/20 border border-white/10' : 'bg-black/40 border border-white/10'}`}>
               <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${fileType === 'pdf' ? 'bg-red-500/20 text-red-400' : fileType === 'excel' ? 'bg-green-500/20 text-green-400' : 'bg-blue-500/20 text-blue-400'}`}>
                 <File size={24} />
               </div>
               <div className="flex-1 overflow-hidden flex flex-col justify-center">
                 <div className="text-white text-sm font-bold truncate mb-1">{message.file.name}</div>
                 <div className="text-white/50 text-[11px] font-medium whitespace-nowrap">{message.file.size} · {fileType.toUpperCase()}</div>
               </div>
               
               {!isFileUploading && (
                 <button 
                   onClick={handleDownload}
                   disabled={downloading || downloaded}
                   className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center bg-white/10 hover:bg-white/20 text-white transition-colors"
                 >
                   {downloading ? <Clock size={16} className="animate-spin" /> : downloaded ? <Check size={16} className="text-green-400" /> : <Download size={16} />}
                 </button>
               )}
            </div>
            
            {isFileUploading && (
               <div className="mt-2 px-1 text-white text-xs font-mono flex items-center gap-2">
                 <div className="flex-1 h-1 bg-white/20 rounded-full overflow-hidden">
                   <div className="h-full bg-neon-purple rounded-full" style={{ width: `${message.uploadProgress}%` }} />
                 </div>
                 {Math.round(message.uploadProgress || 0)}%
               </div>
            )}
          </div>
        );

      case 'song':
        return (
          <div className={`p-3 rounded-2xl flex items-center gap-3 w-[260px] relative overflow-hidden backdrop-blur-md border border-white/10 shadow-lg`} style={{ background: `linear-gradient(135deg, ${message.song.color}40, rgba(0,0,0,0.6))` }}>
             <div className="absolute top-0 right-0 w-24 h-24 rounded-full mix-blend-screen opacity-20 filter blur-xl" style={{ backgroundColor: message.song.color }}></div>
             <div className="w-14 h-14 rounded-xl flex items-center justify-center shadow-md relative z-10" style={{ backgroundColor: message.song.color }}>
               {/* Mock album art just uses the color icon */}
               <Music size={24} className="text-white/80" />
             </div>
             <div className="flex-1 z-10">
               <div className="text-white text-sm font-bold truncate">{message.song.title}</div>
               <div className="text-white/70 text-[10px] uppercase tracking-wider mb-2">{message.song.movie ? `${message.song.movie} · ` : ''}{message.song.artist}</div>

               {/* Real playback: uploaded audio plays its decrypted `uri` once fetched; a Trending Songs share plays its real previewUrl (may be absent if no preview is configured — the button just does nothing then, no fake playback). */}
               {(() => {
                 const playableUrl = message.song.uri || message.song.previewUrl || undefined;
                 return (
                   <div className="flex items-center gap-2">
                     <button onClick={() => handleTogglePlaySong(playableUrl)} disabled={!playableUrl} className="text-white hover:text-neon-purple disabled:opacity-30 disabled:cursor-not-allowed">
                       {songPlaying ? <Pause size={12} fill="currentColor" /> : <Play size={12} fill="currentColor" />}
                     </button>
                     <div className="flex-1 h-1 bg-white/20 rounded-full relative">
                       <div className="absolute inset-y-0 left-0 bg-white rounded-full" style={{ width: songPlaying ? '100%' : '33%', transition: songPlaying ? 'width 180s linear' : 'none' }}></div>
                     </div>
                     {message.song.duration && <span className="text-[10px] text-white font-mono">{message.song.duration}</span>}
                     {!playableUrl && <span className="text-[9px] text-white/40">No preview</span>}
                   </div>
                 );
               })()}
             </div>
          </div>
        );

      case 'location': {
        const hasCoords = typeof message.location.lat === 'number' && typeof message.location.lon === 'number';
        // Round 15 (CON-B32): coordinates never go to third-party services
        // (CLAUDE.md), so the bubble offers to copy them instead of opening a
        // map site. The place name comes only from our own server, which now
        // returns none when it can't name the place reliably.
        const coordsText = hasCoords ? `${message.location.lat!.toFixed(5)}, ${message.location.lon!.toFixed(5)}` : null;
        return (
          <div className="flex flex-col bg-black/40 rounded-2xl border border-white/10 overflow-hidden w-[240px]">
             <div className="w-full h-24 bg-gradient-to-br from-green-500/20 to-teal-600/40 relative flex items-center justify-center overflow-hidden">
                <div className="absolute inset-0" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)', backgroundSize: '10px 10px' }}></div>
                <MapPin size={28} className="text-red-500 drop-shadow-md z-10" fill="currentColor" />
             </div>
             <div className="p-3">
                {message.location.name ? (
                  <>
                    <div className="text-white font-bold text-sm tracking-tight">{message.location.name}</div>
                    <div className="text-white/50 text-xs mb-2">{message.location.country}</div>
                  </>
                ) : hasCoords ? (
                  <div className="text-white/70 text-xs font-mono mb-2">{message.location.lat!.toFixed(5)}°, {message.location.lon!.toFixed(5)}°</div>
                ) : (
                  <div className="text-white/50 text-xs mb-2">Location unavailable</div>
                )}
                <button
                  onClick={() => {
                    if (!coordsText) return;
                    navigator.clipboard?.writeText(coordsText).then(
                      () => flashToast('Coordinates copied'),
                      () => flashToast("Couldn't copy the coordinates"),
                    );
                  }}
                  disabled={!coordsText}
                  className="w-full py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex justify-center items-center gap-1.5 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <Copy size={12} /> Copy coordinates
                </button>
             </div>
          </div>
        );
      }

      case 'image':
        return (
          <div className="p-1">
            <img 
              src={message.imageUrl || null} 
              alt="Shared image" 
              className="rounded-xl w-full max-w-[240px] object-cover bg-white/5" 
            />
          </div>
        );



      case 'contact_share':
        return (
          <div className="p-3 rounded-2xl bg-white/[0.06] border border-white/10 w-[240px]">
            <div className="flex items-center gap-3 mb-3">
              <UserAvatar src={message.contact.avatar} name={message.contact.displayName} size={48} />
              <div className="flex-1 min-w-0">
                <div className="text-white font-bold text-sm truncate">{message.contact.displayName}</div>
                <div className="text-white/50 text-xs truncate">@{message.contact.handle}</div>
                {message.contact.mutualFriends ? (
                  <div className="text-purple-400 text-[10px] mt-0.5">{message.contact.mutualFriends} mutual friends</div>
                ) : null}
              </div>
            </div>
            <button
              onClick={(e) => { e.stopPropagation(); if (message.contact?.handle) { window.history.pushState({}, '', `/profile/${encodeURIComponent(message.contact.handle)}`); window.dispatchEvent(new PopStateEvent('popstate')); } }}
              className="w-full py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex justify-center items-center gap-1.5 transition-colors"
            >
              👤 View Profile
            </button>
          </div>
        );

      case 'poll': {
        const totalVotes = message.poll.options.reduce((acc, o) => acc + o.votes.length, 0);
        const userVotes = message.poll.options.filter(o => o.votes.includes('me')).map(o => o.id);
        const hasVoted = userVotes.length > 0;
        const ended = !!message.poll.ended;
        return (
          // Medium round 13 (CON-B114): options show a choice circle, and once
          // anyone can see results, a bar with the percentage.
          <div className="p-3 w-[min(300px,72vw)] rounded-2xl bg-white/[0.06] border border-white/10 backdrop-blur-md">
            <div className="flex items-start gap-2 mb-3">
              <BarChart3 size={18} className="text-neon-purple-text shrink-0 mt-0.5" />
              <span className="text-white font-bold text-sm leading-snug flex-1">{message.poll.question}</span>
            </div>
            <div className="flex flex-col gap-2" role="radiogroup" aria-label={message.poll.question}>
              {message.poll.options.map(opt => {
                const pct = totalVotes > 0 ? Math.round((opt.votes.length / totalVotes) * 100) : 0;
                const voted = opt.votes.includes('me');
                return (
                  <button
                    type="button"
                    key={opt.id}
                    role="radio"
                    aria-checked={voted}
                    disabled={ended}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!ended) onVotePoll?.(message.id, opt.id);
                    }}
                    className={`relative w-full min-h-[40px] text-left rounded-xl overflow-hidden border transition-colors ${voted ? 'border-neon-purple/60' : 'border-white/10 hover:bg-white/5'} ${ended ? 'cursor-default' : 'cursor-pointer'}`}
                  >
                    <div className="absolute inset-y-0 left-0" style={{ width: (hasVoted || ended) ? `${pct}%` : '0%', background: voted ? 'rgba(176,38,255,0.3)' : 'rgba(255,255,255,0.1)', transition: 'width 0.4s ease' }} />
                    <div className="relative flex items-center gap-2 px-3 py-2">
                      <span className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${voted ? 'border-neon-purple-text bg-neon-purple' : 'border-white/40'}`}>
                        {voted && <Check size={10} className="text-white" strokeWidth={3} />}
                      </span>
                      <span className="text-white text-sm font-medium flex-1">{opt.text}</span>
                      {(hasVoted || ended) && <span className="text-white/80 text-xs font-bold tabular-nums">{pct}%</span>}
                    </div>
                  </button>
                );
              })}
            </div>
            {ended && (
              <div className="mt-2 flex items-center gap-2 rounded-xl px-3 py-2 bg-gradient-to-r from-yellow-500/20 to-neon-purple/20 border border-yellow-400/40" data-testid="poll-winner">
                <Trophy size={16} className="text-yellow-400 shrink-0" aria-hidden />
                <span className="text-white text-sm font-bold">{winnerLine(message.poll.options)}</span>
              </div>
            )}
            <div className="flex items-center justify-between mt-2">
              <span className="text-white/60 text-xs">
                {totalVotes} vote{totalVotes !== 1 ? 's' : ''}{ended ? ' · Poll ended' : ''}
              </span>
              {isMe && !ended && message.poll.pollId && (
                <button
                  onClick={(e) => { e.stopPropagation(); onEndPoll?.(message.id); }}
                  className="hit-44 text-xs font-semibold text-white/80 border border-white/20 rounded-full px-3 py-1 hover:bg-white/10"
                >
                  End Poll
                </button>
              )}
            </div>
          </div>
        );
      }

      default:
        return null;
    }
  };

  return (
    <div {...wrapperProps}>
       {!isMe && message.senderAvatar && !isConsecutiveTop && (
          <div className="flex flex-col items-center mr-2 w-8 h-8 rounded-full overflow-visible shrink-0 self-end mb-1 relative">
              <img src={message.senderAvatar || null} className="w-8 h-8 rounded-full bg-white/10" />
              {message.senderIsAdmin && (
                 <div className="absolute -bottom-1 -right-1 bg-skrim-surface-2 rounded-full p-[2px] border-2 border-skrim-surface-2">
                    <Crown size={10} className="text-yellow-500 fill-yellow-500" />
                 </div>
               )}
          </div>
       )}
       {!isMe && message.senderAvatar && isConsecutiveTop && (
          <div className="w-8 mr-2 shrink-0 self-end" />
       )}
      <div className="flex flex-col relative w-full items-[inherit]" style={{ alignItems: isMe ? 'flex-end' : 'flex-start' }}>
        {!isMe && message.senderName && !isConsecutiveTop && (
           // Medium round 13 (CON-B112): readable 12 px names in the app's own
           // colours (red read like an error), the same colour for a person every time.
           <span className="text-xs font-bold mb-1 ml-1" style={{ color: senderNameColor(message.senderId || message.senderName) }}>
              {message.senderName}
           </span>
        )}
        <div className="relative max-w-[82%] md:max-w-[70%] group/bubble">
          {/* Round 4 (CON-I07): the reply arrow that shows while you swipe. */}
          {dragX > 0 && (
            <div className="absolute top-1/2 -translate-y-1/2 -left-9 w-7 h-7 rounded-full bg-white/10 flex items-center justify-center" style={{ opacity: Math.min(1, dragX / 60) }} aria-hidden>
              <Reply size={14} className="text-[#00F0FF]" />
            </div>
          )}
          {/* Round 4 (CON-I07): on a computer, a small bar on hover. */}
          {onLongPress && message.type !== 'system' && (
            <div className={`hidden [@media(hover:hover)]:group-hover/bubble:flex absolute -top-4 ${isMe ? 'right-1' : 'left-1'} z-20 items-center gap-0.5 rounded-full bg-[#0A0A12]/90 border border-white/15 backdrop-blur-md px-1 py-0.5 shadow-lg`}>
              <button type="button" aria-label="React" title="React" onClick={(e) => { e.stopPropagation(); onLongPress(message); }} className="w-8 h-8 rounded-full flex items-center justify-center text-white/80 hover:bg-white/10"><SmilePlus size={15} /></button>
              {onSwipeReply && <button type="button" aria-label="Reply" title="Reply" onClick={(e) => { e.stopPropagation(); onSwipeReply(); }} className="w-8 h-8 rounded-full flex items-center justify-center text-white/80 hover:bg-white/10"><Reply size={15} /></button>}
              <button type="button" aria-label="More options" title="More" onClick={(e) => { e.stopPropagation(); onLongPress(message); }} className="w-8 h-8 rounded-full flex items-center justify-center text-white/80 hover:bg-white/10"><MoreHorizontal size={15} /></button>
            </div>
          )}
          <motion.div 
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={(e) => endPress(e, false)}
            onPointerCancel={(e) => endPress(e, true)}
            onPointerLeave={(e) => { if (e.pointerType === 'mouse') endPress(e, true); }}
            onContextMenu={(e) => { if (!onLongPress) return; e.preventDefault(); clearTimer(); longPressed.current = true; onLongPress(message); }}
            animate={{ scale: isActive ? 1.05 : 1, x: dragX }}
            transition={dragX ? { duration: 0 } : { type: 'spring', damping: 20 }}
            style={{ ...bubbleStyle, touchAction: 'pan-y' }}
            className="select-none cursor-pointer"
          >
            {message.replyTo && (
              <div className={`mx-3 mt-3 mb-1 p-2 rounded-lg text-[13px] border-l-2 ${isMe ? 'bg-black/20 border-white/50 text-white/90' : 'bg-white/10 border-neon-purple text-white/80'}`}>
                <div className="font-bold text-xs mb-0.5" style={{ color: isMe ? 'rgba(255,255,255,0.7)' : COLORS.primary.neonPurple }}>{message.replyTo.senderName}</div>
                <div className="truncate opacity-80">{message.replyTo.text}</div>
              </div>
            )}
            {renderContent()}
          </motion.div>

          {/* Reactions Pill */}
          <AnimatePresence>
          {message.reactions && Object.keys(message.reactions).length > 0 && (
            <motion.div 
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: [1.2, 1], opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: 'spring', damping: 15 }}
              className={`absolute -bottom-4 ${isMe ? 'left-6' : 'right-6'} bg-white/10 backdrop-blur-md border border-white/15 rounded-full px-2 py-1 flex items-center gap-1 shadow-lg cursor-pointer z-10 hover:scale-105 active:scale-95`}
              onClick={() => onReactionClick?.(message)}
            >
              {Object.entries(message.reactions).map(([emoji, users], idx) => (
                <motion.div 
                  key={emoji}
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className={`text-xs font-bold flex items-center gap-0.5 ${emoji === '⚡' ? 'text-yellow-400' : 'text-white/80'}`}
                >
                  <span>{emoji}</span>
                  <span>{users.length}</span>
                </motion.div>
              ))}
            </motion.div>
          )}
          </AnimatePresence>
        </div>
        
        {/* Pin indicator */}
        {(isPinned || isStarred) && (
          <div className={`flex items-center gap-2 mt-0.5 ${isMe ? 'justify-end pr-1' : 'justify-start pl-1'}`}>
            {isPinned && <span className="flex items-center gap-1"><span className="text-[10px]">📌</span><span className="text-[10px] text-purple-400 font-medium">Pinned</span></span>}
            {isStarred && <span className="flex items-center gap-1 text-[10px] text-yellow-300 font-medium"><Star size={10} className="fill-yellow-300" aria-hidden /> Starred</span>}
          </div>
        )}

        {!isConsecutiveBottom && <div className={message.reactions && Object.keys(message.reactions).length > 0 ? "mt-4" : ""}>{renderTimeAndStatus()}</div>}
      </div>
    </div>
  );
}


