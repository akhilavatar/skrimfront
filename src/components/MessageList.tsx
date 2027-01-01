import React, { useRef, useEffect, useState } from 'react';
import { MessageBubble } from './MessageBubble';
import { Message, Mood, Theme } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { CHAT_MOODS } from '../constants/moods';
import { chatDaySeparators } from '../lib/chatDayLabel';
import { decideFollow, isNearBottom } from '../lib/chat/scrollFollow';
import { ChevronDown } from 'lucide-react';
import { windowStart, growWindow, WINDOW_SIZE } from '../lib/chat/messageWindow';

interface Props {
  messages: Message[];
  myMood: Mood;
  theme: Theme;
  isOtherTyping: boolean;
  pinnedMessageIds?: string[];
  onLongPress?: (msg: Message) => void;
  onReactionClick?: (msg: Message) => void;
  onAcceptChallenge?: (msg: Message) => void;
  onDeclineChallenge?: (msg: Message) => void;
  onRematchChallenge?: (msg: Message) => void;
  onVotePoll?: (messageId: string, optionId: string) => void;
  onEndPoll?: (messageId: string) => void;
  /** Round 1 (CON-I02): the search match to scroll to and outline. */
  highlightMessageId?: string | null;
  /** Round 4 (CON-I07): swipe right / hover Reply. */
  onReply?: (msg: Message) => void;
  /** Round 4 (CON-I07): double-tap to react. */
  onDoubleTap?: (msg: Message) => void;
  /** Round 4 (CON-I21): "You 3 – 2 Ravi" on game results. */
  tallyText?: string;
  /** Round 4 (CON-I23): starred message ids in this chat. */
  starredIds?: string[];
}

const NOTICE_STYLE: Record<string, { glyph: string; color: string }> = {
  created: { glyph: '✦', color: '#B026FF' },
  added: { glyph: '+', color: '#00F0FF' },
  removed: { glyph: '–', color: '#FF2E9F' },
  left: { glyph: '↩', color: 'rgba(255,255,255,0.55)' },
  role: { glyph: '★', color: '#FFB800' },
  owner: { glyph: '♛', color: '#FFB800' },
  renamed: { glyph: '✎', color: '#00F0FF' },
  photo: { glyph: '◐', color: '#00F0FF' },
  info: { glyph: 'ⓘ', color: 'rgba(255,255,255,0.55)' },
  call: { glyph: '☎', color: '#2EE59D' },
  // Safety numbers round 3: "X's security code changed".
  security: { glyph: '⛨', color: '#FFB800' },
};

function DaySeparator({ label, first }: { label: string; first: boolean }) {
  return (
    <div className={`flex justify-center ${first ? 'mb-6' : 'mt-4 mb-6'}`}>
      <div className="bg-white/10 backdrop-blur-md px-3 py-1 rounded-full text-[11px] font-medium text-white/60 border border-white/5">
        {label}
      </div>
    </div>
  );
}

/** Group membership notice — a small glass "orbit" pill with a neon glyph. */
function SystemNotice({ notice, text, time }: { notice: string; text: string; time: string }) {
  const style = NOTICE_STYLE[notice] || NOTICE_STYLE.info;
  return (
    <div
      className={`flex items-center gap-2 max-w-[85%] pl-1.5 pr-3 py-1 ${notice === 'security' ? 'rounded-2xl' : 'rounded-full'} bg-white/[0.06] backdrop-blur-md border border-white/[0.08] text-[12px] text-white/70`}
      title={time}
    >
      <span
        className="w-5 h-5 shrink-0 rounded-full flex items-center justify-center text-[11px] font-bold"
        style={{ color: style.color, boxShadow: `0 0 10px ${style.color}55, inset 0 0 0 1px ${style.color}66` }}
        aria-hidden
      >
        {style.glyph}
      </span>
      {/* Safety numbers round 3: security notices wrap; they matter more than fitting on one line. */}
      <span className={notice === 'security' ? 'whitespace-normal' : 'truncate'}>{text}</span>
    </div>
  );
}

export function MessageList({ messages: allMessages, myMood, theme, isOtherTyping, pinnedMessageIds = [], onLongPress, onReactionClick, onAcceptChallenge, onDeclineChallenge, onRematchChallenge, onVotePoll, onEndPoll, highlightMessageId, onReply, onDoubleTap, tallyText, starredIds = [] }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  // Round 4 (CON-I15): draw only the newest messages; older ones are added
  // when you scroll near the top. A search hit or jump target is always drawn.
  const [shownCount, setShownCount] = useState(WINDOW_SIZE);
  const mustShow = highlightMessageId ? allMessages.findIndex(m => String(m.id) === String(highlightMessageId)) : -1;
  const start = windowStart(allMessages.length, shownCount, mustShow);
  const messages = start > 0 ? allMessages.slice(start) : allMessages;
  const hiddenOlder = start;
  const growAnchorRef = useRef<{ height: number; top: number } | null>(null);
  // Messages that were already there when the chat opened don't animate in.
  const seenIdsRef = useRef<Set<string> | null>(null);
  if (seenIdsRef.current === null) seenIdsRef.current = new Set(allMessages.map(m => String(m.id)));
  else {
    // History that arrives in one batch (opening the chat, loading older) is old too.
    const fresh = allMessages.filter(m => !seenIdsRef.current!.has(String(m.id)));
    if (fresh.length > 5) fresh.forEach(m => seenIdsRef.current!.add(String(m.id)));
  }
  React.useLayoutEffect(() => {
    const a = growAnchorRef.current;
    const el = scrollRef.current;
    if (!a || !el) return;
    growAnchorRef.current = null;
    el.scrollTop = el.scrollHeight - a.height + a.top;
  }, [start]);
  // CON-I02: bring the current search match into the middle of the screen.
  useEffect(() => {
    if (!highlightMessageId) return;
    const safeId = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(highlightMessageId) : highlightMessageId.replace(/["\\]/g, '');
    const el = scrollRef.current?.querySelector(`[data-message-id="${safeId}"]`) as HTMLElement | null;
    el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, [highlightMessageId]);
  // CON-I08: follow new content only when the reader is near the bottom
  // (or just sent a message). Reading older messages is never interrupted
  // by reactions, edits, poll votes or incoming messages; a "Jump to latest"
  // pill appears instead.
  const nearBottomRef = useRef(true);
  const prevLastIdRef = useRef<string | null>(null);
  const firstScrollDoneRef = useRef(false);
  const [unseenBelow, setUnseenBelow] = useState(0);
  const [showJump, setShowJump] = useState(false);

  const scrollToBottom = (behavior: ScrollBehavior) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    nearBottomRef.current = true;
    setUnseenBelow(0);
    setShowJump(false);
  };

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    if (hiddenOlder > 0 && el.scrollTop < 120 && !growAnchorRef.current) {
      growAnchorRef.current = { height: el.scrollHeight, top: el.scrollTop };
      setShownCount(n => growWindow(Math.max(n, allMessages.length - start), allMessages.length));
    }
    const near = isNearBottom(el);
    nearBottomRef.current = near;
    if (near) {
      setUnseenBelow(0);
      setShowJump(false);
    } else {
      setShowJump(true);
    }
  };

  useEffect(() => {
    const el = scrollRef.current;
    const last = messages.length ? messages[messages.length - 1] : null;
    const lastId = last ? last.id : null;
    if (!el) { prevLastIdRef.current = lastId; return; }
    if (!firstScrollDoneRef.current) {
      if (messages.length > 0) {
        firstScrollDoneRef.current = true;
        el.scrollTop = el.scrollHeight;
        nearBottomRef.current = true;
      }
      prevLastIdRef.current = lastId;
      return;
    }
    const decision = decideFollow({
      wasNearBottom: nearBottomRef.current,
      prevLastId: prevLastIdRef.current,
      lastId,
      lastIsMine: last?.sender === 'me',
    });
    prevLastIdRef.current = lastId;
    if (decision === 'follow') {
      scrollToBottom('smooth');
    } else if (decision === 'stay-new') {
      setUnseenBelow(n => n + 1);
      setShowJump(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allMessages]);

  useEffect(() => {
    if (isOtherTyping && nearBottomRef.current) scrollToBottom('smooth');
  }, [isOtherTyping]);

  // Re-render just after local midnight so "Today"/"Yesterday" roll over
  // while the chat stays open.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const d = new Date(now);
    const nextMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 1).getTime();
    const t = setTimeout(() => setNow(Date.now()), Math.max(1000, nextMidnight - Date.now()));
    return () => clearTimeout(t);
  }, [now]);

  const daySeparators = chatDaySeparators(messages.map(m => m.createdAt), now);
  const firstSeparatorIndex = daySeparators.findIndex(l => l !== null);

  return (
    <div className="flex-1 min-h-0 relative z-10 flex flex-col">
    <div 
      className="flex-1 overflow-y-auto no-scrollbar px-4 pt-4 pb-2 relative"
      ref={scrollRef}
      onScroll={handleScroll}
    >
      <div className="flex flex-col">
        {hiddenOlder > 0 && (
          <button
            type="button"
            onClick={() => {
              const el = scrollRef.current;
              if (el) growAnchorRef.current = { height: el.scrollHeight, top: el.scrollTop };
              setShownCount(n => growWindow(Math.max(n, allMessages.length - start), allMessages.length));
            }}
            className="self-center mb-3 min-h-11 px-4 rounded-full bg-white/[0.06] border border-white/10 text-xs font-semibold text-white/70"
            data-testid="load-older"
          >
            Show older messages
          </button>
        )}
        <AnimatePresence initial={false}>
          {messages.map((message, index) => {
            const prevMessage = messages[index - 1];
            const nextMessage = messages[index + 1];

            // Group chats: two different real members both render with
            // `sender: 'them'` — also require a matching senderId so
            // consecutive messages from DIFFERENT members don't get
            // merged as if from one sender (avatar/name hidden on the
            // second). 1:1 messages never set senderId, so this is a
            // no-op there (undefined === undefined).
            // A day separator between two messages ends a consecutive group.
            const dayLabel = daySeparators[index];
            const separator = dayLabel ? <DaySeparator label={dayLabel} first={index === firstSeparatorIndex} /> : null;
            const isConsecutiveTop = !dayLabel && prevMessage?.sender === message.sender && prevMessage?.senderId === message.senderId;
            const isConsecutiveBottom = !daySeparators[index + 1] && nextMessage?.sender === message.sender && nextMessage?.senderId === message.senderId;

            if (message.type === 'system') {
              return (
                <React.Fragment key={message.id}>
                {separator}
                <motion.div
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.25 }}
                  layout="position"
                  className="flex justify-center my-3"
                >
                  <SystemNotice notice={message.notice} text={message.text} time={message.time} />
                </motion.div>
                </React.Fragment>
              );
            }

            return (
              <React.Fragment key={message.id}>
                {separator}
                {(() => {
                  const currentMoodObj = message.sender === 'me' ? CHAT_MOODS.find(m => m.id === message.mood) : null;
                  
                  let initialAnim: any = { opacity: 0, y: 10, scale: 0.95 };
                  let animateAnim: any = { opacity: 1, y: 0, scale: 1 };
                  let transition: any = { duration: 0.2 };
                  
                  if (currentMoodObj && message.status && ['sending', 'sent'].includes(message.status)) { // only on new messages ideally
                    switch(currentMoodObj.sendAnimation) {
                      case 'bounce':
                        initialAnim = { opacity: 0, y: 20, scale: 0.8 };
                        transition = { type: 'spring', bounce: 0.6 };
                        break;
                      case 'explode':
                        initialAnim = { opacity: 0, scale: 1.5 };
                        transition = { type: 'spring', bounce: 0.7, duration: 0.4 };
                        break;
                      case 'float':
                        initialAnim = { opacity: 0, y: 30 };
                        transition = { duration: 0.6, ease: "easeOut" };
                        break;
                      case 'heartbeat':
                        initialAnim = { opacity: 0, scale: 0.5 };
                        animateAnim = { opacity: 1, scale: [1, 1.1, 1, 1.1, 1], y: 0 };
                        transition = { duration: 0.6 };
                        break;
                      case 'droop':
                        initialAnim = { opacity: 0, y: -20 };
                        transition = { type: 'spring', stiffness: 50 };
                        break;
                      case 'slam':
                        initialAnim = { opacity: 0, scale: 2 };
                        transition = { type: 'spring', stiffness: 500, damping: 15 };
                        break;
                      case 'spin':
                        initialAnim = { opacity: 0, rotate: -45, scale: 0.5 };
                        animateAnim = { opacity: 1, rotate: 0, scale: 1, y: 0 };
                        transition = { type: 'spring', bounce: 0.5 };
                        break;
                      case 'slow':
                        initialAnim = { opacity: 0, x: -20 };
                        transition = { duration: 0.8, ease: "easeInOut" };
                        break;
                    }
                  }

                  const isOld = seenIdsRef.current!.has(String(message.id));
                  return (
                    <motion.div
                      initial={isOld ? false : initialAnim}
                      animate={animateAnim}
                      transition={transition}
                      layout="position"
                      data-message-id={message.id}
                      className={`relative ${highlightMessageId === message.id ? 'rounded-2xl ring-2 ring-amber-300/80 ring-offset-2 ring-offset-transparent bg-amber-300/10' : ''}`}
                    >
                      {currentMoodObj && message.status === 'sending' && (
                        <motion.div 
                          initial={{ opacity: 1 }}
                          animate={{ opacity: 0 }}
                          transition={{ duration: 1.5, ease: "easeOut" }}
                          className="absolute right-0 bottom-4 pointer-events-none z-50 text-xl"
                        >
                          <motion.span 
                            animate={{ x: [0, -20, 10, -5, 0], y: [0, -60], opacity: [1, 1, 0] }}
                            transition={{ duration: 1.5 }}
                            className="absolute bottom-2 -right-2"
                          >{currentMoodObj.particleEmoji}</motion.span>
                          <motion.span 
                            animate={{ x: [0, 20, -10, 5, 0], y: [0, -80], opacity: [1, 1, 0] }}
                            transition={{ duration: 1.2, delay: 0.1 }}
                            className="absolute bottom-0 right-4"
                          >{currentMoodObj.particleEmoji}</motion.span>
                          <motion.span 
                            animate={{ x: [0, -15, 15, 0], y: [0, -100], opacity: [1, 1, 0] }}
                            transition={{ duration: 1.8, delay: 0.2 }}
                            className="absolute bottom-4 right-8"
                          >{currentMoodObj.particleEmoji}</motion.span>
                        </motion.div>
                      )}
                      
                      <MessageBubble
                        message={message}
                        isConsecutiveTop={isConsecutiveTop}
                        isConsecutiveBottom={isConsecutiveBottom}
                        mood={message.mood}
                        theme={theme}
                        isPinned={pinnedMessageIds.includes(message.id)}
                        onLongPress={() => onLongPress?.(message)}
                        onReactionClick={() => onReactionClick?.(message)}
                        onAcceptChallenge={() => onAcceptChallenge?.(message)}
                        onDeclineChallenge={() => onDeclineChallenge?.(message)}
                        onRematchChallenge={() => onRematchChallenge?.(message)}
                        onVotePoll={onVotePoll}
                        onEndPoll={onEndPoll}
                        onSwipeReply={onReply ? () => onReply(message) : undefined}
                        onDoubleTap={onDoubleTap ? () => onDoubleTap(message) : undefined}
                        tallyText={message.type === 'challenge_result' ? tallyText : undefined}
                        isStarred={starredIds.includes(String(message.id))}
                      />
                    </motion.div>
                  );
                })()}
              </React.Fragment>
            );
          })}

          {isOtherTyping && (
            <motion.div
              key="typing-indicator"
              initial={{ opacity: 0, scale: 0.8, x: -10 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.8, x: -10 }}
              className="flex justify-start mb-4"
              layout="position"
            >
              <div 
                className="px-4 py-3.5 rounded-[18px_18px_18px_4px] bg-white/[0.08] backdrop-blur-[10px] border border-white/[0.06] flex items-center justify-center gap-1 min-w-[60px]"
              >
                <motion.div className="w-1.5 h-1.5 rounded-full bg-white/60" animate={{ y: [0, -3, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: 0 }} />
                <motion.div className="w-1.5 h-1.5 rounded-full bg-white/60" animate={{ y: [0, -3, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: 0.2 }} />
                <motion.div className="w-1.5 h-1.5 rounded-full bg-white/60" animate={{ y: [0, -3, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: 0.4 }} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
    <AnimatePresence>
      {showJump && (
        <motion.button
          key="jump-latest"
          type="button"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          onClick={() => scrollToBottom('smooth')}
          aria-label={unseenBelow > 0 ? `Jump to latest, ${unseenBelow} new` : 'Jump to latest'}
          data-testid="jump-to-latest"
          className="absolute bottom-3 left-1/2 -translate-x-1/2 min-h-[44px] flex items-center gap-1.5 px-4 rounded-full bg-[#0A0A0A]/80 backdrop-blur-md border border-[#00F0FF]/40 text-[13px] font-semibold text-white shadow-[0_0_16px_rgba(0,240,255,0.35)]"
        >
          <ChevronDown size={16} className="text-[#00F0FF]" aria-hidden />
          {unseenBelow > 0 ? `${unseenBelow} new` : 'Jump to latest'}
        </motion.button>
      )}
    </AnimatePresence>
    </div>
  );
}
