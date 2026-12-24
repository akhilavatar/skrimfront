/**
 * UPI Scam Buster — "what to do" cards: one for every kind of scam in the
 * game, and one for when it has already happened. Written in plain words, our
 * own. They are marked "draft" until someone who works in cyber safety has
 * read them (set LEARN_CHECKED to true then); the helpline number and the
 * reporting site should be checked again just before launch.
 */

/** true once a cyber-safety reader has checked the cards (hides the "draft" label). */
export const LEARN_CHECKED = false;

/** India's national cyber crime helpline and reporting site (check again before launch). */
export const HELPLINE = '1930';
export const REPORT_SITE = 'cybercrime.gov.in';

export interface LearnCard { id: string; emoji: string; title: string; lines: string[]; world?: number }

export const LEARN: LearnCard[] = [
  { id: 'golden', emoji: '🛡️', title: 'The three golden rules', lines: [
    'Never share an OTP, UPI PIN, card number, CVV or password with anyone, not even "bank staff".',
    'You never need a PIN, a scan or a "Pay" tap to RECEIVE money.',
    'When a message rushes you or scares you, stop. Call the person or the bank on a number you already have.',
  ] },
  { id: 'sms', world: 1, emoji: '💬', title: 'Text messages', lines: [
    'Real bank messages come from the bank’s sender name (like AX-SITARA in the game), not a 10-digit number.',
    'Banks never send links to update KYC, unlock accounts or claim points.',
    'Money "sent by mistake"? Check your balance in your own bank app first.',
  ] },
  { id: 'chat', world: 2, emoji: '📨', title: 'Chat messages', lines: [
    'Family "on a new number" asking for money: call their old number first.',
    'Don’t open app files (APK) sent in chats, even from people you know.',
    'Free recharges and 90% sales that ask you to forward or pay "advance" are traps.',
  ] },
  { id: 'collect', world: 3, emoji: '💸', title: 'Payment requests', lines: [
    'A payment request takes money OUT when you approve it, whatever its note says.',
    'Read the amount and the name before you tap Pay.',
    'Refunds and cashback come in by themselves; you never approve them.',
  ] },
  { id: 'qr', world: 4, emoji: '🔳', title: 'QR codes', lines: [
    'Scanning a QR code only ever pays someone. Never scan to receive.',
    'After scanning, check the name shown is the shop or person you mean to pay.',
    'Be careful with QR codes on papers, posters and stickers over other stickers.',
  ] },
  { id: 'call', world: 5, emoji: '📞', title: 'Phone calls', lines: [
    'Hang up on anyone who asks for an OTP, PIN or card number, and call your bank on the number on your card.',
    'Never install a screen-sharing app because a caller asked.',
    'Find customer care numbers in the company’s own app or bill, not in search results.',
  ] },
  { id: 'kyc', world: 6, emoji: '🪪', title: 'KYC and account updates', lines: [
    'Update KYC only in your bank’s own app or at the branch.',
    'Never show both sides of your card on a video call.',
    'Never share the number printed on the back of your SIM card.',
    'Update apps only from your phone’s app store.',
  ] },
  { id: 'job', world: 7, emoji: '💼', title: 'Jobs and tasks', lines: [
    'A real job never asks you to pay a fee or a deposit.',
    'Like-and-earn tasks pay a little first, then take a lot. Leave at the first message.',
    'Never let others use your account to receive and pass on money: it is a crime.',
  ] },
  { id: 'prize', world: 8, emoji: '🎁', title: 'Prizes and quick loans', lines: [
    'You can’t win a draw you never entered. Real prizes never ask for a fee.',
    'Borrow only from banks and lenders you know. Never give a loan app your contacts and photos.',
    'If a loan app threatens you, don’t pay more: keep the messages, tell your family and report it.',
  ] },
  { id: 'courier', world: 9, emoji: '📦', title: 'Parcels and fake officers', lines: [
    'There is no "digital arrest". Police never question you on a video call or ask for money.',
    'Never move money to a "safe account" because someone told you to.',
    'Hang up, don’t stay alone with the caller: call your family and report it.',
  ] },
  { id: 'family', world: 10, emoji: '👪', title: 'Family emergencies and copied voices', lines: [
    'Voices and faces can be copied with AI from short videos.',
    'Agree on a family code word, and ask a question only family would know.',
    'Always call the person back on their saved number before you send money.',
  ] },
  { id: 'happened', emoji: '🆘', title: 'If it already happened', lines: [
    `Call ${HELPLINE}, the national cyber crime helpline, as fast as you can: the sooner, the better the chance of stopping the money.`,
    `You can also report it at ${REPORT_SITE}.`,
    'Call your bank on the number on your card or passbook to block your card or UPI.',
    'Change passwords, keep screenshots, and tell your family. It is not your fault: scammers trick careful people too.',
  ] },
];

export function learnCard(id: string): LearnCard | undefined { return LEARN.find((c) => c.id === id); }
export function learnForWorld(world: number): LearnCard | undefined { return LEARN.find((c) => c.world === world); }

// ---------------------------------------------------------------- Parents mode

const PARENTS_KEY = 'scam_parents_mode';
/** Parents mode: bigger text and buttons, and twice the time. */
export function loadParents(): boolean { try { return localStorage.getItem(PARENTS_KEY) === '1'; } catch { return false; } }
export function saveParents(on: boolean) { try { localStorage.setItem(PARENTS_KEY, on ? '1' : '0'); } catch { /* ignore */ } }
const LIGHT_KEY = 'scam_light_mode';
/** Light mode for older phones: plainer drawing and no confetti. */
export function loadLight(): boolean { try { return localStorage.getItem(LIGHT_KEY) === '1'; } catch { return false; } }
export function saveLight(on: boolean) { try { localStorage.setItem(LIGHT_KEY, on ? '1' : '0'); } catch { /* ignore */ } }
/** How much longer rounds last in Parents mode. */
export const PARENTS_TIME = 2;
