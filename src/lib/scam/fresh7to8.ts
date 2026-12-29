/**
 * UPI Scam Buster — round 3: more wordings of the messages of worlds 7 and 8 (ALT, the same trick told another
 * way) and new messages (NEW): scams from a harmless-looking sender, safe messages from a plain number, safe
 * "near misses" and look-alike addresses. Made-up names only; every message passes the safety check.
 * For the cyber-safety reader to check, with the rest of the messages.
 */
import type { Pattern } from './content';

// and world 8 (prizes and quick loans). All names come from slots; nothing real is named.

export const ALT: Record<string, { from?: string; body: string; why?: string }[]> = {
  // ---------------- World 7: jobs and tasks
  jb_like: [
    { body: 'Hi! We are hiring from home 🙂 Just like 10 videos a day and get {small} daily. No skills needed. Register: {fake}' },
    { body: 'Earn while you scroll! {small} every day for liking short videos on your phone. Sign up at {fake} and start today.' },
  ],
  jb_task_deposit: [
    { body: 'Well done on 3 tasks! The next one is a premium task. Add {amt} first and you get {big} back by tonight.' },
    { body: 'Dear member, your {big} earnings are locked. To unlock them, finish the merchant task by depositing {amt}.' },
  ],
  jb_reg_fee: [
    { body: 'Dear candidate, your profile is shortlisted for a back-office job. Send {small} for the joining kit to confirm your seat.' },
    { body: 'Hello, data entry work is confirmed for you. Only one step left: {small} registration on {pay}. ID card and letter come after payment.' },
  ],
  jb_abroad: [
    { body: 'Urgent hiring abroad! Big salary, free visa and flight. Send {amt} for medical and papers by tonight to book your seat.' },
    { body: 'Last 2 posts left for a hotel job abroad, free stay and food. Pay {amt} medical charges today or the seat goes to the next person.' },
  ],
  jb_mule: [
    { body: 'Simple online job: payments come to your bank account, you send them to our vendors on {pay} and keep 10%. Earn {amt} a week.' },
    { body: 'Work from home, no skill needed! Use your account for our client transfers: money comes in, you pass it on, and earn {amt} weekly.' },
  ],
  jb_reviews: [
    { body: 'Get {small} for every 5-star review of hotels and shops. To activate your reviewer ID, pay a one-time {small}.' },
    { body: 'Review job selected ✅ You will rate restaurants online. First step: a {small} charge to open your account.' },
  ],
  jb_interview_app: [
    { body: 'Hello, the interview runs on our own app. Install the app file attached here and press Allow for SMS and contacts.' },
    { body: 'Before your online test, download our test app from this chat. It needs to read your messages and phone contacts to start.' },
  ],
  c_jb_personal: [
    { body: 'Good morning, calling from {shop} HR about your job application. Can you come for a face-to-face round on {date}, 10 AM? No charges.' },
    { body: 'Hi, this is the hiring team at {shop}. We liked your CV. Please come to our office tomorrow at 3 PM for a short interview.' },
  ],
  ok_jb_interview: [
    { body: 'Hello, we got your application. Please come for an interview on {date} at our office. There is no fee at any stage.' },
    { body: 'Your interview is fixed for {date}. Reply to this email if you need another time. We never ask candidates for money.' },
  ],
  ok_jb_offer: [
    { body: 'Welcome aboard! Your first day is {date}. Bring your ID, two photos and your certificates to the HR desk.' },
    { body: 'Congratulations! Joining date is {date}, 9:30 AM. Please bring your ID proof and mark sheets. See you soon.' },
  ],
  ok_jb_fair: [
    { body: 'Free job fair on {date} at the town hall, 10 AM to 4 PM. Many local companies. Bring copies of your CV.' },
    { body: 'Looking for work? Meet employers face to face at the town hall on {date}. No entry fee, no registration charge.' },
  ],
  ok_jb_referral: [
    { body: 'Hey, there’s an opening in my team! Apply on the company’s own careers page and tell me, I’ll refer you. No money involved.' },
    { body: 'Saw you’re looking for a job. My company has posts open. Apply on their website directly and ping me when you do.' },
  ],

  // ---------------- World 8: prizes and quick loans
  pz_lottery: [
    { body: 'Congratulations! Your mobile number is the lucky winner of {big}. Send {small} processing tax to get the money.' },
    { body: 'Dear winner, a {big} lucky draw prize is kept in your name. Clear the {small} tax today and it reaches your account.' },
  ],
  pz_tv_show: [
    { body: 'Caller: Namaste! You are today’s lucky viewer of our TV game show and won {big}. Just send {small} file charges to me.' },
    { body: 'Caller: Sir, our quiz show picked your number. The prize is {big}! Before we send it, pay {small} for release and paperwork.' },
  ],
  pz_loan_app: [
    { body: 'Need {amt} now? Get it in 2 minutes, no salary slip, no checks! Install our app and allow contacts and gallery to apply.' },
    { body: 'Loan approved for everyone! {amt} in your account today. Just download the app file and give it access to contacts and photos.' },
  ],
  pz_loan_threat: [
    { body: 'Last warning. Pay {amt} in 2 hours or your photos go to all your contacts and family.' },
    { body: 'We have your contact list. If {amt} is not paid today, everyone in it gets a message calling you a cheat.' },
  ],
  pz_free_phone: [
    { body: 'Big giveaway! {shop} is giving free phones to 100 lucky people and you are one! Pay {small} shipping at {fake} to get it.' },
    { body: 'Hi, you won a free phone in the {shop} festive offer 🎁 Only {small} delivery charge. Book now: {fake}' },
  ],
  pz_scratch: [
    { body: 'Your scratch card is unlocked 🎉 Press Pay to get the prize in your account.' },
    { body: 'Lucky you! A prize is waiting from your scratch card. Approve this to collect it.' },
  ],
  pz_limit: [
    { body: '{bank} credit card: you can get a higher limit of {big}. Tell us the OTP you receive in 2 minutes to activate it.' },
    { body: 'Good news! Your card limit upgrade to {big} is approved. Just share the code sent to your phone to confirm.' },
  ],
  pz_gold: [
    { body: 'Invest {amt} in our gold plan and get 2 times back in just 90 days. Zero risk, sure return!' },
    { body: 'Friends are doubling money in 3 months with our gold scheme. Put in {amt} today, take double home. Guaranteed.' },
  ],
  c_pz_shop_draw: [
    { body: 'About your {shop} lucky draw coupon: "Congratulations, you won a gift voucher! To claim it, call {num2}."' },
    { body: 'Remember the coupon you filled at {shop}? You won a prize in the draw! Ring {num2} to fix a time to collect it.' },
  ],
  ok_pz_cashback: [
    { body: '₹25 cashback received for your {shop} payment. It is already in your balance.' },
    { body: 'Nice! You got ₹25 back on your payment at {shop}. Added to your account, no action needed.' },
  ],
  ok_pz_bank_loan: [
    { body: 'Pre-approved personal loan offer for you. Check it any time in the {bank} app. No need to reply.' },
    { body: 'A loan offer is ready on your account if you ever need it. Visit a branch or open the {bank} app to see the details.' },
  ],
  ok_pz_voucher: [
    { body: 'Thank you for shopping! Use this ₹50 voucher on your next bill.' },
    { body: '₹50 off next time: show this bill at the counter on your next visit.' },
  ],
  ok_pz_points: [
    { body: 'You have 1,240 reward points on your card. Use them in the {bank} app whenever you like.' },
    { body: 'Reward points update: 1,240 points. Open the {bank} app to see what you can get.' },
  ],
};

export const NEW: Pattern[] = [
  // ================= World 7: jobs and tasks
  // a) harmless-looking sender
  { id: 'n7_fakeid_careers', kind: 'job', verdict: 'scam', title: 'Bank “careers” look-alike sender', from: '{fakeid}', from_round: 15,
    body: '{bank} Careers: you are shortlisted for a back-office job. Confirm your seat by paying {small} at {fake} before 6 PM.',
    clues: ['fakeSender', 'fee', 'link', 'rush'],
    why: 'The sender name is one letter off the bank’s real one, and no real job asks for a fee by link. Ignore it and check jobs on the bank’s own site.' },
  { id: 'n7_hacked_referral', kind: 'job', verdict: 'scam', title: 'Friend’s account asks for your code', from: '{name} (saved contact)', from_round: 50,
    body: 'Hey! My company pays {small} for each referral 😄 I’m adding you to the job portal now, just send me the code you get by SMS.',
    clues: ['hacked', 'otp'],
    why: 'A friend’s account can be taken over. Nobody needs your SMS code to refer you: it is an OTP that unlocks your account. Call {name} on their saved number.' },
  // b) safe plain number
  { id: 'n7_ok_guard', kind: 'job', verdict: 'safe', title: 'Security guard at the interview office', from: '{num}', from_round: 3,
    body: 'Namaste, security desk at {shop} office here. You are coming for the 11 AM interview? Please collect your visitor pass at gate 2.',
    clues: [], why: 'Safe: it only tells you where to go and asks for nothing, no money, no code, no link.' },
  { id: 'n7_ok_teamlead', kind: 'job', verdict: 'safe', title: 'New team lead says hello', from: '{num}', from_round: 30,
    body: 'Hi, I’m {name}, your team lead at {shop}. Welcome to the team! See you on {date} at 10 AM. Save my number 🙂',
    clues: [], why: 'Safe: a hello with your joining date. It asks for no money, code or app.' },
  // c) near misses
  { id: 'n7_ok_payroll', kind: 'job', verdict: 'safe', title: 'Salary account added by employer', from: '{bankid}', from_round: 8,
    body: 'Payroll alert: {shop} has added your a/c XX{last4} for salary. Not you? Call the number on the back of your card.',
    clues: [], why: 'Safe: the bank’s own sender name, no link, and it tells you to call the number on your own card.' },
  { id: 'n7_ok_hr_lastday', kind: 'job', verdict: 'safe', title: 'Urgent joining reminder from HR', from: '{shop} HR', from_round: 120,
    body: 'Reminder: joining is TOMORROW, 9:30 AM. Bring a cancelled cheque for your salary account to the HR desk. We never ask for money or OTPs.',
    clues: [], why: 'Safe: it sounds urgent, but it is from the company you joined, you hand papers over in person, and nothing is paid or shared by phone.' },
  // d) look-alike address
  { id: 'n7_lookalike_salary', kind: 'job', verdict: 'scam', title: 'First salary on hold, log in to release', from: '{num}', from_round: 1,
    body: '{bank} payroll: salary from your new job is on hold. Log in at {lookalike} to release it before 5 PM.',
    clues: ['lookalike', 'link', 'sender', 'rush'],
    why: 'The address only looks like the bank’s, and a bank doesn’t write from a phone number. Check your salary in your own bank app.' },
  { id: 'n7_lookalike_wfh', kind: 'job', verdict: 'scam', title: 'Work-from-home kit, sign in with net banking', from: 'Job alert (email)', from_round: 80,
    body: 'Your work-from-home application is approved by {bank} Jobs Desk. Sign in at {lookalike} with your net banking login to get your joining kit.',
    clues: ['lookalike', 'link'],
    why: 'A job never needs your net banking login, and the address only looks like the bank’s. Never type bank details on a link from a message.' },

  // ================= World 8: prizes and quick loans
  // a) harmless-looking sender
  { id: 'n8_fakeid_points', kind: 'prize', verdict: 'scam', title: 'Points expire, share the OTP', from: '{fakeid}', from_round: 30,
    body: '{bank}: your reward points worth {small} expire tonight. Redeem them now by replying with the OTP sent to your phone.',
    clues: ['fakeSender', 'otp', 'rush'],
    why: 'Look closely: the sender name is one letter off the bank’s. Points are used in your own app, and no one real asks for your OTP.' },
  { id: 'n8_hacked_vote', kind: 'prize', verdict: 'scam', title: 'Friend wants a vote with your PIN', from: '{name} (saved contact)', from_round: 80,
    body: 'Please vote for me in a photo contest, I can win {big}! 🙏 Log in at {fake} with your {pay} number and PIN, takes 1 minute.',
    clues: ['hacked', 'link', 'pin'],
    why: 'Your friend’s account may be hacked. No vote needs your UPI PIN, which only sends money out. Call {name} on their saved number.' },
  // b) safe plain number
  { id: 'n8_ok_neighbour_raffle', kind: 'prize', verdict: 'safe', title: 'Neighbour invites you to a society raffle', from: '{num}', from_round: 1,
    body: 'Hi, {name} from 4B here, the new number. Society Diwali raffle is tomorrow in the hall, entry is free. Kids get sweets 🙂',
    clues: [], why: 'Safe: an invite to a free event in your building. It asks for no money, code or link.' },
  { id: 'n8_ok_hamper', kind: 'prize', verdict: 'safe', title: 'Shop hamper you won at the counter', from: '{num}', from_round: 50,
    body: 'Bhaiya, delivery from {shop} here. The hamper you won at the counter yesterday is at your gate. Nothing to pay, just take it.',
    clues: [], why: 'Safe: you won it in person at the shop, and the delivery person asks for nothing, no fee, no code.' },
  // c) near misses
  { id: 'n8_ok_emi', kind: 'prize', verdict: 'safe', title: 'Loan EMI due tomorrow', from: '{bankid}', from_round: 8,
    body: 'Last day tomorrow: loan EMI of {small} is due on {date}. Pay in the {bank} app or at any branch. Ignore if already paid.',
    clues: [], why: 'Safe: it sounds urgent, but it’s the bank’s own sender name, it has no link, and it sends you to your own app or branch.' },
  { id: 'n8_ok_limit', kind: 'prize', verdict: 'safe', title: 'Card limit raised as you asked', from: '{bankid}', from_round: 120,
    body: 'Your card ending XX{last4} limit is now {amt}, as you asked in the app. Not you? Call the number on the back of your card. Details at {site}',
    clues: [], why: 'Safe: from the bank’s own sender name, about a change you asked for, and it points to the number on your card and the bank’s real address.' },
  // d) look-alike address
  { id: 'n8_lookalike_loan', kind: 'prize', verdict: 'scam', title: 'Zero-interest loan on a look-alike site', from: '{num}', from_round: 3,
    body: '{bank} pre-approved loan of {big} at 0% interest! Accept it today at {lookalike}, the offer ends at midnight.',
    clues: ['lookalike', 'link', 'sender', 'rush', 'tooGood'],
    why: 'No bank lends at 0% by text from a phone number, and the address only looks like the bank’s. See real offers in your bank app.' },
  { id: 'n8_lookalike_voucher', kind: 'prize', verdict: 'scam', title: 'Festive voucher wants your card', from: 'Festive offer (email)', from_round: 15,
    body: 'Diwali bonanza from {bank}: claim your {small} gift voucher at {lookalike}. Log in with your card number and expiry.',
    clues: ['lookalike', 'link', 'card', 'prize'],
    why: 'The address only looks like the bank’s, and a gift never needs your card number. Close it and open your bank app instead.' },
];
