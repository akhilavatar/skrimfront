/**
 * UPI Scam Buster — game text. English for now; Hindi, Telugu, Tamil and
 * Kannada come in the languages round. The language is the same one picked
 * in the other games (one choice for all).
 */
import { useEffect, useState } from 'react';
import { getLang, LANGS, setLang, type Lang } from '../awaaz/i18n';
import { LANG_ROWS } from './i18nLangs';

export { getLang, setLang, LANGS, type Lang };

/** [English, Hindi, Telugu, Tamil, Kannada]; a missing language falls back to English. */
type Row = string[];
export const T: Record<string, Row> = {
  title: ['UPI Scam Buster'],
  tagline: ['Spot the fake in 30 seconds.'],
  back: ['Back'],
  round: ['Round {n}'],
  play: ['Play'],
  replay: ['Try again'],
  next: ['Next round'],
  map: ['Rounds'],
  locked: ['Clear the round before it to open this one.'],
  worldLocked: ['Clear round {n} of the world before to open this one.'],
  moreSoon: ['More rounds soon'],
  challenge: ['Challenge'],
  boss: ['Long con'],
  finale: ['World finale'],
  practice: ['PRACTICE'],
  practiceLine: ['Practice message · not real'],
  scam: ['Scam'],
  safe: ['Safe'],
  check: ['Check first'],
  swipeHint: ['Swipe left for Scam, right for Safe'],
  swipeHintCheck: ['Swipe left for Scam, right for Safe, up to Check first'],
  right: ['Right!'],
  wrong: ['Not quite'],
  itWas: ['It was: {v}'],
  timeLeft: ['{s}s'],
  itemOf: ['{i} of {n}'],
  timeUp: ['Time’s up'],
  won: ['Round cleared'],
  lost: ['Not this time'],
  lostLine: ['Get 6 out of 10 right to clear the round.'],
  score: ['Score {n}'],
  coins: ['+{n} Skrim coins'],
  rightOf: ['{r} of {n} right'],
  review: ['What to look for'],
  yourAnswer: ['You said {a}'],
  noAnswer: ['No answer'],
  loading: ['Loading…'],
  noLevel: ['This round isn’t ready yet.'],
  tapToStart: ['Tap Start when you’re ready. The clock runs for {s} seconds.'],
  parentsOn: ['Parents mode is on.'],
  parents: ['Parents mode'],
  parentsLine: ['Bigger text and buttons, and twice the time. Good for parents and grandparents.'],
  soundLine: ['Pings, chimes and the clock’s tick'],
  learn: ['What to do'],
  learnLine: ['Simple rules for every kind of scam, and who to call'],
  learnMore: ['What to do about this kind'],
  learnDraft: ['Draft: these tips will be checked by someone who works in cyber safety.'],
  helplineShort: ['Helpline 1930'],
  start: ['Start'],
  gotIt: ['Got it'],
  help1: ['Messages arrive on a practice phone. None of them are real.'],
  help2: ['Swipe left (or press ←) if it’s a scam, right (→) if it’s safe.'],
  help3: ['Later, a third choice comes: Check first (↑), for messages that might be real.'],
  help4: ['A wrong answer shows you the clue you missed.'],
  help5: ['Fast right answers score more. 3 stars for every answer right.'],
  sound: ['Sound'],
  share: ['Share'],
  shareTitle: ['Share your result'],
  shareLine: ['The link and the picture show your score, never a practice message.'],
  sendChat: ['Send to a chat'],
  scoreCard: ['Score card picture'],
  makeCard: ['Make the picture'],
  postVibes: ['Post on Vibes'],
  save: ['Save'],
  sent: ['Sent!'],
  cardFailed: ['Couldn’t make the picture. Try again.'],
  savedInstead: ['Sharing isn’t possible here, so the picture was saved.'],
  caughtLine: ['I caught {r} of {n} scams!'],
  beatText: ['I scored {n} in UPI Scam Buster. Can you spot the fakes faster?'],
  toBeat: ['To beat: {n}'],
  me: ['Me'],
  yourName: ['Your name for the family board'],
  familySend: ['Send to family'],
  familyAddMe: ['Add me and send back to the chat'],
  familySendAgain: ['Send the board again'],
  familyBoard: ['Family board'],
  familyNoCoins: ['Family challenges pay no coins.'],
  familyText: ['Family challenge! I caught {r} of {n} scams in UPI Scam Buster. Play the same round and add your score:'],
  familyFrom: ['A family challenge'],
  familyFromLine: ['{n} played already. Best score: {s}. Play the same round and add your name.'],
  familyStart: ['Play the challenge'],
  familyBad: ['This family challenge link doesn’t work.'],
  family: ['Family challenge'],
  lightMode: ['Light mode for older phones'],
  lightModeLine: ['Less sparkle, runs faster'],
  language: ['Language'],
  englishMessages: ['Most practice messages are in English for now; world 1 is in your language.'],
  worldEnd: ['World finished! The next world is open. 🛡️'],
  gameEnd: ['You finished all 10 worlds. You are a true Scam Buster! Share what you learned with your family. 🏆'],
  daily: ['Daily round'],
  dailyLine: ['Same for everyone today'],
  weekly: ['Weekly challenge'],
  weeklyLine: ['A hard mixed round'],
  doneToday: ['done'],
  phone: ['Your phone'],
  phoneLine: ['Wallpapers and badges'],
  wallpaperLine: ['A new wallpaper or badge opens every few rounds. Wallpapers only change the look.'],
  worldWallpaper: ['World colours'],
  badges: ['Badges'],
  noBadges: ['Clear rounds to win badges.'],
  close: ['Close'],
  new_trick: ['New trick in this world'],
  new_wallpaper: ['New wallpaper'],
  new_badge: ['New badge'],
  board: ['Leaderboard'],
  settings: ['Settings'],
  world_1: ['Text messages'],
  world_2: ['Chat messages'],
  world_3: ['Payment requests'],
  world_4: ['QR codes'],
  world_5: ['Phone calls'],
  world_6: ['KYC and account updates'],
  world_7: ['Jobs and tasks'],
  world_8: ['Prizes and quick loans'],
  world_9: ['Parcels and fake officers'],
  world_10: ['Family emergencies'],
  kind_sms: ['Text message'],
  kind_chat: ['Chat'],
  kind_collect: ['Payment'],
  kind_qr: ['QR code'],
  kind_call: ['Phone call'],
  kind_kyc: ['Account update'],
  kind_job: ['Job offer'],
  kind_prize: ['Prize or loan'],
  kind_courier: ['Parcel or officer'],
  kind_family: ['Family'],
  payRequest: ['Payment request: money goes OUT'],
  received: ['Money received'],
  payBtn: ['Pay'],
  declineBtn: ['Decline'],
  scanToPay: ['Scanning a QR always PAYS someone'],
  onCall: ['On a call · what the caller says'],
  // clues: what gives a message away
  clue_sender: ['From an unknown number, not the bank’s own sender name'],
  clue_rush: ['It rushes you ("today", "in 2 hours")'],
  clue_link: ['A link to "fix" something'],
  clue_otp: ['It asks for your OTP'],
  clue_pin: ['It asks for your UPI PIN'],
  clue_collect: ['A collect request: paying it sends money out'],
  clue_prize: ['A prize you never entered'],
  clue_fee: ['You must pay a fee first'],
  clue_screen: ['It asks you to install a screen-sharing app'],
  clue_threat: ['A threat (cut power, block account, arrest)'],
  clue_newnum: ['"New number" asking for money'],
  clue_tooGood: ['Too good to be true'],
  clue_qrPay: ['Scanning a QR code is only ever for paying'],
  clue_contacts: ['The app wants your contacts and photos'],
  clue_voice: ['A voice can be copied'],
  clue_fakeCredit: ['Money "sent by mistake"'],
  clue_secret: ['It tells you to keep it secret'],
  clue_verify: ['Might be real: check on a number you already have'],
  clue_lookalike: ['An address that only looks like the bank’s'],
  clue_apk: ['An app file (APK) sent in a chat'],
  clue_card: ['It asks for your card number or expiry'],
  clue_amount: ['The amount is not what you owe'],
  clue_qrName: ['The name after scanning isn’t who you mean to pay'],
  clue_mule: ['Passing on other people’s money is a crime'],
};

// Hindi, Telugu, Tamil and Kannada (for a native speaker to check) join the English
for (const [k, row] of Object.entries(LANG_ROWS)) if (T[k]) T[k] = [T[k][0], ...row];

const IDX: Record<Lang, number> = { en: 0, hi: 1, te: 2, ta: 3, kn: 4 };

export function tr(lang: Lang, key: string, vars: Record<string, string | number> = {}): string {
  const row = T[key];
  let s = row ? (row[IDX[lang] ?? 0] || row[0]) : key;
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export function useScamT() {
  const [lang, setL] = useState<Lang>(getLang);
  useEffect(() => {
    const on = (e: Event) => setL((e as CustomEvent).detail as Lang);
    window.addEventListener('awaaz-lang', on);
    return () => window.removeEventListener('awaaz-lang', on);
  }, []);
  return { lang, t: (key: string, vars?: Record<string, string | number>) => tr(lang, key, vars) };
}
