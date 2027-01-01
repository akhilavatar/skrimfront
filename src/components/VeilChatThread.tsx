import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ImagePlus } from 'lucide-react';
import { uploadVeilPhoto, deleteVeilPhotoFile } from '../lib/veil/veilPhotos';
import { Eye, EyeOff, MoreVertical, Flame, Trash2, Send, Check, Clock, ChevronLeft } from 'lucide-react';
import { VeilMessageBubble } from './VeilMessageBubble';
import { useVeilChatConnection } from '../lib/veilChatConnection';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { readVeilSettings, saveVeilSettings } from '../lib/veilSettings';
import { startTimer, saveChatTimer, chatChipLabel } from '../lib/veil/round11';

interface VeilChatThreadProps {
  key?: React.Key;
  conversation: {
    id: string;
    contact: string;
    initial: string;
    // Real skrimchat-signaling userId for this Veil conversation's peer,
    // resolved via contactResolution.ts (the same "Add Contact by
    // Username" mapping 1:1 calls/chat already require). Absent for any
    // conversation whose contact was never resolved to a real account —
    // see VeilUnlockedInbox.tsx's handleSendInvite.
    signalingUserId?: string;
    avatar?: string | null;
    /** When this Veil chat started (the invite was accepted). */
    connectedAt?: string;
  };
  onBack: () => void;
  onRemoveContact: (id: string) => void;
  onDestroyAll: (id: string) => void;
}

export function VeilChatThread({ conversation, onBack, onRemoveContact, onDestroyAll }: VeilChatThreadProps) {
  const currentUser = useCurrentUser();
  const myUserId = currentUser?.id || currentUser?.username || "me";
  const { messages, connectionState, ended, sendMessage, markRead, removeMessage, setMessages } = useVeilChatConnection(myUserId, conversation.signalingUserId);
  // Starting values come from Veil settings (this device).
  const [veilPrefs] = useState(() => readVeilSettings().messages);
  const [isCloakMode, setIsCloakMode] = useState(veilPrefs.autoCloakOnEntry);
  // Clock Mode — distinct, NEW feature from the pre-existing Cloak Mode
  // above (which self-obfuscates the CURRENT viewer's own screen). Clock
  // Mode instead hides messages sent WHILE it's active from the OTHER
  // party — see VeilMessageBubble.tsx's clockModeActive doc comment for
  // the exact mechanism and its honest limits.
  const [isClockMode, setIsClockMode] = useState(false);
  const [inputText, setInputText] = useState("");
  const [showContactSheet, setShowContactSheet] = useState(false);
  // Improvements round 11 (VEL-I03): each chat keeps its own timer choice on
  // this phone; a chat with no choice yet starts from the Veil-wide default.
  const [selfDestructTimer, setSelfDestructTimerState] = useState<string | null>(
    () => startTimer(conversation.signalingUserId, veilPrefs.defaultDestructTimer)
  );
  const setSelfDestructTimer = (next: string | null) => {
    setSelfDestructTimerState(next);
    saveChatTimer(conversation.signalingUserId, next);
  };
  const [isTimerSheetOpen, setIsTimerSheetOpen] = useState(false);
  const [globalTimer, setGlobalTimer] = useState<string | null>(null);
  const [showThreadMenu, setShowThreadMenu] = useState(false);
  
  // Cloak Mode extensions
  const [showCloakHeaderMenu, setShowCloakHeaderMenu] = useState(false);
  const [showCloakSettings, setShowCloakSettings] = useState(false);
  const [globalRevealTrigger, setGlobalRevealTrigger] = useState(0);
  const [globalRevealMode, setGlobalRevealMode] = useState<'30s'|'stay'|null>(null);
  const [autoRecloakSettings, setAutoRecloakSettings] = useState(
    veilPrefs.autoRecloakSeconds ? `${veilPrefs.autoRecloakSeconds}s` : 'Never'
  );
  const [autoCloakOnEntry, setAutoCloakOnEntry] = useState(veilPrefs.autoCloakOnEntry);
  const [cloakNewMessages, setCloakNewMessages] = useState(veilPrefs.cloakNewMessages);
  // Cloak settings are saved (for all Veil chats), not just for this visit.
  const chooseAutoRecloak = (opt: string) => {
    setAutoRecloakSettings(opt);
    saveVeilSettings({ messages: { ...readVeilSettings().messages, autoRecloakSeconds: opt === 'Never' ? null : parseInt(opt, 10) } });
  };
  const toggleAutoCloakOnEntry = () => {
    const next = !autoCloakOnEntry;
    setAutoCloakOnEntry(next);
    saveVeilSettings({ messages: { ...readVeilSettings().messages, autoCloakOnEntry: next } });
  };
  const toggleCloakNewMessages = () => {
    const next = !cloakNewMessages;
    setCloakNewMessages(next);
    saveVeilSettings({ messages: { ...readVeilSettings().messages, cloakNewMessages: next } });
  };


  const [contextMenu, setContextMenu] = useState<{ isOpen: boolean; messageId: string | null; y: number; x: number }>({
    isOpen: false, messageId: null, y: 0, x: 0
  });

  const DURATION_MAP: Record<string, number> = {
    '5m': 300,
    '1h': 3600,
    '24h': 86400,
    '7d': 604800
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [showScrollDot, setShowScrollDot] = useState(false);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleScroll = () => {
    if (scrollContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
      const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;
      if (isAtBottom) setShowScrollDot(false);
    }
  };

  const handleSend = async () => {
    if (!inputText.trim()) return;
    if (ended) {
      window.alert('This Veil chat has ended. Send a new Veil invite to talk again.');
      return;
    }
    if (!conversation.signalingUserId) {
      // No real backend identity for this contact — see this component's
      // props doc comment. Surface honestly rather than pretending to send.
      window.alert("This Veil contact isn't linked to a real SkrimChat account yet, so messages can't actually be delivered.");
      return;
    }

    const activeTimer = globalTimer || selfDestructTimer;
    const expiresInSeconds = activeTimer && activeTimer !== 'off' && activeTimer !== 'after_read'
      ? DURATION_MAP[activeTimer]
      : undefined;

    const text = inputText;
    setInputText("");

    // Real E2E encrypted send over the real signaling connection — see
    // veilChatConnection.ts. Appends the sender's own optimistic bubble
    // internally, so no local setMessages call is needed here.
    const sent = await sendMessage(text, { expiresInSeconds, clockModeActive: isClockMode, afterRead: activeTimer === 'after_read' });
    if (!sent && !ended) window.alert("Couldn't send — check your connection and try again.");

    // Auto-scroll logic happens via useEffect
  };

  // Connect & Veil round 6: photos. The photo is encrypted on this phone
  // before upload and follows this chat's disappear timer.
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (ended) { window.alert('This Veil chat has ended. Send a new Veil invite to talk again.'); return; }
    if (!conversation.signalingUserId) return;
    const activeTimer = globalTimer || selfDestructTimer;
    const expiresInSeconds = activeTimer && activeTimer !== 'off' && activeTimer !== 'after_read' ? DURATION_MAP[activeTimer] : undefined;
    setPhotoBusy(true);
    try {
      // "After read" photos are deleted from storage by the sender's phone once read,
      // and by the server after 7 days at most.
      const photo = await uploadVeilPhoto(file, expiresInSeconds ?? null);
      const caption = inputText;
      setInputText('');
      const sent = await sendMessage(caption, { expiresInSeconds, clockModeActive: isClockMode, afterRead: activeTimer === 'after_read', photo });
      if (!sent) { deleteVeilPhotoFile(photo); if (!ended) window.alert("Couldn't send — check your connection and try again."); }
    } catch (err: any) {
      window.alert(err?.message || "Couldn't send the photo. Try again.");
    } finally {
      setPhotoBusy(false);
    }
  };
  /** Removes a message here; if it's my photo, its file is deleted from storage too. */
  const forgetMessage = (id: string | null) => {
    if (!id) return;
    const msg = messages.find(m => m.id === id);
    if (msg?.sender === 'me' && msg.photo) deleteVeilPhotoFile(msg.photo);
    removeMessage(id);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const applyCloak = (text: string) => {
    if (!isCloakMode) return text;
    return text.replace(/[^\s]/g, '█');
  };

  const handleLongPress = (e: React.TouchEvent | React.MouseEvent, messageId: string) => {
    let x = 0;
    let y = 0;
    if ('touches' in e) {
      x = e.touches[0].clientX;
      y = e.touches[0].clientY;
    } else {
      x = e.clientX;
      y = e.clientY;
    }
    setContextMenu({ isOpen: true, messageId, x, y });
  };

  const pressTimerRef = useRef<NodeJS.Timeout | null>(null);

  const startPress = (e: React.TouchEvent | React.MouseEvent, messageId: string) => {
    pressTimerRef.current = setTimeout(() => {
      handleLongPress(e, messageId);
    }, 500);
  };

  const endPress = () => {
    if (pressTimerRef.current) clearTimeout(pressTimerRef.current);
  };

  // Context Menu Actions
  // Connect & Veil round 2: Veil leaves no trace, so there is no Copy, and
  // the chat area blocks selecting, copying, cutting and dragging text out.
  // (A screenshot or another phone's camera can't be stopped on the web.)
  const blockCopy = (e: React.SyntheticEvent) => { e.preventDefault(); };

  const handleReact = (messageId: string, emoji: string) => {
    setMessages(prev => prev.map(m => {
      if (m.id === messageId) {
        const reactions = m.reactions ? { ...m.reactions } : {};
        const currentUsers = reactions[emoji] || [];
        if (currentUsers.includes('me')) {
          reactions[emoji] = currentUsers.filter(u => u !== 'me');
          if (reactions[emoji].length === 0) delete reactions[emoji];
        } else {
          reactions[emoji] = [...currentUsers, 'me'];
        }
        return { ...m, reactions };
      }
      return m;
    }));
    setContextMenu({ ...contextMenu, isOpen: false });
  };

  const deleteMessage = () => {
    forgetMessage(contextMenu.messageId);
    setContextMenu({ ...contextMenu, isOpen: false });
  };

  const [manualDestructId, setManualDestructId] = useState<string | null>(null);

  const confirmManualDestruct = () => {
    if (!manualDestructId) return;
    // Removes it from this phone right away (the other person's copy follows its own timer).
    forgetMessage(manualDestructId);
    setManualDestructId(null);
  };

let cloakPressTimer: NodeJS.Timeout | null = null;
  const startCloakPress = () => {
    cloakPressTimer = setTimeout(() => {
      setShowCloakHeaderMenu(true);
    }, 500);
  };
  const endCloakPress = () => {
    if (cloakPressTimer) clearTimeout(cloakPressTimer);
  };

  return (
    <motion.div 
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="absolute inset-0 z-40 bg-skrim-surface-5 flex flex-col font-sans"
    >
      {/* Background Pattern */}
      <div 
        className="absolute inset-0 pointer-events-none opacity-20"
        style={{
          backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.4) 1px, transparent 1px)',
          backgroundSize: '24px 24px'
        }}
      />

      {/* Header */}
      <div className="h-16 border-b border-[rgba(255,255,255,0.05)] bg-skrim-surface-5/80 backdrop-blur-md flex items-center justify-between px-2 sticky top-0 z-30 pt-safe-top">
        <div className="flex items-center gap-3">
          <button onClick={onBack} aria-label="Back" className="min-w-11 min-h-11 inline-flex items-center justify-center p-2 text-white hover:bg-[rgba(255,255,255,0.05)] rounded-full transition-colors">
            <ChevronLeft size={24} />
          </button>
          
          <button 
            onClick={() => setShowContactSheet(true)}
            className="flex items-center gap-3 px-1 py-1 rounded-full hover:bg-[rgba(255,255,255,0.05)] transition-colors text-left"
          >
            <div className="w-10 h-10 rounded-full bg-[rgba(255,255,255,0.08)] flex items-center justify-center text-white font-medium shrink-0 overflow-hidden">
              {conversation.avatar ? <img src={conversation.avatar} alt="" className="w-full h-full object-cover" /> : conversation.initial}
            </div>
            <div className="flex flex-col">
              <span className="text-white text-base leading-tight">{conversation.contact}</span>
              <span className={`text-xs font-mono tracking-wide mt-0.5 ${isCloakMode ? 'text-neon-purple-2' : isClockMode ? 'text-[#FF9900]' : 'text-skrim-muted'}`}>
                {isCloakMode ? '🔒 Veil · Cloaked' : isClockMode ? '🕐 Veil · Clock Mode' : '🔒 Veil · Encrypted'}
              </span>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setIsClockMode(!isClockMode)}
            title="Clock Mode — only you can see messages sent while it's on"
            aria-label={isClockMode ? 'Turn Clock Mode off' : 'Turn Clock Mode on'}
            className="p-3 text-white hover:bg-[rgba(255,255,255,0.05)] rounded-full transition-colors relative"
          >
            <Clock size={20} className={isClockMode ? "text-[#FF9900] drop-shadow-[0_0_8px_rgba(255,153,0,0.6)]" : "text-skrim-muted"} />
          </button>
          <button
            onClick={() => setIsCloakMode(!isCloakMode)}
            onContextMenu={(e) => { e.preventDefault(); startCloakPress(); }}
            onTouchStart={startCloakPress}
            onTouchEnd={endCloakPress}
            onTouchMove={endCloakPress}
            onMouseDown={startCloakPress}
            onMouseUp={endCloakPress}
            onMouseLeave={endCloakPress}
            aria-label={isCloakMode ? 'Turn cloak off' : 'Turn cloak on'}
            className="p-3 text-white hover:bg-[rgba(255,255,255,0.05)] rounded-full transition-colors relative"
          >
            {isCloakMode ? (
              <Eye size={20} className="text-neon-purple-2 drop-shadow-[0_0_8px_rgba(123,47,247,0.8)]" />
            ) : (
              <EyeOff size={20} className="text-skrim-muted" />
            )}
          </button>
          <button onClick={() => setShowThreadMenu(true)} aria-label="Chat options" className="p-3 text-white hover:bg-[rgba(255,255,255,0.05)] rounded-full transition-colors relative">
            <MoreVertical size={20} />
          </button>
        </div>
      </div>

      {/* Global Timer Banner */}
      <AnimatePresence>
        {globalTimer && globalTimer !== 'off' && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-[#0A0A10] border-b border-[#FF9900]/40 z-20 overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3">
              <div className="flex items-center gap-2">
                <Flame size={14} className="text-[#FF9900]" />
                <div className="flex flex-col">
                  <span className="text-[#FF9900] font-mono text-[11px] tracking-wide">
                    Messages set to vanish
                  </span>
                  <span className="text-white text-[12px] font-medium">
                    after {globalTimer}
                  </span>
                </div>
              </div>
              <button 
                onClick={() => setGlobalTimer(null)}
                className="p-2 text-skrim-muted hover:text-white"
              >
                ✕
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cloak Banner */}
      <AnimatePresence>
        {isCloakMode && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-[rgba(20,20,25,0.95)] border-b border-neon-purple-2/40 backdrop-blur-md z-20 overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3">
              <div className="flex flex-col">
                <span className="text-white font-mono text-xs flex items-center gap-2">
                  <Eye size={12} className="text-neon-purple-2" /> Cloak Mode ON
                </span>
                <span className="text-skrim-muted text-[10px] uppercase tracking-widest mt-1">Messages hidden from view</span>
              </div>
              <button 
                onClick={() => setIsCloakMode(false)}
                className="px-3 py-1.5 rounded bg-[rgba(255,255,255,0.1)] text-white text-xs font-bold uppercase tracking-wider"
              >
                OFF
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Clock Mode Banner */}
      <AnimatePresence>
        {isClockMode && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-[rgba(20,20,25,0.95)] border-b border-[#FF9900]/40 backdrop-blur-md z-20 overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3">
              <div className="flex flex-col">
                <span className="text-white font-mono text-xs flex items-center gap-2">
                  <Clock size={12} className="text-[#FF9900]" /> Clock Mode ON
                </span>
                <span className="text-skrim-muted text-[10px] uppercase tracking-widest mt-1">
                  Only you can see messages you send now
                </span>
              </div>
              <button
                onClick={() => setIsClockMode(false)}
                className="px-3 py-1.5 rounded bg-[rgba(255,255,255,0.1)] text-white text-xs font-bold uppercase tracking-wider"
              >
                OFF
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* No real backend identity yet */}
      {ended && (
        <div className="bg-[rgba(255,59,59,0.08)] border-b border-[#FF3B3B]/30 px-4 py-2.5 z-20">
          <span className="text-[#FF3B3B] text-[11px] font-mono">This Veil chat has ended. Send a new Veil invite to talk again.</span>
        </div>
      )}
      {!conversation.signalingUserId && (
        <div className="bg-[rgba(255,59,59,0.08)] border-b border-[#FF3B3B]/30 px-4 py-2.5 z-20">
          <span className="text-[#FF3B3B] text-[11px] font-mono">
            ⚠ Not linked to a real account — messages can't be delivered.
          </span>
        </div>
      )}

      {/* Chat Area */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        onCopy={blockCopy}
        onCut={blockCopy}
        onDragStart={blockCopy}
        data-testid="veil-no-copy"
        className="flex-1 overflow-y-auto w-full px-4 py-6 flex flex-col gap-4 relative z-10 select-none"
        style={{ WebkitUserSelect: 'none', WebkitTouchCallout: 'none' } as React.CSSProperties}
      >
        <div className="w-full flex justify-center mb-4">
          <div className="bg-[rgba(255,255,255,0.05)] px-4 py-1.5 rounded-full text-skrim-muted text-[11px] font-mono tracking-widest uppercase">
            Today
          </div>
        </div>

        {messages.map(msg => (
          <VeilMessageBubble 
            key={msg.id}
            message={msg}
            isCloakMode={isCloakMode || (cloakNewMessages && msg.sender === 'them')}
            globalRevealTrigger={globalRevealTrigger}
            globalRevealMode={globalRevealMode}
            autoRecloakSettings={autoRecloakSettings}
            onLongPress={handleLongPress}
            onBurnComplete={(id) => forgetMessage(id)}
            onRead={(id) => { void markRead(id); }}
          />
        ))}
        {isCloakMode && messages.length > 0 && (
          <div className="flex justify-center mt-2 mb-4">
            <motion.span 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-skrim-muted text-xs"
            >
              👁 Tap any message to reveal
            </motion.span>
          </div>
        )}
        <div ref={messagesEndRef} className="h-2" />
      </div>

      {/* Input Bar */}
      <div className="w-full bg-skrim-surface-5/95 backdrop-blur-md border-t border-[rgba(255,255,255,0.08)] pb-safe-bottom z-20">
        {/* Improvements round 11 (VEL-I03): one plain chip says what this
            chat is set to; tapping it opens the big settings sheet. */}
        <div className="px-4 pt-2">
          <button
            onClick={() => setIsTimerSheetOpen(true)}
            className="min-h-9 px-3 rounded-full border border-[rgba(255,255,255,0.1)] bg-[rgba(255,255,255,0.04)] text-[12px] font-mono text-skrim-muted hover:text-white flex items-center gap-1.5"
            aria-label={`Chat settings: ${chatChipLabel(globalTimer || selfDestructTimer, isCloakMode)}`}
          >
            <Clock size={12} /> {chatChipLabel(globalTimer || selfDestructTimer, isCloakMode)}
          </button>
        </div>
        <div className="flex justify-between items-end gap-3 px-4 py-3 min-h-[60px] max-h-[160px]">
          <button 
            onClick={() => setIsTimerSheetOpen(true)}
            aria-label="Self-destruct timer"
            className={`px-2.5 py-1.5 h-10 rounded-xl transition-all self-end shrink-0 mb-1 flex items-center justify-center gap-1 border
              ${selfDestructTimer 
                ? 'bg-[#FF9900]/10 border-[#FF9900]/30 text-[#FF9900] shadow-[0_0_15px_rgba(255,153,0,0.15)]' 
                : 'bg-[rgba(255,255,255,0.03)] border-[rgba(255,255,255,0.05)] text-skrim-muted hover:bg-[rgba(255,255,255,0.08)] hover:text-white'}`}
          >
            <Flame size={18} className={selfDestructTimer ? "drop-shadow-[0_0_5px_rgba(255,153,0,0.8)]" : ""} />
             {selfDestructTimer && selfDestructTimer !== 'after_read' && selfDestructTimer !== 'off' && (
               <span className="text-[11px] font-bold tracking-wide ml-0.5">{selfDestructTimer}</span>
             )}
          </button>
          
          <button
            onClick={() => photoInputRef.current?.click()}
            aria-label="Send a photo"
            disabled={photoBusy}
            className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center self-end mb-1 bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.05)] text-skrim-muted hover:text-white disabled:opacity-50"
          >
            <ImagePlus size={18} className={photoBusy ? 'animate-pulse' : ''} />
          </button>
          <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={handlePickPhoto} aria-hidden tabIndex={-1} />

          <div className="flex-1 bg-[rgba(255,255,255,0.04)] rounded-xl border border-[rgba(255,255,255,0.05)] overflow-hidden">
            <textarea
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Type a Veil message..."
              className="w-full bg-transparent text-white font-mono text-sm px-4 py-3 max-h-[120px] resize-none focus:outline-none placeholder:text-skrim-muted no-scrollbar"
              rows={1}
              style={{
                height: "auto",
                minHeight: "44px"
              }}
              onInput={e => {
                const target = e.target as HTMLTextAreaElement;
                target.style.height = "auto";
                target.style.height = `${Math.min(target.scrollHeight, 120)}px`;
              }}
            />
          </div>

          <button 
            onClick={handleSend}
            aria-label="Send"
            disabled={!inputText.trim()}
            className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center transition-all self-end mb-1
              ${inputText.trim() 
                ? 'bg-neon-purple-2/20 border border-neon-purple-2/50 text-[#b382fc] shadow-[0_0_15px_rgba(123,47,247,0.3)]' 
                : 'bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.02)] text-skrim-muted cursor-not-allowed'
              }`}
          >
            <Send size={16} className={inputText.trim() ? "translate-x-[-1px] translate-y-[1px] rotate-45" : ""} />
          </button>
        </div>
      </div>

      {/* Timer Sheet */}
      <AnimatePresence>
        {isTimerSheetOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 z-[60] bg-black/60 backdrop-blur-sm"
              onClick={() => setIsTimerSheetOpen(false)}
            />
            <motion.div 
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="sheet-panel w-full absolute bottom-0 left-0 right-0 z-[70] bg-[#0A0A10] border-t border-[rgba(255,255,255,0.08)] rounded-t-3xl p-5 pb-auto pt-5"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="text-white font-mono text-[11px] tracking-widest uppercase">This chat</span>
                <button onClick={() => setIsTimerSheetOpen(false)} className="p-2 text-skrim-muted hover:text-white bg-[rgba(255,255,255,0.05)] rounded-full mr-[-8px]">
                  ×
                </button>
              </div>
              
              <p className="text-skrim-muted text-sm mb-5">Set how long your messages in this chat last. This chat remembers your choice on this phone.</p>

              <button
                onClick={() => setIsCloakMode(!isCloakMode)}
                className="w-full mb-4 flex items-center justify-between gap-4 px-4 py-3.5 min-h-12 rounded-xl border border-[rgba(255,255,255,0.08)] bg-[rgba(255,255,255,0.03)] text-left"
                role="switch"
                aria-checked={isCloakMode}
              >
                <span className="text-[15px] text-white">Cloak (hide messages until you tap them)</span>
                <span className={`w-11 h-6 rounded-full relative transition-colors ${isCloakMode ? 'bg-neon-purple-2' : 'bg-white/15'}`}>
                  <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${isCloakMode ? 'left-[22px]' : 'left-0.5'}`} />
                </span>
              </button>

              <div className="flex flex-col gap-2.5 mb-6">
                {[
                  { id: 'off', label: 'No timer (default)', icon: '○' },
                  { id: 'after_read', label: 'After read (5 seconds after they open it)', icon: '🔥', disabled: false },
                  { id: '5m', label: '5 minutes', icon: '⏱' },
                  { id: '1h', label: '1 hour', icon: '⏱' },
                  { id: '24h', label: '24 hours', icon: '⏱' },
                  { id: '7d', label: '7 days', icon: '📅' }
                ].map(opt => {
                  const isSelected = (selfDestructTimer || 'off') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      disabled={opt.disabled}
                      onClick={() => !opt.disabled && setSelfDestructTimer(opt.id === 'off' ? null : opt.id)}
                      className={`flex items-center gap-4 px-4 py-3.5 rounded-xl border transition-all text-left
                        ${opt.disabled ? 'opacity-40 cursor-not-allowed' : ''}
                        ${isSelected
                          ? 'bg-[rgba(123,47,247,0.1)] border-neon-purple-2/50 border-l-[3px] border-l-neon-purple-2'
                          : 'bg-[rgba(255,255,255,0.03)] border-[rgba(255,255,255,0.05)] hover:bg-[rgba(255,255,255,0.06)]'
                        }
                      `}
                    >
                      <div className={`w-5 flex justify-center text-lg ${isSelected ? 'text-neon-purple-2' : 'text-skrim-muted'}`}>
                        {isSelected ? '●' : opt.icon}
                      </div>
                      <span className={`flex-1 text-[15px] ${isSelected ? 'text-white font-medium' : 'text-skrim-muted'}`}>
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="pb-safe-bottom">
                 <button 
                   onClick={() => setIsTimerSheetOpen(false)}
                   className="w-full py-4 rounded-xl flex items-center justify-center font-bold tracking-wide text-white bg-neon-purple-2 hover:bg-[#6c26de] shadow-[0_0_20px_rgba(123,47,247,0.4)]"
                 >
                   Done
                 </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Context Menu Overlay */}
      <AnimatePresence>
        {contextMenu.isOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 bg-black/40"
            onClick={() => setContextMenu({ ...contextMenu, isOpen: false })}
          >
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="absolute bg-[rgba(20,20,30,0.95)] border border-[rgba(255,255,255,0.1)] backdrop-blur-xl rounded-2xl overflow-hidden shadow-2xl flex flex-col"
              style={{ 
                left: Math.min(contextMenu.x, window.innerWidth - 200), 
                top: Math.max(contextMenu.y - 60, 60) 
              }}
              onClick={e => e.stopPropagation()}
            >
              {/* Emoji Reaction Row */}
              <div className="flex border-b border-[rgba(255,255,255,0.05)]">
                {['❤️', '😂', '😮', '😢', '😤', '👑', '⚡'].map(emoji => (
                  <button
                    key={emoji}
                    className="px-3 py-2.5 text-lg hover:scale-125 transition-transform origin-bottom hover:bg-[rgba(255,255,255,0.05)]"
                    onClick={() => handleReact(contextMenu.messageId, emoji)}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <div className="flex">
              <button 
                aria-label="Destroy now"
                onClick={() => {
                  setManualDestructId(contextMenu.messageId);
                  setContextMenu({ ...contextMenu, isOpen: false });
                }} 
                className="px-5 py-3 text-[#FF9900] flex items-center justify-center hover:bg-[rgba(255,255,255,0.05)] border-r border-[rgba(255,255,255,0.05)]"
              >
                <Flame size={16} />
              </button>
              <button aria-label="Delete" onClick={deleteMessage} className="px-5 py-3 text-[#FF3B3B] flex items-center justify-center hover:bg-[rgba(255,59,59,0.1)]">
                <Trash2 size={16} />
              </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Manual Destruct Confirmation Dialog */}
      <AnimatePresence>
        {manualDestructId && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-center justify-center px-4"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[#0A0A10] border border-[rgba(255,255,255,0.08)] rounded-2xl p-6 w-full max-w-[320px] shadow-2xl"
            >
              <div className="flex items-center gap-3 mb-4 text-[#FF9900]">
                <Flame size={24} />
                <h3 className="text-lg font-medium text-white">Destroy Message</h3>
              </div>
              <p className="text-skrim-muted text-[15px] mb-6 leading-relaxed">
                Remove this message from this phone now? The other person's copy is not removed. Cannot be undone.
              </p>
              <div className="flex gap-3">
                <button 
                  onClick={() => setManualDestructId(null)}
                  className="flex-1 py-3 rounded-xl border border-[rgba(255,255,255,0.1)] text-white hover:bg-[rgba(255,255,255,0.05)] font-medium"
                >
                  Cancel
                </button>
                <button 
                  onClick={confirmManualDestruct}
                  className="flex-1 py-3 rounded-xl bg-[#FF9900] text-white hover:bg-[#e68a00] font-medium shadow-[0_0_15px_rgba(255,153,0,0.3)] flex items-center justify-center gap-2"
                >
                  <Flame size={16} /> Destroy
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Contact Sheet */}
      <AnimatePresence>
        {showContactSheet && (
          <>
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 z-[60] bg-black/60 backdrop-blur-sm"
              onClick={() => setShowContactSheet(false)}
            />
            <motion.div 
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="sheet-panel w-full absolute bottom-0 left-0 right-0 z-[70] bg-[#0c0c16] border-t border-[rgba(255,255,255,0.08)] rounded-t-3xl p-6 pb-auto pt-6"
            >
              <div className="flex flex-col items-center mb-8">
                <div className="w-20 h-20 rounded-full bg-[rgba(255,255,255,0.05)] flex items-center justify-center text-white text-3xl mb-4 font-light">
                  {conversation.initial}
                </div>
                <h2 className="text-xl font-normal text-white">{conversation.contact}</h2>
                <span className="text-skrim-muted font-mono text-xs mt-2 uppercase tracking-widest">
                  {conversation.connectedAt
                    ? `Veil chat since ${new Date(conversation.connectedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`
                    : 'Veil chat'}
                </span>
              </div>
              
              <div className="flex flex-col gap-2 pb-safe-bottom">
                 <button 
                   onClick={() => {
                     setShowContactSheet(false);
                     setTimeout(() => {
                       if (!window.confirm('Remove all messages in this Veil chat from this phone? The other person keeps their copy. This cannot be undone.')) return;
                       setMessages([]);
                       onDestroyAll(conversation.id);
                     }, 300);
                   }}
                   className="w-full py-4 rounded-xl flex items-center justify-center gap-2 text-[#FF3B3B] bg-[rgba(255,59,59,0.1)] font-mono text-sm uppercase tracking-wide border border-[rgba(255,59,59,0.2)]"
                 >
                   <Flame size={16} /> Destroy Chat
                 </button>
                 <button 
                   onClick={() => {
                     setShowContactSheet(false);
                     setTimeout(() => {
                       if (!window.confirm(`Remove ${conversation.contact} from Veil? This ends the Veil chat for both of you.`)) return;
                       onRemoveContact(conversation.id);
                     }, 300);
                   }}
                   className="w-full py-4 rounded-xl flex items-center justify-center gap-2 text-skrim-muted bg-[rgba(255,255,255,0.05)] font-mono text-sm uppercase tracking-wide border border-[rgba(255,255,255,0.05)]"
                 >
                   <Trash2 size={16} /> Remove from Veil
                 </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Thread Menu Sheet */}
      <AnimatePresence>
        {showThreadMenu && (
          <>
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 z-[60] bg-black/60 backdrop-blur-sm"
              onClick={() => setShowThreadMenu(false)}
            />
            <motion.div 
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="sheet-panel w-full absolute bottom-0 left-0 right-0 z-[70] bg-[#0A0A10] border-t border-[rgba(255,255,255,0.08)] rounded-t-3xl p-5 pb-auto pt-5"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="text-white font-mono text-[11px] tracking-widest uppercase flex items-center gap-2"><Flame size={14} className="text-[#FF9900]" /> Default timer for this chat</span>
                <button onClick={() => setShowThreadMenu(false)} className="p-2 text-skrim-muted hover:text-white bg-[rgba(255,255,255,0.05)] rounded-full mr-[-8px]">
                  ×
                </button>
              </div>
              
              <p className="text-skrim-muted text-sm mb-5">All messages will auto-destruct</p>
              
              <div className="flex flex-col gap-2.5 mb-6 pb-safe-bottom">
                {[
                  { id: 'off', label: 'Off', icon: '○' },
                  { id: 'after_read', label: 'After read (5 seconds after they open it)', icon: '🔥', disabled: false },
                  { id: '5m', label: '5 minutes', icon: '⏱' },
                  { id: '24h', label: '24 hours', icon: '⏱' },
                  { id: '7d', label: '7 days', icon: '📅' }
                ].map(opt => {
                  const isSelected = (globalTimer || 'off') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      disabled={opt.disabled}
                      onClick={() => {
                        if (opt.disabled) return;
                        setGlobalTimer(opt.id === 'off' ? null : opt.id);
                        setShowThreadMenu(false);
                      }}
                      className={`flex items-center gap-4 px-4 py-3.5 rounded-xl border border-transparent hover:bg-[rgba(255,255,255,0.03)] text-left ${opt.disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
                    >
                      <div className={`w-5 flex justify-center text-lg ${isSelected ? 'text-[#FF9900]' : 'text-skrim-muted'}`}>
                        {isSelected ? '●' : opt.icon}
                      </div>
                      <span className={`flex-1 text-[15px] ${isSelected ? 'text-white font-medium' : 'text-skrim-muted'}`}>
                        {opt.label}
                      </span>
                      {isSelected && <Check size={16} className="text-[#FF9900]" />}
                    </button>
                  );
                })}
                <div className="h-[1px] bg-white/10 my-2" />
                <button
                  onClick={() => {
                    setShowThreadMenu(false);
                    setShowCloakSettings(true);
                  }}
                  className="flex items-center gap-4 px-4 py-3.5 rounded-xl border border-transparent hover:bg-[rgba(255,255,255,0.03)] text-left text-white"
                >
                  <Eye size={20} className="text-neon-purple-2" />
                  <span className="flex-1 text-[15px] font-medium">Cloak Settings</span>
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Cloak Header Menu (Long Press Eye) */}
      <AnimatePresence>
        {showCloakHeaderMenu && (
          <>
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 z-[60] bg-black/60 backdrop-blur-sm"
              onClick={() => setShowCloakHeaderMenu(false)}
            />
            <motion.div 
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="sheet-panel w-full absolute bottom-0 left-0 right-0 z-[70] bg-[#0A0A10] border-t border-[rgba(255,255,255,0.08)] rounded-t-3xl p-5 pb-auto pt-5"
            >
              <div className="flex flex-col gap-2 pb-safe-bottom">
                 <button 
                   onClick={() => {
                     setGlobalRevealMode('30s');
                     setGlobalRevealTrigger(Date.now());
                     setShowCloakHeaderMenu(false);
                   }}
                   className="w-full py-4 rounded-xl flex items-center justify-start px-6 gap-3 text-white bg-[rgba(255,255,255,0.05)] font-medium text-[15px]"
                 >
                   <Eye size={18} className="text-neon-purple-2" /> Reveal all for 30s
                 </button>
                 <button 
                   onClick={() => {
                     setGlobalRevealMode('stay');
                     setGlobalRevealTrigger(Date.now());
                     setShowCloakHeaderMenu(false);
                   }}
                   className="w-full py-4 rounded-xl flex items-center justify-start px-6 gap-3 text-white bg-[rgba(255,255,255,0.05)] font-medium text-[15px]"
                 >
                   <Eye size={18} className="text-neon-purple-2" /> Reveal all — stay
                 </button>
                 <button 
                   onClick={() => {
                     setIsCloakMode(false);
                     setShowCloakHeaderMenu(false);
                   }}
                   className="w-full py-4 rounded-xl flex items-center justify-start px-6 gap-3 text-[#FF3B3B] bg-[rgba(255,59,59,0.1)] font-medium text-[15px] mt-2"
                 >
                   <EyeOff size={18} /> Turn cloak off
                 </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Cloak Settings Menu */}
      <AnimatePresence>
        {showCloakSettings && (
          <>
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 z-[60] bg-black/60 backdrop-blur-sm"
              onClick={() => setShowCloakSettings(false)}
            />
            <motion.div 
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="sheet-panel w-full absolute bottom-0 left-0 right-0 z-[70] bg-[#0A0A10] border-t border-[rgba(255,255,255,0.08)] rounded-t-3xl p-5 pb-auto pt-5 max-h-[85vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-6">
                <span className="text-white font-mono text-[11px] tracking-widest uppercase">Cloak Mode Settings</span>
                <button onClick={() => setShowCloakSettings(false)} className="p-2 text-skrim-muted hover:text-white bg-[rgba(255,255,255,0.05)] rounded-full mr-[-8px]">
                  ×
                </button>
              </div>
              
              <div className="mb-6">
                <p className="text-white text-[15px] font-medium mb-3">Auto-recloak timer</p>
                <div className="flex flex-col gap-2">
                  {['5s', '10s', '30s', 'Never'].map(opt => (
                    <button
                      key={opt}
                      onClick={() => chooseAutoRecloak(opt)}
                      className="flex items-center gap-3 px-3 py-2 text-left"
                    >
                      <div className={`w-5 flex justify-center text-lg ${autoRecloakSettings === opt ? 'text-neon-purple-2' : 'text-skrim-muted'}`}>
                        {autoRecloakSettings === opt ? '●' : '○'}
                      </div>
                      <span className={`text-[15px] ${autoRecloakSettings === opt ? 'text-white' : 'text-skrim-muted'}`}>
                        {opt === '10s' ? '10 seconds (default)' : opt === 'Never' ? 'Never auto-recloak' : `${opt.replace('s', ' seconds')}`}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-[1px] bg-white/10 my-4" />

              <div className="mb-6 px-1 flex justify-between items-start">
                <div className="flex flex-col pr-4">
                  <span className="text-white text-[15px] font-medium mb-1">Auto-cloak on entry</span>
                  <span className="text-skrim-muted text-[13px] leading-relaxed">
                    Cloak mode turns on each time you open a Veil chat (all Veil chats)
                  </span>
                </div>
                <button
                  onClick={toggleAutoCloakOnEntry}
                  className={`w-12 h-6 rounded-full relative shrink-0 transition-colors ${autoCloakOnEntry ? 'bg-neon-purple-2' : 'bg-[rgba(255,255,255,0.1)]'}`}
                >
                  <motion.div 
                    animate={{ x: autoCloakOnEntry ? 24 : 2 }}
                    className="w-5 h-5 bg-white rounded-full absolute top-[2px]"
                  />
                </button>
              </div>

              <div className="h-[1px] bg-white/10 my-4" />

              <div className="mb-6 px-1 flex justify-between items-start pb-safe-bottom">
                <div className="flex flex-col pr-4">
                  <span className="text-white text-[15px] font-medium mb-1">Cloak new messages</span>
                  <span className="text-skrim-muted text-[13px] leading-relaxed">
                    Incoming messages arrive cloaked even when cloak mode is off (all Veil chats)
                  </span>
                </div>
                <button
                  onClick={toggleCloakNewMessages}
                  className={`w-12 h-6 rounded-full relative shrink-0 transition-colors ${cloakNewMessages ? 'bg-neon-purple-2' : 'bg-[rgba(255,255,255,0.1)]'}`}
                >
                  <motion.div 
                    animate={{ x: cloakNewMessages ? 24 : 2 }}
                    className="w-5 h-5 bg-white rounded-full absolute top-[2px]"
                  />
                </button>
              </div>

            </motion.div>
          </>
        )}
      </AnimatePresence>

    </motion.div>
  );
}
