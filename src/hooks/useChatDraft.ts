import { useEffect, useState } from 'react';
import { CHAT_DRAFTS_EVENT, getChatDraft } from '../lib/chat/chatDrafts';

/** CON-I09: the saved draft for one chat, kept up to date as it changes. */
export function useChatDraft(chatId: string | null | undefined): string {
  const [draft, setDraft] = useState(() => getChatDraft(chatId));
  useEffect(() => {
    setDraft(getChatDraft(chatId));
    const onChange = (e: Event) => {
      const id = (e as CustomEvent).detail?.chatId;
      if (!id || id === chatId) setDraft(getChatDraft(chatId));
    };
    window.addEventListener(CHAT_DRAFTS_EVENT, onChange);
    window.addEventListener('storage', onChange);
    return () => {
      window.removeEventListener(CHAT_DRAFTS_EVENT, onChange);
      window.removeEventListener('storage', onChange);
    };
  }, [chatId]);
  return draft;
}
