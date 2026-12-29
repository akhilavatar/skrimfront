/**
 * UPI Scam Buster — the practice messages. Each pattern is one kind of real
 * scam (or one kind of normal, safe message that looks a bit like one), with
 * slots that are filled from made-up names (names.ts), so every round looks
 * a little different. All wording is our own.
 *
 * A pattern says what the right answer is:
 * - scam:  swipe left. It always has at least one clue the player can see.
 * - safe:  swipe right. Normal messages, so players learn not to fear them all.
 * - check: the "Check first" button (from round 20 of a world): it might be
 *   real, so the right move is to call the person or the bank on a number you
 *   already have.
 */
import { CONS2, CONS3, CONS4, WORLD2, WORLD3, WORLD4 } from './worlds2to4';
import { CONS5, CONS6, CONS7, WORLD5, WORLD6, WORLD7 } from './worlds5to7';
import { CONS8, CONS9, CONS10, WORLD8, WORLD9, WORLD10 } from './worlds8to10';
import { BANKS, COURIERS, FAKE_LINKS, FAMILY, maskedNumber, NAMES, OFFICE_IDS, OFFICES, PAY_APPS, SHOPS } from './names';
import * as F12 from './fresh1to2';
import * as F34 from './fresh3to4';
import * as F56 from './fresh5to6';
import * as F78 from './fresh7to8';
import * as F910 from './fresh9to10';

export type Kind = 'sms' | 'chat' | 'collect' | 'qr' | 'call' | 'kyc' | 'job' | 'prize' | 'courier' | 'family';
export type Verdict = 'scam' | 'safe' | 'check';
export type Clue =
  | 'sender' | 'rush' | 'link' | 'otp' | 'pin' | 'collect' | 'prize' | 'fee' | 'screen' | 'threat'
  | 'newnum' | 'tooGood' | 'qrPay' | 'contacts' | 'voice' | 'fakeCredit' | 'secret' | 'verify' | 'lookalike'
  | 'apk' | 'card' | 'amount' | 'qrName' | 'mule' | 'fakeSender' | 'hacked';

export interface Pattern {
  id: string;
  kind: Kind;
  verdict: Verdict;
  /** a few words naming the trick, for the round review (never the message itself) */
  title: string;
  /** who it comes from, with slots like {num} */
  from: string;
  /** the message, with slots */
  body: string;
  /** what gives it away (scam) or what to do (check) */
  clues: Clue[];
  /** shown after answering: why it is a scam, why it is safe, or how to check */
  why: string;
  /** the round of its world from which it can appear (default 1) */
  from_round?: number;
  /** part of a long con (a boss round): the con's id; such messages only come in that con */
  con?: string;
  /** a payment screen: the amount shown big (a slot like {small}) and whether money goes out or came in */
  amount?: string;
  screen?: 'request' | 'received';
  /** other wordings of the same message (round 3): the same trick and clues told another way */
  alt?: { from?: string; body: string; why?: string }[];
}

/**
 * From this round of every world, a round always has at least one message
 * whose sender doesn't give the answer away (round 3).
 */
export const MIX_FROM = 7;
/** Whether a pattern's sender is a phone number (scams used to always be, safe messages never). */
export const fromNumber = (p: Pattern) => /\{num2?\}/.test(p.from);
/** A message that breaks the "number means scam" habit: a scam from a name, or a safe message from a number. */
export const mixesSender = (p: Pattern) => (p.verdict === 'safe' ? fromNumber(p) : !fromNumber(p));

/** One wording of a message: 0 is the pattern's own, 1 and up its other wordings. */
export type Wording = { from: string; body: string; why: string };

/** The slot values for one message. */
export type Vars = Record<string, string>;
/** One message in a round: a pattern and its filled slots. */
export interface Item { pid: string; vars: Vars }

export const P = (p: Pattern): Pattern => p;

/** World 1: text messages. */
export const WORLD1: Pattern[] = [
  // ---- scams
  P({ id: 's_blocked', kind: 'sms', verdict: 'scam', title: 'Account blocked, update KYC', from: '{num}',
    body: 'Dear customer, your {bank} account will be BLOCKED today. Update your KYC now: {fake}',
    clues: ['sender', 'rush', 'link'], why: 'Banks send messages from their own sender name, not a phone number, and never send a link to update KYC. The "today" is there to rush you.' }),
  P({ id: 's_otp_ask', kind: 'sms', verdict: 'scam', title: 'Reply with your OTP to cancel', from: '{num}',
    body: '{bank}: a payment of {amt} is pending from your account. To cancel it, reply with the OTP you just got.',
    clues: ['otp', 'sender'], why: 'Nobody real ever asks for your OTP. Sharing it lets someone take money from your account.' }),
  P({ id: 's_refund', kind: 'sms', verdict: 'scam', title: 'Bill refund, enter card details', from: '{num}',
    body: 'Your electricity bill refund of {small} is ready. Click {fake} and enter your card details to get it.',
    clues: ['link', 'sender', 'tooGood'], why: 'Offices don’t send refunds by link, and never need your card details to pay you.' }),
  P({ id: 's_power_cut', kind: 'sms', verdict: 'scam', title: 'Power cut tonight, call the officer', from: '{num}',
    body: 'Dear consumer, your electricity will be cut tonight at 9:30 PM as last month’s bill is not updated. Call the officer at {num2} now.',
    clues: ['rush', 'threat', 'sender'], why: 'The threat and the rush are the trick. The officer’s number leads to someone who will ask you to pay or install an app.' }),
  P({ id: 's_reward', kind: 'sms', verdict: 'scam', title: 'Reward points expire today', from: '{num}',
    body: 'Your {bank} reward points worth {small} expire TODAY. Redeem them now at {fake}',
    clues: ['link', 'rush', 'sender'], why: 'Reward points are seen in your bank’s own app. A link that "expires today" is a trap.' }),
  P({ id: 's_wrong_credit', kind: 'sms', verdict: 'scam', title: 'Money sent by mistake, send it back', from: '{num}',
    body: 'Sir/Madam, I sent {amt} to your number by mistake. Please send it back on {pay}, it is my hospital money. 🙏',
    clues: ['fakeCredit', 'sender'], why: 'There is usually no money at all: the message only looks like a credit. Check your balance in your own bank app. If money really came, your bank can return it.' }),
  P({ id: 's_sim', kind: 'sms', verdict: 'scam', title: 'SIM will stop, press 1', from: '{num}',
    body: 'Your mobile number will stop working in 2 hours because your KYC is not done. Call {num2} and press 1.',
    clues: ['rush', 'threat', 'sender'], why: 'Phone companies don’t stop your number with a 2-hour warning from a stranger’s number.', from_round: 8 }),
  P({ id: 's_lookalike', kind: 'sms', verdict: 'scam', title: 'Look-alike bank address', from: '{num}',
    body: '{bank}: Your net banking is locked after 3 wrong tries. Unlock here: {fake}',
    clues: ['lookalike', 'link', 'sender'], why: 'The address only looks like the bank’s. Open your bank’s own app instead of any link in a message.', from_round: 15 }),
  // ---- safe
  P({ id: 'ok_otp', kind: 'sms', verdict: 'safe', title: 'OTP for your own payment', from: '{bankid}',
    body: '{otp} is your OTP for a payment of {small} at {shop}. Do not share it with anyone, not even bank staff.',
    clues: [], why: 'Safe: it comes from the bank’s own sender name, it is for a payment you are making, and it tells you not to share it.' }),
  P({ id: 'ok_debit', kind: 'sms', verdict: 'safe', title: 'Debit alert from your bank', from: '{bankid}',
    body: '{amt} debited from a/c XX{last4} at {shop} on {date}. Not you? Call the number on the back of your card.',
    clues: [], why: 'Safe: the bank’s own sender name, no link, and it tells you to call the number on your card.' }),
  P({ id: 'ok_bill', kind: 'sms', verdict: 'safe', title: 'Bill due date reminder', from: '{officeid}',
    body: 'Your bill of {small} is due on {date}. Pay in your {pay} app or at {office}.',
    clues: [], why: 'Safe: a reminder with no link, no threat, and it lets you pay the usual way.' }),
  P({ id: 'ok_delivery', kind: 'sms', verdict: 'safe', title: 'Order out for delivery', from: '{courierid}',
    body: 'Your order from {shop} is out for delivery today. It is already paid, so there is nothing to pay at the door.',
    clues: [], why: 'Safe: the courier’s own sender name, and it asks you for nothing.' }),
  P({ id: 'ok_balance', kind: 'sms', verdict: 'safe', title: 'Salary credited', from: '{bankid}',
    body: 'Salary of {amt} credited to a/c XX{last4} on {date}. Check your balance in the {bank} app.',
    clues: [], why: 'Safe: from the bank’s sender name, and it sends you to your own app, not a link.', from_round: 5 }),
  // ---- check first
  P({ id: 'c_friend_money', kind: 'sms', verdict: 'check', title: 'Friend asks to borrow money', from: '{name} (saved contact)',
    body: 'Hi, it’s {name}. Stuck at the station, phone battery almost dead. Can you send {small} on {pay}? Will return tonight.',
    clues: ['verify'], why: 'It may be your friend, or someone using their account. Call {name} on their saved number before you send anything.', from_round: 20 }),
];

/**
 * Long cons (boss rounds): one chat thread, judged message by message. The
 * first messages are harmless; the trick comes later, and the player has to
 * notice where it turns.
 */
export const CONS1: Pattern[] = [
  P({ id: 'con_wrongnum_1', con: 'wrongnum', kind: 'sms', verdict: 'safe', title: 'A wrong number', from: '{num}',
    body: 'Hello, is this {name}’s sweet shop? I wanted to order laddoos for tomorrow.',
    clues: [], why: 'Nothing wrong yet: wrong numbers happen and nothing is asked. You can reply "wrong number" or ignore it.' }),
  P({ id: 'con_wrongnum_2', con: 'wrongnum', kind: 'sms', verdict: 'safe', title: 'A friendly sorry', from: '{num}',
    body: 'Oh, sorry for the trouble! You sound kind. Have a good day 🙏',
    clues: [], why: 'Still harmless. But a stranger who keeps chatting after a wrong number is often starting a con.' }),
  P({ id: 'con_wrongnum_3', con: 'wrongnum', kind: 'sms', verdict: 'scam', title: 'Free share-trading tips', from: '{num}',
    body: 'By the way, I trade shares and made {amt} this week. I can teach you for free, I just like helping good people.',
    clues: ['tooGood', 'sender'], why: 'Here it turns: a stranger offering easy money. This is how investment scams start.' }),
  P({ id: 'con_wrongnum_4', con: 'wrongnum', kind: 'sms', verdict: 'scam', title: 'Pay to open your trading account', from: '{num}',
    body: 'Send just {small} to my teacher on {pay} to open your account. Only 3 seats left, offer ends tonight!',
    clues: ['fee', 'rush', 'tooGood'], why: 'A fee first, a rush and "only 3 seats". Stop here and block the number.' }),

  P({ id: 'con_card_1', con: 'card', kind: 'sms', verdict: 'scam', title: 'Card used in another city', from: '{num}',
    body: '{bank} Alert: your debit card was just used for {amt} in another city. If it wasn’t you, reply NO.',
    clues: ['sender'], why: 'Real alerts come from the bank’s own sender name. Replying tells the scammer your number is live.' }),
  P({ id: 'con_card_2', con: 'card', kind: 'sms', verdict: 'scam', title: 'An officer will call you', from: '{num}',
    body: 'Thank you. Our fraud officer will call you in 2 minutes to block the card. Please keep your card ready.',
    clues: ['sender', 'rush'], why: '"Keep your card ready" means they will ask for the card number, expiry or CVV.' }),
  P({ id: 'con_card_3', con: 'card', kind: 'sms', verdict: 'scam', title: 'Share the code to block your card', from: '{num}',
    body: 'To stop the {amt} payment, please share the 4-digit code you just got from {bank}. Do it fast!',
    clues: ['otp', 'rush'], why: 'That code is an OTP: sharing it lets them take the money. To block a card, call the number on the back of it.' }),
  P({ id: 'con_card_4', con: 'card', kind: 'sms', verdict: 'safe', title: 'The real bank’s message', from: '{bankid}',
    body: 'We never ask for your OTP, PIN or card details by call or message. To block your card, use the {bank} app.',
    clues: [], why: 'Safe: this is the bank’s own sender name, it asks for nothing and points you to the bank’s own app.' }),
];

/** Round 3: the new messages of each world (ids n<world>_...), and the other wordings of every message. */
const FRESH = [F12, F34, F56, F78, F910];
const newFor = (w: number): Pattern[] => FRESH.flatMap((f) => f.NEW).filter((p) => p.id.startsWith(`n${w}_`));
const withAlt = (list: Pattern[]): Pattern[] => list.map((p) => {
  const alt = FRESH.map((f) => f.ALT[p.id]).find(Boolean);
  return alt ? { ...p, alt } : p;
});
const everyday = (w: number, base: Pattern[]) => withAlt([...base, ...newFor(w)]);

const WORLDS: Record<number, { everyday: Pattern[]; cons: Pattern[] }> = {
  1: { everyday: everyday(1, WORLD1), cons: CONS1 },
  2: { everyday: everyday(2, WORLD2), cons: CONS2 },
  3: { everyday: everyday(3, WORLD3), cons: CONS3 },
  4: { everyday: everyday(4, WORLD4), cons: CONS4 },
  5: { everyday: everyday(5, WORLD5), cons: CONS5 },
  6: { everyday: everyday(6, WORLD6), cons: CONS6 },
  7: { everyday: everyday(7, WORLD7), cons: CONS7 },
  8: { everyday: everyday(8, WORLD8), cons: CONS8 },
  9: { everyday: everyday(9, WORLD9), cons: CONS9 },
  10: { everyday: everyday(10, WORLD10), cons: CONS10 },
};

/** Every pattern so far, by id. */
export const PATTERNS: Pattern[] = Object.values(WORLDS).flatMap((w) => [...w.everyday, ...w.cons]);
const BY_ID = new Map(PATTERNS.map((p) => [p.id, p]));
export function pattern(id: string): Pattern {
  const p = BY_ID.get(id);
  if (!p) throw new Error(`No pattern ${id}`);
  return p;
}
/** The everyday patterns of a world (worlds 1 to 10), without its long cons. */
export function worldPatterns(world: number): Pattern[] { return WORLDS[world]?.everyday ?? []; }
/** The long cons of a world: each a list of messages in order. */
export function worldCons(world: number): Pattern[][] {
  const list = WORLDS[world]?.cons ?? [];
  const by = new Map<string, Pattern[]>();
  for (const p of list) { const k = p.con!; if (!by.has(k)) by.set(k, []); by.get(k)!.push(p); }
  return [...by.values()];
}

const fmtINR = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** Messages whose {date} is a day still to come (a due date, an interview); every other {date} is a recent day. */
const NEXT_DATE = new Set(['ok_bill', 'ok_pr_autopay', 'ok_ky_reminder', 'con_kyc_1', 'ok_jb_interview', 'ok_jb_offer', 'ok_jb_fair', 'ok_cr_track', 'ok_fm_school_app']);

/**
 * The {date} shown in a message, near today: a recent day (today to 6 days ago)
 * for alerts and credits, or a day 2 to 13 days ahead for due dates. The
 * message's own random day picks how far, so it stays the same on every phone
 * on the same day. (Before, a December round could show "26 May".)
 */
export function nearDate(pid: string, vars: Vars, now: Date = new Date()): string {
  const seed = Number.parseInt((vars.date || '1').split(' ')[0], 10) || 1;
  const days = NEXT_DATE.has(pid) ? 2 + (seed % 12) : -(seed % 7);
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
const pick = <T,>(xs: T[], r: () => number): T => xs[Math.floor(r() * xs.length)];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Fills a pattern's slots from made-up names (the same random numbers give the same message). */
export function fillVars(r: () => number): Vars {
  const bank = pick(BANKS, r), courier = pick(COURIERS, r), oi = Math.floor(r() * OFFICES.length);
  const name = pick(NAMES, r);
  return {
    bank: bank.name, bankid: bank.id, site: bank.site,
    fakeid: pick(bank.fakeIds, r), lookalike: pick(bank.lookalikes, r),
    pay: pick(PAY_APPS, r), shop: pick(SHOPS, r),
    courier: courier.name, courierid: courier.id,
    office: OFFICES[oi], officeid: OFFICE_IDS[oi],
    name, family: pick(FAMILY, r),
    num: maskedNumber(r), num2: maskedNumber(r),
    fake: pick(FAKE_LINKS, r),
    amt: fmtINR(1000 * (2 + Math.floor(r() * 48))),
    small: fmtINR(50 * (2 + Math.floor(r() * 38))),
    big: fmtINR(100000 * (1 + Math.floor(r() * 9))),
    otp: String(1000 + Math.floor(r() * 9000)),
    last4: String(1000 + Math.floor(r() * 9000)),
    date: `${1 + Math.floor(r() * 28)} ${pick(MONTHS, r)}`,
  };
}

/** Puts the slot values into a template. */
export function fill(template: string, vars: Vars): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}

/** A message's sender, text and explanation, ready to show. `text` lets another language replace the English. */
/** The wording an item uses (vars.v: 0 or missing is the pattern's own). */
export function wording(item: Item): Wording {
  const p = pattern(item.pid);
  const v = Number(item.vars.v || 0);
  const a = v > 0 ? p.alt?.[v - 1] : undefined;
  return { from: a?.from ?? p.from, body: a?.body ?? p.body, why: a?.why ?? p.why };
}
/** How many wordings a pattern has (its own and its others). */
export const wordings = (p: Pattern) => 1 + (p.alt?.length ?? 0);

export function render(item: Item, text?: { from?: string; body?: string; why?: string }, now: Date = new Date()) {
  const p = pattern(item.pid);
  const w = wording(item);
  const vars = { ...item.vars, date: nearDate(item.pid, item.vars, now) };
  return {
    from: fill(text?.from ?? w.from, vars),
    body: fill(text?.body ?? w.body, vars),
    why: fill(text?.why ?? w.why, vars),
    kind: p.kind, verdict: p.verdict, clues: p.clues, title: p.title,
    amount: p.amount ? fill(p.amount, vars) : undefined, screen: p.screen,
  };
}
