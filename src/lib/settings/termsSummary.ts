/**
 * Improvements round 2 (TRM-I02): the five plain lines shown before the
 * full Terms. The full Terms are still one tap away and the same ticks
 * are still needed to continue.
 */
export interface TermsSummaryLine { icon: string; title: string; text: string }

export const TERMS_SUMMARY: TermsSummaryLine[] = [
  { icon: '📋', title: 'What we collect', text: 'Your account details, what you post, and basic device info to keep you signed in and safe.' },
  { icon: '🔒', title: 'Your chats are private', text: 'Private messages are end-to-end encrypted. We can’t read them.' },
  { icon: '🗑️', title: 'You stay in control', text: 'You can download your data, auto-delete old posts and messages, or delete your account.' },
  { icon: '🔞', title: 'Age', text: 'You must be 18 or older to use SkrimChat.' },
  { icon: '🌍', title: 'What is public', text: 'Your profile, posts and Vibes can be seen by others unless you make your account private.' },
];
