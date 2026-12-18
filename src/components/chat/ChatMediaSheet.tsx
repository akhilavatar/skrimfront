import React, { useMemo, useState } from 'react';
import { X, Image as ImageIcon, Link2, FileText, Play, Mic } from 'lucide-react';
import { collectChatMedia } from '../../lib/chat/chatMedia';

interface Props {
  messages: any[];
  onClose: () => void;
  /** Jump to the message in the chat. */
  onShowMessage: (messageId: string) => void;
  /** Round 4 (CON-I30): Group Info adds a Voice tab and opens on a given tab. */
  withVoice?: boolean;
  initialTab?: Tab;
  title?: string;
}

export type Tab = 'media' | 'links' | 'docs' | 'voice';

/** Round 1 (CON-I06): photos, videos, links and files shared in this chat. */
export function ChatMediaSheet({ messages, onClose, onShowMessage, withVoice, initialTab, title }: Props) {
  const { media, links, docs, voice } = useMemo(() => collectChatMedia(messages), [messages]);
  const [tab, setTab] = useState<Tab>(initialTab || 'media');
  const tabs: { id: Tab; label: string; icon: any; count: number }[] = [
    { id: 'media', label: withVoice ? 'Photos' : 'Media', icon: ImageIcon, count: media.length },
    { id: 'links', label: 'Links', icon: Link2, count: links.length },
    { id: 'docs', label: withVoice ? 'Files' : 'Docs', icon: FileText, count: docs.length },
    ...(withVoice ? [{ id: 'voice' as Tab, label: 'Voice', icon: Mic, count: voice.length }] : []),
  ];
  const empty = (what: string) => (
    <p className="text-white/50 text-sm text-center py-10">No {what} saved on this phone for this chat yet.</p>
  );
  return (
    <div className="fixed inset-0 z-[9999] flex flex-col justify-end" role="dialog" aria-label="Media, links and docs" data-testid="chat-media-sheet">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="sheet-panel relative w-full max-w-2xl mx-auto bg-[#0A0A12]/97 border-t border-white/10 rounded-t-3xl p-4 max-h-[80vh] flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-white text-base font-bold">{title || 'Media, links & docs'}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white/70 hover:text-white"><X size={18} /></button>
        </div>
        <div className="flex gap-1 bg-white/[0.04] rounded-full p-1" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 min-h-[38px] rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 ${tab === t.id ? 'bg-white/15 text-white' : 'text-white/60'}`}
            >
              <t.icon size={14} aria-hidden /> {t.label} <span className="text-white/45">{t.count}</span>
            </button>
          ))}
        </div>
        <div className="overflow-y-auto flex-1 min-h-0">
          {tab === 'media' && (media.length === 0 ? empty('photos or videos') : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
              {media.map((m) => (
                <button
                  key={m.messageId}
                  type="button"
                  aria-label={m.kind === 'video' ? 'Show this video in the chat' : 'Show this photo in the chat'}
                  onClick={() => onShowMessage(m.messageId)}
                  className="relative aspect-square rounded-lg overflow-hidden flex items-center justify-center text-2xl"
                  style={{ background: m.color || 'rgba(255,255,255,0.08)' }}
                >
                  {m.uri && m.kind === 'photo' ? <img src={m.uri} alt="" className="w-full h-full object-cover" /> : <span aria-hidden>{m.emoji || (m.kind === 'video' ? '🎬' : '📷')}</span>}
                  {m.kind === 'video' && <Play size={16} className="absolute bottom-1 right-1 text-white drop-shadow" aria-hidden />}
                </button>
              ))}
            </div>
          ))}
          {tab === 'links' && (links.length === 0 ? empty('links') : (
            <ul className="flex flex-col gap-1">
              {links.map((l, i) => (
                <li key={`${l.messageId}-${i}`} className="flex items-center gap-2 bg-white/[0.04] rounded-xl px-3 py-2">
                  <Link2 size={16} className="text-neon-blue shrink-0" aria-hidden />
                  <a href={l.url} target="_blank" rel="noopener noreferrer" className="flex-1 min-w-0">
                    <span className="block text-white text-sm truncate">{l.host}</span>
                    <span className="block text-white/45 text-xs truncate">{l.url}</span>
                  </a>
                  <button type="button" onClick={() => onShowMessage(l.messageId)} className="text-xs text-white/60 hover:text-white px-2 min-h-[36px]">Show</button>
                </li>
              ))}
            </ul>
          ))}
          {tab === 'docs' && (docs.length === 0 ? empty('files') : (
            <ul className="flex flex-col gap-1">
              {docs.map((d) => (
                <li key={d.messageId}>
                  <button type="button" onClick={() => onShowMessage(d.messageId)} className="w-full flex items-center gap-2 bg-white/[0.04] rounded-xl px-3 py-2.5 text-left">
                    <FileText size={16} className="text-neon-purple shrink-0" aria-hidden />
                    <span className="flex-1 min-w-0 text-white text-sm truncate">{d.name}</span>
                    {d.size && <span className="text-white/45 text-xs">{d.size}</span>}
                  </button>
                </li>
              ))}
            </ul>
          ))}
          {tab === 'voice' && (voice.length === 0 ? empty('voice notes') : (
            <ul className="flex flex-col gap-1" data-testid="media-voice-list">
              {voice.map((v) => (
                <li key={v.messageId}>
                  <button type="button" onClick={() => onShowMessage(v.messageId)} className="w-full flex items-center gap-2 bg-white/[0.04] rounded-xl px-3 py-2.5 text-left">
                    <Mic size={16} className="text-pink-400 shrink-0" aria-hidden />
                    <span className="flex-1 min-w-0 text-white text-sm truncate">{v.mine ? 'Your voice note' : 'Voice note'}</span>
                    <span className="text-white/45 text-xs">{Math.floor(v.duration / 60)}:{String(Math.round(v.duration % 60)).padStart(2, '0')}</span>
                  </button>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </div>
  );
}
