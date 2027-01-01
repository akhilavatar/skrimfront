import React, { useEffect, useState } from 'react';
import { UserAvatar } from './ui/UserAvatar';
import { Video, Phone, MoreVertical, Flame, Pin, Palette, Settings, Lock, Unlock, Eye, EyeOff, ChevronLeft, ShieldCheck, ShieldAlert } from 'lucide-react';
import { IconButton } from "./ui/IconButton";
import { BackIcon, CloseIcon } from "./ui/icons";
import { motion, AnimatePresence } from 'motion/react';
import { Theme, Mood } from '../types';
import { BondData } from '../lib/bondEngine';
import { BondIcon } from './BondIcon';
import { isStreakAtRisk, streakLeftLabel } from '../lib/chat/streakRisk';
import { topStreakBadge } from '../lib/chat/streakBadges';
import { CHAT_MOODS } from '../constants/moods';

/** Fired when another sheet opens in the chat, so the ⋮ menu doesn't stay open behind it. */
export const CLOSE_CHAT_MENUS_EVENT = 'skrimchat:close-chat-menus';

interface Props {
  name: string;
  avatar: string;
  isOnline: boolean;
  isTyping: boolean;
  currentMood?: Mood;
  onThemeSelectClick: () => void;
  onBack: () => void;
  bond?: BondData;
  onBondClick?: () => void;
  onReactToMood?: (emoji: string) => void;
  isGroup?: boolean;
  /** Low round 3 (CON-B122): e.g. "5 members" under a group's name. */
  subtitle?: string;
  pinnedText?: string;
  pinnedCount?: number;
  onPinnedBannerClick?: () => void;
  onGroupSettingsClick?: () => void;
  onProfileClick?: () => void;
  onVoiceCall?: () => void;
  onVideoCall?: () => void;
  isChatLocked?: boolean;
  onToggleChatLock?: () => void;
  readReceiptsEnabled?: boolean;
  onToggleReadReceipts?: () => void;
  /** Round 1 (CON-I06): more chat actions shown at the top of the ⋮ menu. */
  extraMenuItems?: ChatMenuItem[];
  /** Safety numbers round 2: a shield by the name when the security code was checked, amber when it changed since. */
  securityState?: 'unverified' | 'verified' | 'changed';
  /** Label for that shield (translated by the caller). */
  securityLabel?: string;
  onSecurityClick?: () => void;
}

export interface ChatMenuItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
  /** Small grey text on the right, e.g. "On" or "8h". */
  hint?: string;
}

export function ChatHeader({
  name,
  avatar,
  isOnline,
  isTyping,
  currentMood,
  onThemeSelectClick,
  onBack,
  bond,
  onBondClick,
  onReactToMood,
  isGroup,
  subtitle,
  pinnedText,
  pinnedCount,
  onPinnedBannerClick,
  securityState,
  securityLabel,
  onSecurityClick,
  onGroupSettingsClick,
  onProfileClick,
  onVoiceCall,
  onVideoCall,
  isChatLocked,
  onToggleChatLock,
  readReceiptsEnabled,
  onToggleReadReceipts,
  extraMenuItems
}: Props) {
  const [showMenu, setShowMenu] = useState(false);
  const [showMoodReactions, setShowMoodReactions] = useState(false);

  // CON-B115: close the ⋮ menu on Escape and whenever another sheet opens
  // (outside taps are caught by the backdrop below).
  useEffect(() => {
    if (!showMenu) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setShowMenu(false); };
    const onOtherSheet = () => setShowMenu(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener(CLOSE_CHAT_MENUS_EVENT, onOtherSheet);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener(CLOSE_CHAT_MENUS_EVENT, onOtherSheet);
    };
  }, [showMenu]);

  const moodObj = currentMood ? CHAT_MOODS.find(m => m.id === currentMood) : null;

  return (
    <div className="relative z-50">
      {/* Pinned Message Banner */}
      <AnimatePresence>
        {pinnedText && (
          <motion.button
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            onClick={onPinnedBannerClick}
            className="w-full flex items-center gap-2 px-4 py-2 bg-[rgba(176,38,255,0.12)] border-b border-purple-500/20 text-left"
          >
            <Pin size={12} className="text-purple-400 shrink-0" />
            <span className="text-purple-300 text-[11px] font-semibold shrink-0">Pinned</span>
            {pinnedCount && pinnedCount > 1 && (
              <span className="text-purple-400/60 text-[10px] font-bold shrink-0">{pinnedCount}</span>
            )}
            <span className="text-white/60 text-[12px] truncate">{pinnedText}</span>
          </motion.button>
        )}
      </AnimatePresence>
      <header className="flex items-center justify-between px-4 py-3 bg-[rgba(10,10,18,0.95)] backdrop-blur-md border-b border-white/5 relative z-50">
        <div className="flex items-center gap-2 min-w-0">
          {/* Improvement round 5 (VIS-I01): the shared icon button. */}
          <IconButton icon={BackIcon} label="Back" variant="plain" onClick={onBack} className="-ml-2" iconClassName="w-6 h-6" />
          
          <div 
            className={`flex items-center gap-3 min-w-0 rounded-xl ${onProfileClick ? 'cursor-pointer hover:opacity-85 transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-neon-purple' : ''}`}
            // Medium round 13 (SYS-B12): the name works as a real button for
            // keyboards and screen readers, not just a tappable box.
            {...(onProfileClick ? { role: 'button', tabIndex: 0, 'aria-label': isGroup ? `Open group info for ${name}` : `Open ${name}'s profile`, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onProfileClick(); } } } : {})}
            onClick={() => {
              if (onProfileClick) {
                onProfileClick();
              }
            }}
          >
            <div
              className="rounded-full p-[2px] shrink-0"
              style={
                moodObj
                  ? { background: `conic-gradient(${moodObj.bubbleGradient[0]}, ${moodObj.bubbleGradient[1]}, ${moodObj.bubbleGradient[0]})` }
                  : { background: 'rgba(255,255,255,0.1)' }
              }
            >
              <UserAvatar src={avatar} name={name} size={36} className="border-2 border-[rgba(10,10,18,0.95)] block" />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                {/* Low round 2 (CON-B36): the name stays on one line and ends with … when long. */}
                <span className="font-bold text-white text-[16px] leading-tight flex items-center gap-1 min-w-0">
                  <span className="truncate max-w-[40vw] sm:max-w-[280px]" title={name}>{name}</span>
                  {!isGroup && (securityState === 'verified' || securityState === 'changed') && (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onSecurityClick?.(); }}
                      onKeyDown={(e) => e.stopPropagation()}
                      aria-label={securityLabel}
                      title={securityLabel}
                      data-testid="chat-security-badge"
                      className="shrink-0 p-0.5 rounded-full hover:bg-white/10"
                    >
                      {securityState === 'verified'
                        ? <ShieldCheck size={15} className="text-[#2EE59D]" aria-hidden />
                        : <ShieldAlert size={15} className="text-[#FFB800]" aria-hidden />}
                    </button>
                  )}
                  {moodObj && (
                    <div className="relative">
                      <button 
                        onClick={() => setShowMoodReactions(!showMoodReactions)}
                        className="text-sm bg-white/10 hover:bg-white/20 px-1.5 py-0.5 rounded-md transition-colors"
                      >
                        {moodObj.emoji}
                      </button>
                      <AnimatePresence>
                        {showMoodReactions && (
                          <>
                            <div className="fixed inset-0 z-40" onClick={() => setShowMoodReactions(false)} />
                            <motion.div 
                              initial={{ opacity: 0, scale: 0.9, y: 5 }}
                              animate={{ opacity: 1, scale: 1, y: 0 }}
                              exit={{ opacity: 0, scale: 0.9, y: 5 }}
                              className="absolute top-full left-0 mt-2 bg-skrim-surface-2 border border-white/10 rounded-2xl shadow-xl flex flex-col p-1 z-50 whitespace-nowrap min-w-[150px]"
                            >
                              {[
                                { e: '🤝', l: 'Same' },
                                { e: '😂', l: 'No way' },
                                { e: '💜', l: 'Sending love' },
                                { e: '👀', l: 'Why??' }
                              ].map(reaction => (
                                <button 
                                  key={reaction.l}
                                  onClick={() => {
                                    onReactToMood?.(reaction.e);
                                    setShowMoodReactions(false);
                                  }}
                                  className="text-white text-sm hover:bg-white/10 px-3 py-2 rounded-xl text-left flex items-center gap-2"
                                >
                                  <span className="text-lg">{reaction.e}</span> {reaction.l}
                                </button>
                              ))}
                            </motion.div>
                          </>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </span>
              </div>
              <div className="text-[12px] leading-tight h-[15px]">
                {isTyping ? (
                  <span className="text-neon-purple flex items-center gap-1">
                    Typing
                    <motion.span
                      animate={{ opacity: [0, 1, 0] }}
                      transition={{ duration: 1.5, repeat: Infinity, times: [0, 0.5, 1] }}
                    >
                      ...
                    </motion.span>
                  </span>
                ) : moodObj ? (
                  <span className="text-white/80 flex items-center gap-1" style={{ color: moodObj.bubbleGradient[0] }}>
                    {moodObj.emoji} Feeling {moodObj.label}
                  </span>
                ) : isOnline ? (
                  <span className="text-green-400" data-testid="chat-online">Online now</span>
                ) : subtitle ? (
                  <span className="text-white/55" data-testid="chat-subtitle">{subtitle}</span>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {/* Medium round 13 (CON-B68): 44 px buttons, spaced so video and voice aren't mis-tapped. */}
        <div className="flex items-center gap-1.5 shrink-0">
          {bond && bond.count > 0 && (
            (() => {
              // CON-I18: an at-risk streak glows amber and says how long is left.
              const risk = isStreakAtRisk(bond);
              const left = risk ? streakLeftLabel() : '';
              return (
                <button
                  onClick={onBondClick}
                  aria-label={`Chat streak: ${bond.count} ${bond.count === 1 ? 'day' : 'days'}${risk ? `, ends in ${left.replace(' left', '')}` : ''}`}
                  title={risk ? 'Streak ends at midnight' : 'Chat streak'}
                  data-testid={risk ? 'streak-chip-at-risk' : 'streak-chip'}
                  className={`min-h-[44px] flex items-center gap-1 px-2.5 rounded-full border transition-colors ${risk ? 'bg-amber-500/15 border-amber-400/70 animate-pulse shadow-[0_0_12px_rgba(251,191,36,0.45)]' : 'bg-white/5 border-orange-500/30 hover:bg-white/10'}`}
                >
                  <BondIcon flow={bond} />
                  {/* Connect & Veil round 7: the top streak badge this chat has earned. */}
                  {topStreakBadge(bond.bestBond) && <span className="text-[13px]" aria-hidden data-testid="streak-chip-badge">{topStreakBadge(bond.bestBond)!.emoji}</span>}
                  {risk && <span className="text-amber-300 text-[11px] font-bold whitespace-nowrap">{left}</span>}
                </button>
              );
            })()
          )}
          
          <button 
            onClick={onVideoCall}
            aria-label="Video call"
            className="w-11 h-11 flex items-center justify-center rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors"
            title="Video Call"
          >
            <Video size={20} />
          </button>
          <button 
            onClick={onVoiceCall}
            aria-label="Voice call"
            className="w-11 h-11 flex items-center justify-center rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors"
            title="Voice Call"
          >
            <Phone size={20} />
          </button>
          
          <div className="relative">
            <button 
              className="w-11 h-11 flex items-center justify-center rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors"
              onClick={() => setShowMenu(!showMenu)}
              aria-label="Chat options"
            >
              <MoreVertical size={20} />
            </button>
            
            <AnimatePresence>
              {showMenu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowMenu(false)} />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 10 }}
                    className="absolute right-0 top-full mt-2 w-60 max-h-[70vh] overflow-y-auto bg-skrim-surface-2 border border-white/10 rounded-xl shadow-2xl z-50 origin-top-right p-1.5"
                    role="menu"
                  >
                    {extraMenuItems?.map((item, i) => (
                      <React.Fragment key={item.id}>
                        {item.danger && i > 0 && !extraMenuItems[i - 1].danger && <div className="h-px bg-white/10 my-1" aria-hidden />}
                        <button
                          role="menuitem"
                          data-testid={`chat-menu-${item.id}`}
                          className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm transition-colors hover:bg-white/10 ${item.danger ? 'text-red-400' : 'text-white'}`}
                          onClick={() => {
                            setShowMenu(false);
                            item.onClick();
                          }}
                        >
                          {item.icon}
                          <span className="font-medium flex-1 text-left">{item.label}</span>
                          {item.hint && <span className="text-white/45 text-xs">{item.hint}</span>}
                        </button>
                      </React.Fragment>
                    ))}
                    {extraMenuItems && extraMenuItems.length > 0 && <div className="h-px bg-white/10 my-1" aria-hidden />}
                    <button
                      className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm transition-colors text-white hover:bg-white/10"
                      onClick={() => {
                        setShowMenu(false);
                        onThemeSelectClick();
                      }}
                    >
                      <Palette size={18} className="text-[#00F0FF]" aria-hidden />
                      <span className="font-medium">Chat Background</span>
                    </button>
                    {isGroup && onGroupSettingsClick && (
                      <button
                        className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm transition-colors text-white hover:bg-white/10"
                        onClick={() => {
                          setShowMenu(false);
                          onGroupSettingsClick();
                        }}
                      >
                        <Settings size={18} className="text-[#00F0FF]" aria-hidden />
                        <span className="font-medium">Group Settings</span>
                      </button>
                    )}
                    {onToggleChatLock && (
                      <button
                        className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm transition-colors text-white hover:bg-white/10"
                        onClick={() => {
                          setShowMenu(false);
                          onToggleChatLock();
                        }}
                      >
                        {isChatLocked ? <Unlock size={18} className="text-[#00F0FF]" aria-hidden /> : <Lock size={18} className="text-[#00F0FF]" aria-hidden />}
                        <span className="font-medium">{isChatLocked ? 'Unlock Chat' : 'Lock Chat'}</span>
                      </button>
                    )}
                    {onToggleReadReceipts && (
                      <button
                        className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm transition-colors text-white hover:bg-white/10"
                        onClick={() => {
                          setShowMenu(false);
                          onToggleReadReceipts();
                        }}
                      >
                        {readReceiptsEnabled ? <Eye size={18} className="text-[#00F0FF]" aria-hidden /> : <EyeOff size={18} className="text-white/50" aria-hidden />}
                        <span className="font-medium flex-1 text-left">Read receipts</span>
                        {/* CON-B71: shown as a real switch, not plain text. */}
                        <span role="switch" aria-checked={readReceiptsEnabled} aria-label="Read receipts" className={`relative inline-flex w-9 h-5 rounded-full transition-colors ${readReceiptsEnabled ? 'bg-[#00F0FF]' : 'bg-white/20'}`}>
                          <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${readReceiptsEnabled ? 'left-[18px]' : 'left-0.5'}`} />
                        </span>
                      </button>
                    )}
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>
    </div>
  );
}
