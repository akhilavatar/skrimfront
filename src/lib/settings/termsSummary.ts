/**
 * Improvements round 2 (TRM-I02): the five plain lines shown before the
 * full Terms. The full Terms are still one tap away and the same ticks
 * are still needed to continue.
 */
/** Which line icon the summary row shows (drawn by TermsAgreementModal). */
export type TermsSummaryIcon = 'collect' | 'private' | 'control' | 'age' | 'public';
export interface TermsSummaryLine { icon: TermsSummaryIcon; title: string; text: string }

export const TERMS_SUMMARY: TermsSummaryLine[] = [
  { icon: 'collect', title: 'What we collect', text: 'Your account details, what you post, and basic device info to keep you signed in and safe.' },
  { icon: 'private', title: 'Your chats are private', text: 'Your private chats are end-to-end encrypted. We can’t read them unless you report a message.' },
  { icon: 'control', title: 'You stay in control', text: 'You can download your data, auto-delete old posts and messages, or delete your account.' },
  { icon: 'age', title: 'Age', text: 'You must be 18 or older to use SkrimChat.' },
  { icon: 'public', title: 'What is public', text: 'Your profile, posts and Vibes can be seen by others unless you make your account private.' },
];
