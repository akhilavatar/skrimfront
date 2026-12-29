/**
 * UPI Scam Buster — round 3: more wordings of the messages of worlds 3 and 4 (ALT, the same trick told another
 * way) and new messages (NEW): scams from a harmless-looking sender, safe messages from a plain number, safe
 * "near misses" and look-alike addresses. Made-up names only; every message passes the safety check.
 * For the cyber-safety reader to check, with the rest of the messages.
 */
import type { Pattern } from './content';

// Made-up names only, through slots; all wording is our own.

export const ALT: Record<string, { from?: string; body: string; why?: string }[]> = {
  // ---------------- World 3: payment requests
  pr_refund_pin: [
    { body: 'Your return is approved. To get {small} back in your account, tap Pay and enter your UPI PIN.' },
    { body: 'Order cancelled by the seller. Refund of {small} is waiting: approve this request with your PIN and it comes to you.' },
  ],
  pr_cashback: [
    { body: '🎉 Lucky user! {small} cashback unlocked for you. Tap Pay to add it to your account.' },
    { body: 'Your scratch card won cashback! Approve this request now to claim it before it goes.' },
  ],
  pr_buyer_advance: [
    { body: 'Booking amount for your old fridge. Accept this and put your PIN, the money will reach you.' },
    { body: 'Bhaiya, advance for the laptop as promised. Just approve with your PIN to receive it.' },
  ],
  pr_screenshot: [
    { body: 'Paid {amt} for the AC, screenshot sent ✅ Oops, I typed {small} extra. Kindly return it on {pay}, I’m short this month.' },
    { body: 'Check the screenshot, payment done! But I sent {small} more than the price by mistake. Please send that back quickly 🙏' },
  ],
  pr_verify_one: [
    { body: 'Your {big} loan is pre-approved! Only ₹1 to confirm your account. Pay now, money in 10 minutes.' },
    { body: 'No papers, no checks: {big} instant loan. Just pay ₹1 as account verification to unlock it.' },
  ],
  pr_wrong_amount: [
    { body: 'Thank you for shopping! Total bill {small}. Tap Pay to finish.' },
    { body: 'Order total: {small}. Approve this request to confirm your delivery slot.' },
  ],
  pr_bijli: [
    { body: 'Last notice: your electricity will be disconnected within 1 hour. Pay this pending bill now to stop it.' },
    { body: 'Bijli bill overdue! The line man is coming to cut your connection in 60 minutes. Pay immediately.' },
  ],
  c_pr_rent: [
    { body: 'Hi, rent for this month please. My old bank account is closed, so pay on this one from now.' },
    { body: 'Please send the rent on this request. I changed my bank, the old account won’t work any more.' },
  ],
  ok_pr_shop: [
    { body: 'Order #3187, total {small}. Pay here to confirm it, or pay at pickup.' },
    { body: 'Thanks for your order! Bill amount {small}. Approve to complete the payment.' },
  ],
  ok_pr_split: [
    { body: 'Cab fare from last night, your part 🚕' },
    { body: 'Your share of the birthday cake 🎂 thanks!' },
  ],
  ok_pr_received: [
    { body: '{name} sent you {small}. It is already in your account, nothing to do.' },
    { body: 'Money in! {small} received from {name}. Note: "for the movie tickets".' },
  ],
  ok_pr_autopay: [
    { body: 'Reminder: the monthly autopay of {small} you set up will run on {date}. To stop or change it, open your {pay} app.' },
    { body: '{bank}: As set up by you, {small} will be paid for your electricity bill on {date}. No action needed. Manage autopay in the {pay} app.' },
  ],

  // ---------------- World 4: QR codes
  qr_prize: [
    { body: 'Congrats! You won {amt} in our lucky draw 🎉 Scan the QR below to get the money in your account.' },
    { body: 'Your number was picked for a {amt} prize. Just scan this code and the amount will be credited.' },
  ],
  qr_buyer: [
    { body: 'I’ll take your fridge. Sending a QR now: scan it and put your UPI PIN, the {amt} will come to you.' },
    { body: 'Payment for your old phone: scan my QR and enter PIN to receive {amt}. Quick please, I’m at work.' },
  ],
  qr_sticker: [
    { body: 'You pay at {shop}. After scanning, the payee name is "{name}". The shop board says "{shop}".' },
    { body: 'The QR card on the {shop} counter looks newly stuck. Scanning it shows "{name}", not the shop.' },
  ],
  qr_parking: [
    { body: 'No parking fine: {small}. Pay by scanning this QR within 30 minutes, else your vehicle will be towed away.' },
    { body: 'Wrong parking! Fine {small}. Scan and pay in 30 min or the towing van will come.' },
  ],
  qr_refund: [
    { body: 'We are sorry for the damaged item. To get your {small} back, please scan this QR and approve.' },
    { body: 'Refund approved ✅ Scan the QR we sent to receive {small} in your account.' },
  ],
  qr_feedback: [
    { body: 'Rate your bus ride! Scan this QR and get {small} cashback instantly.' },
    { body: 'Win {small} cashback for one minute of feedback. Just scan here 👇' },
  ],
  c_qr_brother: [
    { body: 'You scan at {shop}. The payee shows "{name}", a person. The boy at the counter says the owner changed it this week.' },
    { body: 'The QR at {shop} now pays "{name}". The new helper says: "It’s sir’s brother, same thing, just pay."' },
  ],
  ok_qr_shop: [
    { body: 'At {shop}, you scan the QR on the counter. The name reads "{shop}" and you enter {small}, your bill total.' },
    { body: 'Your groceries come to {small}. You scan the shop’s QR, see "{shop}" and type the amount yourself.' },
  ],
  ok_qr_tea: [
    { body: 'Two cutting chai, ₹20. You scan the stall’s QR, it shows the stall’s name, and you type ₹20.' },
    { body: 'You scan the QR at the tea stall. The name matches the stall and you pay ₹20 for two teas.' },
  ],
  ok_qr_friend: [
    { body: '{name} opens their QR on the phone so you can pay back {small} for the hotel room you shared.' },
    { body: 'At the café, {name} holds up their QR. Sitting right there, you pay your {small} share of the trip.' },
  ],
  ok_qr_bill: [
    { body: 'You scan the QR printed on your bill from {office}. It shows "{office}" and {small}, the same as the bill.' },
    { body: 'Paying your bill from {office}: the printed QR shows the name "{office}" and exactly {small}, the amount on the bill.' },
  ],
};

export const NEW: Pattern[] = [
  // ---------------- World 3: payment requests
  // a) harmless-looking sender, still a scam
  { id: 'n3_fakeid_refund', kind: 'collect', verdict: 'scam', title: 'Look-alike bank sends a "refund" request', from: '{fakeid}',
    amount: '{small}', screen: 'request', from_round: 8,
    body: '{bank}: Refund of {small} for your failed payment. Approve this request with your UPI PIN to get it back.',
    clues: ['fakeSender', 'collect', 'pin'],
    why: 'The sender name only looks like the bank’s, and a refund never needs you to approve a request or enter a PIN. Check your balance in your own bank app.' },
  { id: 'n3_hacked_code', kind: 'chat', verdict: 'scam', title: 'Friend’s account asks for your code', from: '{name} (saved contact)', from_round: 50,
    body: 'Hey, I sent a request to your number by mistake and a code just came to you. Send me that code so I can cancel it? 🙏',
    clues: ['hacked', 'otp'],
    why: 'Someone may be using {name}’s account. A code sent to your phone is only for you: sharing it lets them into your account. Call {name} on their saved number.' },
  // b) plain number, nothing risky
  { id: 'n3_safe_delivery', kind: 'chat', verdict: 'safe', title: 'Delivery person at the gate', from: '{num}', from_round: 1,
    body: 'Hello, I’m at your gate with the {shop} parcel. It’s already paid, just come down to collect it.',
    clues: [], why: 'Safe: a delivery person letting you know they’re here. Nothing to pay, no link, no code.' },
  { id: 'n3_safe_plumber', kind: 'chat', verdict: 'safe', title: 'Plumber confirms a time', from: '{num}', from_round: 30,
    body: 'Namaste ji, plumber here. Coming tomorrow at 11 AM to fix the kitchen tap. You can pay after the work is done.',
    clues: [], why: 'Safe: someone you called confirming a time, and you pay only after the work, in person.' },
  // c) real messages that sound like scams
  { id: 'n3_real_declined', kind: 'sms', verdict: 'safe', title: 'Bank confirms you declined a request', from: '{bankid}', from_round: 3,
    body: '{bank}: You declined a payment request of {amt} from an unknown UPI ID. Good! See all requests any time in the {bank} app.',
    clues: [], why: 'Safe: the bank’s own sender name, it only tells you what you did, and it sends you to your own app.' },
  { id: 'n3_real_site', kind: 'sms', verdict: 'safe', title: 'Bank tip with its real address', from: '{bankid}', from_round: 80,
    body: 'Money never needs your PIN to come in. If a request says "approve to receive", decline it. More tips on {site} or in the {bank} app.',
    clues: [], why: 'Safe: from the bank’s own sender name, it asks for nothing and points to the bank’s real address and app.' },
  // d) look-alike address
  { id: 'n3_lookalike_limit', kind: 'sms', verdict: 'scam', title: 'UPI limit cut, fix it on a look-alike site', from: '{num}', from_round: 15,
    body: '{bank}: Your UPI limit is reduced to ₹0. Restore it within 24 hours at {lookalike}',
    clues: ['lookalike', 'link', 'sender', 'rush'],
    why: 'The address only looks like the bank’s, it comes from a phone number and it rushes you. Check your limit in your bank’s own app.' },
  { id: 'n3_lookalike_collect', kind: 'collect', verdict: 'scam', title: 'Request plus a look-alike "refund page"', from: 'UPI Help Desk',
    amount: '{small}', screen: 'request', from_round: 120,
    body: 'Pending refund. Approve this request, then finish at {lookalike} to get your {small} back.',
    clues: ['lookalike', 'link', 'collect'],
    why: 'Approving a request sends money out, and the page only looks like the bank’s. Refunds come in by themselves. Decline it.' },

  // ---------------- World 4: QR codes
  // a) harmless-looking sender, still a scam
  { id: 'n4_fakeid_qr', kind: 'qr', verdict: 'scam', title: 'Look-alike bank sends a QR to "verify"', from: '{fakeid}', from_round: 50,
    body: '{bank}: Your account is on hold. Scan the attached QR today to verify and open it again.',
    clues: ['fakeSender', 'qrPay', 'rush'],
    why: 'The sender name only looks like the bank’s, and scanning a QR only ever pays someone. Open your bank’s own app to check your account.' },
  { id: 'n4_hacked_qr', kind: 'qr', verdict: 'scam', title: 'Friend’s account sends a "free money" QR', from: '{name} (saved contact)', from_round: 8,
    body: 'Scan this QR and enter your PIN, it gives {small} free on {pay}! I just got mine 😄',
    clues: ['hacked', 'qrPay', 'pin', 'tooGood'],
    why: 'Someone may be using {name}’s account. Scanning a QR and entering your PIN pays them. Call {name} on their saved number.' },
  // b) plain number, nothing risky
  { id: 'n4_safe_cab', kind: 'qr', verdict: 'safe', title: 'Cab driver at the gate', from: '{num}', from_round: 1,
    body: 'Your cab driver here, I’m at gate 2 in a white car. Pay cash or scan my QR when we reach.',
    clues: [], why: 'Safe: the driver of a ride you booked. You pay at the end, for a ride you took.' },
  { id: 'n4_safe_vendor', kind: 'qr', verdict: 'safe', title: 'Vegetable seller changes timing', from: '{num}', from_round: 80,
    body: 'Sabziwala here. From tomorrow I’ll come at 8 AM. Pay as usual, cash or the QR on my cart.',
    clues: [], why: 'Safe: a seller you know, nothing asked now, and you pay in person for what you buy.' },
  // c) real messages that sound like scams
  { id: 'n4_real_scanpay', kind: 'sms', verdict: 'safe', title: 'Bank alert after you scanned and paid', from: '{bankid}', from_round: 3,
    body: 'You paid {small} to {shop} by scanning a QR on {date}. Not you? Call the number on the back of your card.',
    clues: [], why: 'Safe: the bank’s own sender name, no link, and it tells you to call the number on your card.' },
  { id: 'n4_real_office', kind: 'sms', verdict: 'safe', title: 'Bill reminder with a printed QR', from: '{officeid}', from_round: 30,
    body: 'Your bill of {small} is due this week. Pay by the QR printed on your bill, in your {pay} app, or at {office}.',
    clues: [], why: 'Safe: the office’s own sender name, no link, no threat, and you pay the usual ways.' },
  // d) look-alike address
  { id: 'n4_lookalike_poster', kind: 'qr', verdict: 'scam', title: 'ATM poster with a look-alike address', from: 'Poster at the ATM', from_round: 15,
    body: '{bank} notice: scan this QR or visit {lookalike} to update your KYC and keep your card working.',
    clues: ['lookalike', 'link', 'qrPay'],
    why: 'The address only looks like the bank’s, and a QR is only for paying. Update details in your bank’s own app or at a branch.' },
  { id: 'n4_lookalike_sticker', kind: 'qr', verdict: 'scam', title: 'Shop QR "expiring", get a new one', from: '{num}', from_round: 120,
    body: 'Your {bank} shop QR sticker expires Sunday. Download the new one at {lookalike} or payments will stop.',
    clues: ['lookalike', 'link', 'sender', 'rush'],
    why: 'Shop QR codes don’t expire, the address only looks like the bank’s and it comes from a phone number. Ask at your bank branch.' },
];
