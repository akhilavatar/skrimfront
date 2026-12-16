/**
 * Improvements round 2 (SET-I14): a short privacy check-up. Five plain
 * questions, each about a setting that already works today, each with the
 * current answer in plain words and a one-tap change to the more private
 * choice. Nothing here invents a new rule.
 */
export type CheckupId = 'private_account' | 'online_status' | 'typing' | 'read_receipts' | 'hidden_words';

export interface CheckupInput {
  isPrivate: boolean | null;
  onlineStatusVisible: boolean;
  typingIndicatorsEnabled: boolean;
  readReceiptsEnabled: boolean;
  hiddenWordCount: number;
}

export interface CheckupItem {
  id: CheckupId;
  question: string;
  answer: string;
  /** True when this is already the more private choice. */
  isPrivateChoice: boolean;
  /** Label for the one-tap change (absent when there is nothing to change). */
  fixLabel?: string;
}

export function privacyCheckupItems(s: CheckupInput): CheckupItem[] {
  return [
    {
      id: 'private_account',
      question: 'Who can see your posts?',
      answer: s.isPrivate === null ? 'Loading…' : s.isPrivate ? 'Only followers you approve' : 'Anyone',
      isPrivateChoice: s.isPrivate === true,
      fixLabel: s.isPrivate === false ? 'Make my account private' : undefined,
    },
    {
      id: 'online_status',
      question: 'Can people see when you are online?',
      answer: s.onlineStatusVisible ? 'Yes, people you chat with' : 'No, hidden',
      isPrivateChoice: !s.onlineStatusVisible,
      fixLabel: s.onlineStatusVisible ? 'Hide my online status' : undefined,
    },
    {
      id: 'typing',
      question: 'Do people see when you are typing?',
      answer: s.typingIndicatorsEnabled ? 'Yes' : 'No',
      isPrivateChoice: !s.typingIndicatorsEnabled,
      fixLabel: s.typingIndicatorsEnabled ? 'Turn off typing' : undefined,
    },
    {
      id: 'read_receipts',
      question: "Do people see when you've read their messages?",
      answer: s.readReceiptsEnabled ? 'Yes' : 'No',
      isPrivateChoice: !s.readReceiptsEnabled,
      fixLabel: s.readReceiptsEnabled ? 'Turn off read receipts' : undefined,
    },
    {
      id: 'hidden_words',
      question: 'Any words you never want to see in your feeds?',
      answer: s.hiddenWordCount > 0 ? `${s.hiddenWordCount} word${s.hiddenWordCount === 1 ? '' : 's'} hidden` : 'None yet',
      isPrivateChoice: s.hiddenWordCount > 0,
      fixLabel: s.hiddenWordCount === 0 ? 'Add hidden words' : undefined,
    },
  ];
}

export function checkupScore(items: CheckupItem[]): { done: number; total: number } {
  return { done: items.filter((i) => i.isPrivateChoice).length, total: items.length };
}
