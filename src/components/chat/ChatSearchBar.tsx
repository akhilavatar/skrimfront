import React, { useEffect, useRef } from 'react';
import { ChevronUp, ChevronDown, X, Search } from 'lucide-react';

interface Props {
  query: string;
  onQueryChange: (q: string) => void;
  /** Position of the current match, 0-based; -1 when none. */
  index: number;
  count: number;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

/**
 * Round 1 (CON-I02): search inside this chat. It looks only through the
 * messages saved on this phone, since chats are end-to-end encrypted.
 */
export function ChatSearchBar({ query, onQueryChange, index, count, onPrev, onNext, onClose }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { inputRef.current?.focus(); }, []);
  const tooShort = query.trim().length > 0 && query.trim().length < 2;
  const label = !query.trim() ? '' : tooShort ? 'Type 2+ letters' : count === 0 ? 'No matches' : `${index + 1} of ${count}`;
  return (
    <div className="flex items-center gap-1.5 px-3 py-2 bg-[rgba(10,10,18,0.97)] border-b border-white/10 relative z-40" data-testid="chat-search-bar">
      <div className="flex-1 flex items-center gap-2 bg-white/[0.06] border border-white/10 rounded-full px-3 min-h-[40px]">
        <Search size={16} className="text-white/45 shrink-0" aria-hidden />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); if (e.shiftKey) onPrev(); else onNext(); }
            if (e.key === 'Escape') onClose();
          }}
          placeholder="Search this chat"
          aria-label="Search this chat"
          className="flex-1 bg-transparent text-white text-sm placeholder:text-white/40 outline-none min-w-0"
          maxLength={100}
        />
        {label && <span className="text-white/55 text-xs whitespace-nowrap" aria-live="polite" data-testid="chat-search-count">{label}</span>}
      </div>
      <button type="button" onClick={onPrev} disabled={count === 0} aria-label="Older match" className="w-10 h-10 rounded-full flex items-center justify-center text-white/80 hover:bg-white/10 disabled:opacity-35">
        <ChevronUp size={20} />
      </button>
      <button type="button" onClick={onNext} disabled={count === 0} aria-label="Newer match" className="w-10 h-10 rounded-full flex items-center justify-center text-white/80 hover:bg-white/10 disabled:opacity-35">
        <ChevronDown size={20} />
      </button>
      <button type="button" onClick={onClose} aria-label="Close search" className="w-10 h-10 rounded-full flex items-center justify-center text-white/70 hover:bg-white/10">
        <X size={18} />
      </button>
    </div>
  );
}
