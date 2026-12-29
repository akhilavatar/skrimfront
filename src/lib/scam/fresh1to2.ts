/**
 * UPI Scam Buster — round 3: more wordings of the messages of worlds 1 and 2 (ALT, the same trick told another
 * way) and new messages (NEW): scams from a harmless-looking sender, safe messages from a plain number, safe
 * "near misses" and look-alike addresses. Made-up names only; every message passes the safety check.
 * For the cyber-safety reader to check, with the rest of the messages.
 */
import type { Pattern } from './content';

export const ALT: Record<string, { from?: string; body: string; why?: string }[]> = {
  // ---------- world 1
  s_blocked: [
    { body: 'ALERT: {bank} KYC pending. Your account will be frozen in 24 hours. Complete it here to avoid blocking: {fake}' },
    { body: 'Dear user, last reminder from {bank}. KYC not updated, so your account stops tonight. Update now {fake}' },
  ],
  s_otp_ask: [
    { body: '{bank} Security: we stopped a payment of {amt} from your account. Reply with the OTP sent to you to confirm it was not you.' },
    { body: 'Sir, {amt} is about to leave your {bank} account. Send us the OTP you just got and we will cancel it from our side.' },
  ],
  s_refund: [
    { body: 'Good news! You paid extra on your electricity bill. A refund of {small} is waiting. Fill in your card number at {fake} to claim it.' },
    { body: 'Electricity office: refund of {small} approved for your connection. Enter your debit card details at {fake} to get it in 1 day.' },
  ],
  s_power_cut: [
    { body: 'Electricity office: your power supply will be disconnected tonight due to a pending bill. Contact {num2} immediately to stop it.' },
    { body: 'URGENT: light will go off at 9 PM today. Your last bill payment is not in our records. Call our officer on {num2} right now.' },
  ],
  s_reward: [
    { body: 'Hurry! {bank} reward points worth {small} lapse at midnight. Turn them into cash now: {fake}' },
    { body: 'Dear member, last day to use your {bank} points worth {small}. Claim at {fake} before 11:59 PM.' },
  ],
  s_wrong_credit: [
    { body: 'Bhaiya please help 🙏 {amt} went to your number by mistake, I typed one wrong digit. Kindly return it on {pay}, my mother is in hospital.' },
    { body: 'Hello ji, I wrongly transferred {amt} to you just now. Please check and send it back on {pay}. It was my rent money.' },
  ],
  s_sim: [
    { body: 'Your SIM card will be blocked within 2 hours as your documents are not verified. Call {num2} and press 1 for help.' },
    { body: 'Final notice: mobile service ends today as your KYC is not complete. To keep your number, dial {num2} and press 1 now.' },
  ],
  s_lookalike: [
    { body: '{bank}: Net banking access paused after wrong password tries. Reset your access at {lookalike}' },
    { body: 'Your {bank} login is locked for safety. Verify yourself to unlock it: {lookalike}' },
  ],
  ok_otp: [
    { body: 'OTP {otp} for paying {small} to {shop}. Valid for 10 minutes. {bank} will never ask you for this OTP.' },
    { body: 'Use {otp} to approve {small} at {shop}. Never share this OTP with anyone. - {bank}' },
  ],
  ok_debit: [
    { body: 'A/c XX{last4} debited {amt} on {date} at {shop}. If this was not you, call the number on your card. - {bank}' },
    { body: '{bank}: You spent {amt} at {shop} on {date} from a/c XX{last4}. Wasn’t you? Call us on the number on your card.' },
  ],
  ok_bill: [
    { body: 'Reminder: {small} is due on {date} for your connection. Pay at {office} or in the {pay} app. Ignore if already paid.' },
    { body: 'Namaste! Bill amount {small}, last date {date}. You can pay at {office} or in your {pay} app. Thank you.' },
  ],
  ok_delivery: [
    { body: 'Your {shop} order is arriving today! It is prepaid, so please don’t pay anyone at the door. - {courier}' },
    { body: 'Out for delivery: your {shop} parcel. Payment is already done. Our delivery person will call when near.' },
  ],
  ok_balance: [
    { body: '{bank}: a/c XX{last4} credited with {amt} (salary) on {date}. See the details in the {bank} app.' },
    { body: 'Your salary of {amt} reached a/c XX{last4} on {date}. Open the {bank} app to see your balance.' },
  ],
  c_friend_money: [
    { body: 'Yaar, {name} here. Wallet got stolen in the bus 😩 Need {small} for an auto, can you send on {pay}? Will give it back tomorrow.' },
    { body: 'Bro urgent, can u send {small} on {pay}? My card isn’t working at the petrol pump. Will return by evening, pakka.' },
  ],
  // ---------- world 2
  ch_newnum: [
    { body: '{family}, Papa here. Old phone stopped working, save this new number. Need {small} on {pay} right now for a bill, will call later.',
      why: 'Call the old number you have saved before sending anything. Scammers pretend to be family "on a new number".' },
    { body: 'Hi {family}! New number, save it. It’s Mummy. The shopkeeper is waiting, please send {small} on {pay} fast. Can’t talk now.' },
  ],
  ch_free_recharge: [
    { body: '🎁 Every user gets {small} free talktime, offer ends tonight! Claim at {fake} and forward to 10 friends.' },
    { body: 'Free recharge of {small} for all! Only today 🔥 Go to {fake}, share it in 10 groups and it activates.' },
  ],
  ch_sale: [
    { body: 'Clearance sale 😍 Branded phones at 90% off! Book yours with {small} advance at {fake}. Stock ends today.' },
    { body: 'Only today: new laptops at one tenth of the price! Pay a {small} booking amount at {fake} for home delivery.' },
  ],
  ch_apk: [
    { body: 'Shaadi ka card 💌 Please do come! Install to see the invite: Invitation (APK file, 5 MB)' },
    { body: 'Namaste, my daughter’s wedding card, please see 🙏 Shaadi_Invite (APK file, 3 MB)' },
  ],
  ch_group_form: [
    { body: 'All members, a {small} refund is coming from the society fund. Fill in your bank details here to get it: {fake}' },
    { body: 'Pls fill this form today guys, {small} refund for everyone who came to the meeting: {fake}' },
  ],
  ch_code_mistake: [
    { body: 'Sorry to bother you! My cousin typed your number by mistake and a 6-digit code went to you. Please forward it to me?' },
    { body: 'Hello, I am signing in on a new phone and put your number by mistake. Please send me the code you got 🙏' },
  ],
  ch_care: [
    { body: 'Hello! Your card needs an update to stay active. Kindly type your card number and expiry date in this chat.' },
    { body: 'Dear customer, we see a failed payment on your card. Share the full card number and expiry here and we will fix it fast.' },
  ],
  ch_secret_gift: [
    { body: 'Hi, {name} here, your boss. This is my new number. Quick favour: buy 4 gift cards of {small} for a client and send the codes. Don’t tell anyone.' },
    { body: 'Are you free? It’s {name} from office, new number. Need gift cards of {small} each, urgently. Keep this between us, I will pay you back.' },
  ],
  c_ch_scooter: [
    { body: 'My old scooter is for sale, {amt} only. Send a {small} token on {pay} and I’ll hold it for you 👍' },
    { body: 'Hey, want my scooter? Giving it for {amt}. Pay {small} now to book it, many people are asking.' },
  ],
  ok_ch_home: [
    { body: 'Reached home beta. Train was on time. Call me when you are free 😊' },
    { body: 'Home safe. Don’t sleep late, and eat your dinner!' },
  ],
  ok_ch_water: [
    { body: 'Notice: no water tomorrow from 10 AM to 1 PM, tank cleaning. Fill buckets tonight please 🙏' },
    { body: 'Tank cleaning tomorrow morning, so water is off from 10 to 1. Sorry for the trouble.' },
  ],
  ok_ch_pickup: [
    { body: 'Hello ji, your order is packed and ready. Come and collect it anytime, pay at the counter.' },
    { body: 'Your items are ready! Pick them up today or tomorrow, payment at the shop.' },
  ],
  ok_ch_movie: [
    { body: 'Got 2 tickets for the 7 PM show 🍿 Give me your share when we meet, chill.' },
    { body: 'Booked the movie for tonight! Pay me later, no hurry 😄' },
  ],
  ok_ch_clinic: [
    { body: 'Hello, a reminder of your check-up tomorrow at 11 AM. Reply 1 to confirm or call us to change the time.' },
    { body: 'Your doctor visit is booked for tomorrow, 11 AM. To change it, please call the clinic.' },
  ],
};

export const NEW: Pattern[] = [
  // ---------- world 1 (sms)
  // a) harmless-looking sender
  { id: 'n1_fakeid_card', kind: 'sms', verdict: 'scam', title: 'Look-alike sender asks for card details', from: '{fakeid}',
    body: '{bank}: Your debit card is on hold for a security check. Reply with the card number and expiry date to keep it active.',
    clues: ['fakeSender', 'card'], from_round: 15,
    why: 'Look closely: the sender name is one letter off the bank’s. No bank asks for card details by message. Use the number on your card instead.' },
  { id: 'n1_hacked_otp', kind: 'sms', verdict: 'scam', title: 'Saved contact asks for an OTP', from: '{name} (saved contact)',
    body: 'Hey, I’m logging in on a new phone and the code went to your number by mistake. Can you send me the OTP? Quick pls 🙏',
    clues: ['hacked', 'otp'], from_round: 120,
    why: 'A friend’s account can be taken over. Nobody needs your OTP, not even a friend: it would let them into your account. Call {name} on their number.' },
  // b) safe, plain number
  { id: 'n1_ok_delivery_gate', kind: 'sms', verdict: 'safe', title: 'Delivery person at the gate', from: '{num}',
    body: 'Bhaiya, I am the delivery person from {courier}, standing at your gate with your parcel. Will you come down or should I leave it with the guard?',
    clues: [], from_round: 1,
    why: 'Safe: a plain number is fine when nothing is asked. No money, no code, no link.' },
  { id: 'n1_ok_plumber', kind: 'sms', verdict: 'safe', title: 'Plumber confirms a time', from: '{num}',
    body: 'Namaste ji, this is the plumber your society sent. I will come at 4 PM today to fix the kitchen tap. Please keep someone at home.',
    clues: [], from_round: 30,
    why: 'Safe: a worker confirming a visit. Nothing to pay in advance, no link, no code.' },
  // c) safe near misses
  { id: 'n1_ok_stopped', kind: 'sms', verdict: 'safe', title: 'Bank stopped a payment', from: '{bankid}',
    body: 'URGENT: a payment of {amt} was tried on card XX{last4} and we stopped it. Not you? Call the number on the back of your card. We never ask for your OTP.',
    clues: [], from_round: 3,
    why: 'Safe: it sounds urgent, but it is the bank’s own sender name, asks for nothing and sends you to the number on your own card.' },
  { id: 'n1_ok_new_card', kind: 'sms', verdict: 'safe', title: 'New card on its way', from: '{bankid}',
    body: 'Your new debit card is on its way by {courier}. Once it reaches you, set its PIN in the {bank} app or at {site}.',
    clues: [], from_round: 50,
    why: 'Safe: the bank’s own sender name and its real address. It does not ask for the PIN, only tells you where to set it yourself.' },
  // d) look-alike address
  { id: 'n1_lookalike_pin', kind: 'sms', verdict: 'scam', title: 'Set card PIN on a look-alike site', from: '{num}',
    body: '{bank}: Your new card will be cancelled if the PIN is not set in 24 hours. Set it now at {lookalike}',
    clues: ['lookalike', 'link', 'rush', 'sender'], from_round: 8,
    why: 'The address only looks like the bank’s, and it comes from a phone number. Set a PIN only in your bank’s own app.' },
  { id: 'n1_lookalike_points', kind: 'sms', verdict: 'scam', title: 'Reward points on a look-alike site', from: '{fakeid}',
    body: 'Dear customer, {bank} reward points worth {small} are added to your account. Claim them before midnight at {lookalike}',
    clues: ['lookalike', 'link', 'fakeSender', 'rush'], from_round: 80,
    why: 'Both the sender name and the address are one step off the bank’s. Check points in the bank’s own app, never through a link.' },

  // ---------- world 2 (chat)
  // a) harmless-looking sender
  { id: 'n2_hacked_apk', kind: 'chat', verdict: 'scam', title: 'Friend sends an app file', from: '{name} (saved contact)',
    body: 'Check out our trip photos 😍 Install this to see them all: Trip_Photos (APK file, 6 MB)',
    clues: ['hacked', 'apk'], from_round: 3,
    why: 'Photos come as pictures, not as an app file. {name}’s account may be hacked. Don’t open it, and tell {name} by a call.' },
  { id: 'n2_fakeid_card', kind: 'chat', verdict: 'scam', title: 'Look-alike bank name in chat', from: '{fakeid}',
    body: '{bank} Support here. Your account needs a quick check. Send a photo of the front and back of your card so we can confirm it’s you.',
    clues: ['fakeSender', 'card'], from_round: 120,
    why: 'The name is a look-alike of the bank’s, and no bank asks for your card in a chat. Block it and use the number on your card.' },
  // b) safe, plain number
  { id: 'n2_ok_cab', kind: 'chat', verdict: 'safe', title: 'Cab driver has arrived', from: '{num}',
    body: 'Hi, I am your cab driver. Reached the main gate, white car. Take your time, I’ll wait 👍',
    clues: [], from_round: 1,
    why: 'Safe: a driver saying where the car is. Nothing is asked.' },
  { id: 'n2_ok_tutor', kind: 'chat', verdict: 'safe', title: 'New tutor says hello', from: '{num}',
    body: 'Namaste, I am {name}, the new maths tutor for Chhotu. I will come on Monday at 5 PM. We can talk about the timings when we meet.',
    clues: [], from_round: 30,
    why: 'Safe: a new number saying hello and planning a visit. No money, no link, no code.' },
  // c) safe near misses
  { id: 'n2_ok_missed', kind: 'chat', verdict: 'safe', title: 'Courier missed you', from: '{courierid}',
    body: 'URGENT: we missed you today! Your {shop} parcel will come again tomorrow. Nothing to pay. Track it in the {shop} app.',
    clues: [], from_round: 8,
    why: 'Safe: it says urgent, but it is the courier’s own name, asks for nothing and points to the shop’s own app.' },
  { id: 'n2_ok_mummy_otp', kind: 'chat', verdict: 'safe', title: 'Mummy did not share the OTP', from: 'Mummy (saved contact)',
    body: 'Beta, someone called, said they were from the bank and asked for the OTP. I didn’t give it and cut the call 😤 Just telling you.',
    clues: [], from_round: 80,
    why: 'Safe: your saved contact mentions an OTP, but asks for nothing. Good for Mummy!' },
  // d) look-alike address
  { id: 'n2_lookalike_cashback', kind: 'chat', verdict: 'scam', title: 'Group link to a look-alike bank site', from: '{name} (group member)',
    body: 'Festival offer! {bank} is giving {small} cashback to everyone, link is from their own site 👉 {lookalike}',
    clues: ['lookalike', 'link', 'tooGood'], from_round: 15,
    why: 'The address only looks like the bank’s, and cashback for everyone is too good to be true. Check offers in the bank’s own app.' },
  { id: 'n2_lookalike_refund', kind: 'chat', verdict: 'scam', title: 'Failed payment refund link', from: '{bank} Help ✔',
    body: 'Hi, we saw a failed payment of {amt} on your account. Get your refund here within 1 hour: {lookalike}',
    clues: ['lookalike', 'link', 'rush'], from_round: 50,
    why: 'A tick and a bank’s name can be faked, and the address is only a look-alike. A failed payment comes back by itself.' },
];
