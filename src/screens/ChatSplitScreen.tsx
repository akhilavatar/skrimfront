import React from 'react';
import { useParams } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import ConnectScreen from './ConnectScreen';
import ChatThreadScreen from './ChatThreadScreen';
import { useWindowDimensions } from '../hooks/useWindowDimensions';

/** Wide enough for the chat list and an open chat side by side. */
export const SPLIT_VIEW_MIN_WIDTH = 1180;

/**
 * Round 1 (CON-I01): on a computer, the chat list stays on the left and the
 * open chat shows on the right, like WhatsApp Web. On phones and tablets
 * nothing changes: the list and the chat are separate screens.
 */
export default function ChatSplitScreen({ mode }: { mode: 'list' | 'chat' }) {
  const { width } = useWindowDimensions();
  const { id } = useParams();
  if (width < SPLIT_VIEW_MIN_WIDTH) {
    return mode === 'chat' ? <ChatThreadScreen /> : <ConnectScreen />;
  }
  return (
    <div className="w-full h-full flex overflow-hidden bg-[#0A0A12]" data-testid="chat-split-view">
      <div className="w-[380px] shrink-0 h-full border-r border-white/10 overflow-hidden relative">
        <ConnectScreen />
      </div>
      <div className="flex-1 min-w-0 h-full overflow-hidden relative">
        {mode === 'chat' && id ? (
          <ChatThreadScreen key={id} />
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center px-8 gap-3">
            <div className="w-16 h-16 rounded-full bg-neon-purple/15 text-neon-purple flex items-center justify-center"><MessageCircle className="w-7 h-7" aria-hidden /></div>
            <p className="text-white font-semibold">Pick a chat to start</p>
            <p className="text-white/50 text-sm max-w-xs">Your messages are end-to-end encrypted. Choose someone on the left, or start a new chat.</p>
          </div>
        )}
      </div>
    </div>
  );
}
