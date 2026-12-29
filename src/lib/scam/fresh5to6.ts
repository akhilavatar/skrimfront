/**
 * UPI Scam Buster — round 3: more wordings of the messages of worlds 5 and 6 (ALT, the same trick told another
 * way) and new messages (NEW): scams from a harmless-looking sender, safe messages from a plain number, safe
 * "near misses" and look-alike addresses. Made-up names only; every message passes the safety check.
 * For the cyber-safety reader to check, with the rest of the messages.
 */
import type { Pattern } from './content';

// and world 6 (KYC and account updates). Made-up names only, through the slots.

export const ALT: Record<string, { from?: string; body: string; why?: string }[]> = {
  // ---------------- World 5: phone calls
  cl_bank_officer: [
    { body: 'Caller: Sir, {bank} fraud team here. Someone is using your card right now! Quickly read me the full card number and the code we just sent you.' },
    { body: 'Caller: Madam, your {bank} debit card stops working in one hour. I can renew it on this call. Just tell me the card number, expiry and the OTP you get.' },
  ],
  cl_screen_share: [
    { body: 'Caller: Ji, your refund is stuck in our system. Download the screen-sharing app I’m telling you about, then I can see your screen and push it through.' },
    { body: 'Caller: Hello, {shop} support. To fix your order problem fast, please install this screen-sharing app and tell me the number it shows.' },
  ],
  cl_meter: [
    { body: 'Caller: Electricity office here. Your bill shows unpaid and our linemen will cut your line in one hour. Send {small} to my {pay} and I’ll stop them.' },
    { body: 'Caller: Last warning from the bijli office. Power goes off tonight at 9:30. Pay the {small} balance to me on {pay} right now and it stays on.' },
  ],
  cl_insurance: [
    { body: 'Caller: Congratulations, sir! Your policy has matured and {big} is waiting for you. Just pay a small {small} release fee today and we transfer it.' },
    { body: 'Caller: Madam, we found an unclaimed bonus of {big} on an old policy you forgot about. Pay a one-time {small} file charge and it is all yours.' },
  ],
  cl_press9: [
    { body: 'Recorded voice: Your number is linked to illegal activity and will be blocked in 2 hours. Press 9 now to speak to the officer.' },
    { body: 'Recorded voice: Final notice. Your mobile service ends today. To stop this, press 9 and talk to our team.' },
  ],
  cl_sent_mistake: [
    { body: 'Caller: Bhaiya, sorry to disturb. My son sent {amt} to your number instead of mine. You got the message, no? Please return it, it’s his college fees.' },
    { body: 'Caller: Hello ji, {amt} went to your account by mistake from my {pay}. Check your SMS and send it back to this number, please.' },
  ],
  cl_search_care: [
    { body: 'You found a "{courier} helpline" in a web search and called it. Caller: Pay a {small} re-delivery charge and install this screen-sharing app so I can help.' },
    { body: 'You called a {bank} care number from a search page. Caller: For your refund, first pay {small} as a check charge, then install the screen-sharing app I name.' },
  ],
  c_cl_uncle: [
    { body: 'Caller: Arre beta, it’s your mama! New phone, can’t talk long, the voice is breaking. My wallet got stolen at the station, can you send {small} for the ticket?' },
    { body: 'Caller: Beta, uncle here, calling from a friend’s phone. The line keeps cutting. Can you send {small} on {pay} for the bus? I’ll explain later.' },
  ],
  ok_cl_delivery: [
    { body: 'Caller: Hi, {courier} here with your parcel. The gate is closed, can you tell the guard to let me in?' },
    { body: 'Caller: Madam, your {courier} delivery is downstairs. Shall I leave it with the watchman or will you come down?' },
  ],
  ok_cl_bank_real: [
    { body: 'You called the number on the back of your card. Bank staff: Your card is now blocked as you asked. A new one will come by post. We never ask for your OTP.' },
    { body: 'You called the number on your card about a wrong charge. Bank staff: I have raised a complaint for you. Never share your PIN or OTP with anyone, even us.' },
  ],
  ok_cl_clinic: [
    { body: 'Caller: Hello, calling from the clinic. Doctor is on leave tomorrow, can we shift your visit to Saturday morning?' },
    { body: 'Caller: Reminder from the clinic: your check-up is tomorrow at 11. Please come 10 minutes early. You can pay at the desk.' },
  ],
  ok_cl_friend: [
    { body: 'Caller: Yaar, stuck in traffic, I’ll be 15 minutes late. Start the movie without me, I’ll catch up!' },
    { body: 'Caller: Happy birthday! 🎂 Calling early before your phone gets busy. Party at your place tonight, right?' },
  ],

  // ---------------- World 6: KYC and account updates
  ky_link: [
    { body: 'Dear {bank} user, your account will be FROZEN at midnight as your KYC is pending. Upload your ID proof now: {fake}' },
    { body: 'KYC ALERT: {bank} has paused your debit card. Finish KYC in the next 2 hours at {fake} or your account gets closed.' },
  ],
  ky_video: [
    { body: 'KYC officer: Your re-KYC is due today. Hold your debit card up to the camera, both sides, so I can match the number. Quickly please.' },
    { body: 'Quick video KYC in 5 minutes or your account locks. Keep your ID and debit card ready, and show the card’s back clearly to the camera.' },
  ],
  ky_sim: [
    { body: 'FREE 5G upgrade with double data! SMS back the long number printed on your SIM card. Special offer, please keep it to yourself.' },
    { body: 'Congrats, your number is chosen for free 5G. Send the long number from the back of your SIM to switch on. Don’t share this message with anyone.' },
  ],
  ky_tax: [
    { body: 'ALERT: your tax number is not linked. Your bank account will be stopped from {date}. Link it in 2 minutes: {fake}' },
    { body: 'Your salary credits will be held because your tax number is not linked to your account. Link it here today: {fake}' },
  ],
  ky_app_link: [
    { body: 'Your {bank} app is out of date and will be blocked tonight. Install the new app file from {lookalike} to keep using it.' },
    { body: '{bank}: new secure app released. The old app stops on {date}. Download the update file directly here: {fake}' },
  ],
  ky_pension: [
    { body: 'Dear pensioner, your life certificate is pending. Pension will stop from tomorrow. Submit it online now, fee {small}: {fake}' },
    { body: 'Pension alert: TODAY is the last day for your life certificate. Pay {small} at {fake} and it is done from home, no queue.' },
  ],
  ky_email: [
    { from: '{bank} Security <alerts@{lookalike}>',
      body: 'Someone tried to log in to your {bank} account from a new phone. If this was not you, secure your account within 15 minutes: {lookalike}' },
    { body: 'Your net banking password expires today. Keep the same password by confirming here before 6 PM: {fake}' },
  ],
  c_ky_unknown_number: [
    { body: 'Dear customer, your re-KYC is pending. Do not share anything by email. Please call our branch on the number below to fix a visit.' },
    { body: 'Hello from your home branch. Your KYC papers are old. Please ring the branch number in this email and we will tell you what to bring.' },
  ],
  ok_ky_reminder: [
    { body: 'Reminder: KYC update due on {date}. Do it in the {bank} app under Profile, or visit any branch with your ID. We never send KYC links.' },
    { body: '{bank}: your KYC needs a refresh before {date}. Please visit a branch or use our app. Ignore any call or SMS asking for your details.' },
  ],
  ok_ky_done: [
    { body: 'Thank you. Your KYC documents were checked and your account is fully active. No action needed.' },
    { body: '{bank}: re-KYC done on {date}. You don’t need to send anything more.' },
  ],
  ok_ky_letter: [
    { body: 'Dear customer, our records show your address proof is old. Please visit the branch with a new one, Monday to Saturday.' },
    { body: 'Your KYC update is due. Bring one photo ID and a passport-size photo to the branch counter. There is no fee.' },
  ],
  ok_ky_store: [
    { body: 'Your phone shows that the {bank} app has an update. You tap it, your phone’s app store opens, and you press Update there.' },
    { body: 'You open your phone’s app store, see that the {bank} app needs an update, and update it right there.' },
  ],
};

export const NEW: Pattern[] = [
  // ---------------- World 5: phone calls
  // a) harmless-looking sender
  { id: 'n5_fakeid_caller', kind: 'call', verdict: 'scam', title: 'Caller ID that looks like the bank', from: '{fakeid} (caller ID)',
    body: 'Caller: {bank} card team. There is a new charge of {amt} on your card. To cancel it, tell me the OTP we just sent.',
    clues: ['fakeSender', 'otp'], from_round: 15,
    why: 'The caller ID is one letter off the bank’s name, and caller names can be faked. No bank asks for your OTP. Hang up and call the number on your card.' },
  { id: 'n5_hacked_friend_code', kind: 'call', verdict: 'scam', title: 'Saved friend asks you to read out a code', from: '{name} (saved contact)',
    body: 'Caller: Hey, it’s me! A code just came to your phone by mistake, it’s for my account. Can you read it out to me quickly?',
    clues: ['hacked', 'otp'], from_round: 30,
    why: 'A saved name doesn’t prove it’s your friend: numbers and voices can be faked. That code can open your own account. Never read it out; call {name} back yourself.' },
  // b) safe from a plain number
  { id: 'n5_ok_plumber', kind: 'call', verdict: 'safe', title: 'Plumber confirming a time', from: '{num} (unknown)',
    body: 'Caller: Namaste, I’m the plumber your society sent. Can I come at 4 PM to fix the kitchen tap?',
    clues: [], from_round: 1, why: 'Safe: a plumber fixing a time, nothing to pay or share.' },
  { id: 'n5_ok_cab', kind: 'call', verdict: 'safe', title: 'Cab driver at the gate', from: '{num} (unknown)',
    body: 'Caller: Hello, I’m your cab driver. I’m at the main gate in a white car. Are you coming down?',
    clues: [], from_round: 3, why: 'Safe: your driver saying where the car is. Nothing asked.' },
  // c) near misses
  { id: 'n5_ok_card_blocked', kind: 'call', verdict: 'safe', title: 'You called the bank, card blocked', from: '{bank} (number on your card)',
    body: 'You called the number on your card. Bank staff: I see a {amt} charge you don’t know, so card XX{last4} is blocked. Unblock it any time in the {bank} app.',
    clues: [], from_round: 8, why: 'Safe: you called the real number yourself, and they only send you to your own app.' },
  { id: 'n5_ok_family_warning', kind: 'call', verdict: 'safe', title: 'Family warns you about OTP calls', from: '{family} (saved contact)',
    body: 'Caller: Listen, don’t share any OTP with anyone, okay? Someone called me pretending to be from the bank. Just telling you to be careful.',
    clues: [], from_round: 50, why: 'Safe: family you know, warning you about OTPs, not asking for one.' },
  // d) look-alike address
  { id: 'n5_lookalike_refund', kind: 'call', verdict: 'scam', title: 'Caller sends you to a look-alike page', from: '{num} (unknown)',
    body: 'Caller: Sir, {bank} refund team. Open {lookalike} on your phone, it’s our official page, and enter your card details there for the refund.',
    clues: ['lookalike', 'link', 'card'], from_round: 80,
    why: 'The address only looks like the bank’s: it has extra words. Refunds never need your card details. Open the {bank} app yourself.' },
  { id: 'n5_lookalike_ivr', kind: 'call', verdict: 'scam', title: 'Recorded voice names a look-alike site', from: '{num} (unknown)',
    body: 'Recorded voice: This is the {bank} security line. Your account is under review. Visit {lookalike} within one hour to verify, or press 1.',
    clues: ['lookalike', 'link', 'rush'], from_round: 120,
    why: 'A recorded call, a one-hour deadline and an address with extra words in it. Banks don’t do this. Hang up and check in the {bank} app.' },

  // ---------------- World 6: KYC and account updates
  // a) harmless-looking sender
  { id: 'n6_fakeid_kyc', kind: 'kyc', verdict: 'scam', title: 'Bank-like sender name sends a KYC link', from: '{fakeid}',
    body: 'Dear customer, as per new rules your KYC must be checked again. Complete it by {date} at {fake} to keep your account active.',
    clues: ['fakeSender', 'link'], from_round: 8,
    why: 'Look closely: the sender name is one letter off the bank’s real one. And banks never send KYC links. Use the {bank} app or a branch.' },
  { id: 'n6_hacked_kyc_code', kind: 'kyc', verdict: 'scam', title: 'Saved friend needs your code for "their KYC"', from: '{name} (saved contact)',
    body: 'Hi! My bank says a friend must confirm my KYC. You’ll get a code from {bank} now, please send it to me fast, it’s urgent.',
    clues: ['hacked', 'otp', 'rush'], from_round: 50,
    why: 'No bank needs a friend to confirm your KYC. {name}’s account is probably hacked, and that code opens yours. Call {name} on their number.' },
  // b) safe from a plain number
  { id: 'n6_ok_neighbour', kind: 'kyc', verdict: 'safe', title: 'New neighbour asks about the branch', from: '{num}',
    body: 'Hi, I’m {name}, your new neighbour in 3B. Which branch do you go to for KYC? Mine asked me to visit and I want to know how long it takes.',
    clues: [], from_round: 1, why: 'Safe: a neighbour asking a question. Nothing to pay, click or share.' },
  { id: 'n6_ok_watchman', kind: 'kyc', verdict: 'safe', title: 'Watchman has your bank letter', from: '{num}',
    body: 'Namaste, this is {name}, the new watchman. The postman left a letter from {bank} for you at the gate. Collect it any time.',
    clues: [], from_round: 3, why: 'Safe: the watchman telling you a letter came. Nothing is asked.' },
  // c) near misses
  { id: 'n6_ok_site', kind: 'kyc', verdict: 'safe', title: 'Real bank points to its own site', from: '{bankid}',
    body: 'New rules: re-KYC is needed every few years. Read how to do it in the {bank} app or on {site}. We will never call you to ask for it.',
    clues: [], from_round: 15, why: 'Safe: the bank’s real sender name and its real address, and nothing to type or pay.' },
  { id: 'n6_ok_app_otp', kind: 'kyc', verdict: 'safe', title: 'OTP you asked for in the app', from: '{bankid}',
    body: '{otp} is the OTP for the KYC update you started in the {bank} app. Never share it with anyone, even bank staff.',
    clues: [], from_round: 30, why: 'Safe: you started the update in your own app, and the OTP stays with you. Only type it in the app.' },
  // d) look-alike address
  { id: 'n6_lookalike_video', kind: 'kyc', verdict: 'scam', title: 'Video KYC on a look-alike page', from: '{num}',
    body: '{bank} re-KYC: your account will be limited from {date}. Finish video KYC on our secure page {lookalike} before 8 PM today.',
    clues: ['lookalike', 'link', 'rush', 'sender'], from_round: 80,
    why: 'A phone number, a deadline, and an address with extra words after the bank’s name. Do KYC only in the {bank} app or at a branch.' },
  { id: 'n6_lookalike_email', kind: 'kyc', verdict: 'scam', title: 'Address proof "rejected", confirm your card', from: '{bank} KYC Team <kyc@{lookalike}>',
    body: 'Your address proof was rejected. Upload a clear copy and confirm your card number at {lookalike} to stop your account from closing.',
    clues: ['lookalike', 'link', 'card', 'threat'], from_round: 120,
    why: 'The email address only looks like the bank’s, and KYC never needs your card number. Check in the {bank} app or at your branch.' },
];
