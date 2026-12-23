/**
 * Improvements round 2 (SET-I11): the Settings home, grouped into five
 * sections, with a search box that finds a setting by its name or by
 * everyday words for it ("dark", "blocked", "data").
 */
export type SettingsPageId =
  | 'personal' | 'status' | 'wallet' | 'creator' | 'feed'
  | 'privacy' | 'retention'
  | 'notifications' | 'accessibility'
  | 'data' | 'screen_time'
  | 'devices'
  | 'terms' | 'logout';

export type SettingsGroupId = 'account' | 'privacy' | 'notifications' | 'data' | 'security';

export interface SettingsEntry {
  id: SettingsPageId;
  group: SettingsGroupId | 'bottom';
  title: string;
  description: string;
  keywords: string[];
}

export const SETTINGS_GROUPS: { id: SettingsGroupId; title: string }[] = [
  { id: 'account', title: 'Account' },
  { id: 'privacy', title: 'Privacy & Safety' },
  { id: 'notifications', title: 'Notifications & Language' },
  { id: 'data', title: 'Data & Time' },
  { id: 'security', title: 'Security & Devices' },
];

export const SETTINGS_ENTRIES: SettingsEntry[] = [
  { id: 'personal', group: 'account', title: 'Personal Details', description: 'Name, username, email, date of birth, city', keywords: ['name', 'username', 'email', 'birthday', 'date of birth', 'location', 'city', 'profile'] },
  { id: 'status', group: 'account', title: 'Status', description: 'A short line people see on your profile', keywords: ['away', 'busy', 'mood', 'status message'] },
  { id: 'wallet', group: 'account', title: 'Coin Wallet', description: 'Balance, history and buying coins', keywords: ['coins', 'money', 'balance', 'buy', 'payment'] },
  { id: 'creator', group: 'account', title: 'Creator Tools', description: 'Dashboard, stats, Promote, earnings and payout', keywords: ['creator', 'dashboard', 'stats', 'analytics', 'insights', 'promote', 'ads', 'boost', 'earnings', 'payout', 'upi', 'monetization', 'go live'] },
  { id: 'feed', group: 'account', title: 'Feed Preferences', description: 'Show creators from your city first', keywords: ['regional', 'city', 'for you', 'feed', 'local'] },
  { id: 'privacy', group: 'privacy', title: 'Privacy & Safety', description: 'Private account, check-up, blocked, muted, hidden words', keywords: ['private', 'block', 'blocked', 'mute', 'restrict', 'hidden words', 'keyword', 'filter', 'online status', 'read receipts', 'typing', 'close friends', 'follow requests', 'check-up'] },
  { id: 'retention', group: 'privacy', title: 'Data Retention', description: 'Auto-delete posts, saves, messages and more', keywords: ['delete', 'auto delete', 'history', 'clear', 'retention'] },
  { id: 'notifications', group: 'notifications', title: 'Notifications', description: 'What alerts you, snooze and quiet hours', keywords: ['alerts', 'signals', 'push', 'sound', 'snooze', 'quiet hours', 'do not disturb', 'reminders'] },
  { id: 'accessibility', group: 'notifications', title: 'Accessibility', description: 'Text size, Lite mode, bold text, colours, vibration', keywords: ['font', 'text size', 'bigger text', 'motion', 'animation', 'contrast', 'lite', 'colour blind', 'color blind', 'bold', 'vibrate', 'haptics', 'battery'] },
  { id: 'data', group: 'data', title: 'Data & Storage', description: 'Auto-play, photo quality, storage used', keywords: ['data', 'data saver', 'mobile data', 'wifi', 'wi-fi', 'autoplay', 'auto-play', 'video', 'photo quality', 'cache', 'storage', 'preload'] },
  { id: 'screen_time', group: 'data', title: 'Screen Time Timer', description: 'Reminder, soft lock or auto log out', keywords: ['time', 'timer', 'limit', 'break', 'screen time', 'wellbeing'] },
  { id: 'devices', group: 'security', title: 'Devices & Sessions', description: 'Where you are signed in; sign other devices out', keywords: ['devices', 'sessions', 'logged in', 'security', 'sign out', 'phone', 'laptop'] },
  { id: 'terms', group: 'bottom', title: 'About, Help & Terms', description: 'The terms you agreed to and how we protect you', keywords: ['terms', 'privacy policy', 'legal', 'about', 'help'] },
  { id: 'logout', group: 'bottom', title: 'Log Out', description: 'Sign out of SkrimChat on this device', keywords: ['log out', 'logout', 'sign out', 'exit'] },
];

export function entriesInGroup(group: SettingsEntry['group']): SettingsEntry[] {
  return SETTINGS_ENTRIES.filter((e) => e.group === group);
}

/** Settings whose name, description or everyday words contain the search. Name matches first. */
export function searchSettings(query: string): SettingsEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const scored = SETTINGS_ENTRIES.map((e) => {
    const title = e.title.toLowerCase();
    let score = 0;
    if (title.startsWith(q)) score = 4;
    else if (title.includes(q)) score = 3;
    else if (e.keywords.some((k) => k.includes(q) || (q.length >= 3 && q.includes(k)))) score = 2;
    else if (e.description.toLowerCase().includes(q)) score = 1;
    // An exact everyday word wins a tie ("data" → Data & Storage before Data Retention).
    if (score > 0 && e.keywords.includes(q)) score += 0.5;
    return { e, score };
  }).filter((x) => x.score > 0);
  scored.sort((a, b) => b.score - a.score);
  return scored.map((x) => x.e);
}
