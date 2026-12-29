/**
 * UPI Scam Buster — round 3: more wordings of the messages of worlds 9 and 10 (ALT, the same trick told another
 * way) and new messages (NEW): scams from a harmless-looking sender, safe messages from a plain number, safe
 * "near misses" and look-alike addresses. Made-up names only; every message passes the safety check.
 * For the cyber-safety reader to check, with the rest of the messages.
 */
import type { Pattern } from './content';

// and world 10 (family emergencies). Made-up names only, through slots.

export const ALT: Record<string, { from?: string; body: string; why?: string }[]> = {
  // ---------------- World 9
  cr_fee: [
    { body: '{courier} alert: delivery failed, house number missing. Pay a ₹25 re-delivery charge here or the parcel goes back: {fake}' },
    { body: 'Your {courier} parcel is waiting at our hub as the address is not complete. Confirm it with a small ₹25 fee: {fake}' },
  ],
  cr_drugs: [
    { body: 'Caller: Sir, {courier} customer care. Your parcel to another country was stopped. It has drugs and bank cards inside. Stay on the line, police will join.' },
    { body: 'Caller: Madam, {courier} here. A box booked with your ID was seized with illegal drugs. An officer will speak to you now, don’t cut the call.' },
  ],
  cr_digital_arrest: [
    { body: 'Officer: Your name is in a money laundering case. Don’t leave the camera and don’t tell family. Send {big} to the checking account, you’ll get it back.' },
    { body: 'You are being watched on this call. Telling anyone is a crime. Move {big} for verification today or the arrest team comes to your house.' },
  ],
  cr_warrant: [
    { body: 'Court notice: a warrant is out against you for a missed case. Clear the {amt} penalty online before 6 PM: {fake}' },
    { body: 'FINAL NOTICE! Police will come to your home today. Pay the {amt} fine to close your case: {fake}' },
  ],
  cr_popup: [
    { body: 'WARNING: This device is locked by the police for illegal browsing. Pay {small} penalty within 30 minutes to unlock it.' },
    { body: 'Your screen is frozen by order of the law. A fine of {small} must be paid now or a case will be filed against you.' },
  ],
  cr_cod: [
    { body: 'Sir, one parcel for your house. Cash on delivery {small}. Someone at home booked it, please pay and take it.' },
    { body: 'COD parcel, {small}. The address on the box is yours, so somebody ordered it. Pay me and sign here.' },
  ],
  cr_safe_account: [
    { body: 'Caller: Your account was used for crime money. To prove you are innocent, shift your savings to our checking account. Do not tell bank staff.' },
    { body: 'Caller: Officer speaking. Your money will be frozen tonight. Move it to the government safe account I give you, and keep this case secret.' },
  ],
  c_cr_station: [
    { body: 'Caller: Namaste, this is the station near your home. About the stolen bike complaint you gave, please come in with your papers on Monday.' },
    { body: 'Caller: Hello, police station here. We have news on the missing phone complaint you filed. Can you visit the station this week?' },
  ],
  ok_cr_track: [
    { body: 'Out for delivery on {date}. You can see where your parcel is in the {shop} app.' },
    { body: 'Good news! Your {shop} order is packed and will reach you by {date}. Nothing to pay.' },
  ],
  ok_cr_delivered: [
    { body: 'Your parcel was handed to the guard at the main gate at 4:15 PM.' },
    { body: 'Delivered: left with your neighbour, as you chose in the app. Thank you!' },
  ],
  ok_cr_code: [
    { body: 'Your order arrives today. Tell the delivery person code {otp}, only once the parcel is in your hand.' },
    { body: 'Delivery code {otp}. Give it at your door to our delivery person after you get your parcel. It is not needed for anything else.' },
  ],
  ok_cr_station: [
    { body: 'At the station, the officer writes down your lost wallet complaint and hands you a free copy.' },
    { body: 'You walk into the station, report your stolen phone and get a stamped copy. Nobody asks you for money.' },
  ],
  // ---------------- World 10
  fm_kidnap: [
    { body: 'Your daughter’s voice, sobbing: "Papa, please!" A man takes the phone: "Send {big} in one hour. Call anyone and you won’t see her again."',
      why: 'Voices can be copied from short videos. Hang up and call your daughter on her saved number.' },
    { body: '"Bhaiya, it’s me, they hit me!" Then a stranger: "Pay {big} fast or he gets hurt. Not a word to anyone."',
      why: 'That cry may be a copied voice. Hang up and call your brother on his saved number.' },
  ],
  fm_accident: [
    { body: 'Urgent: your mother fell on the road and is in the ICU. Pay {amt} advance at once to Dr. {name} on {pay}, then treatment starts.',
      why: 'Hospitals don’t take advances on a doctor’s personal account. Call your mother and the hospital yourself.' },
    { body: 'Ward boy from the hospital here. Your brother had a bike accident. Dr. {name} needs {amt} on {pay} right now for the operation.',
      why: 'A stranger’s number and a doctor’s personal account are the clues. Call your brother and the hospital yourself.' },
  ],
  fm_video: [
    { body: 'The video is blurry and the voice sounds flat. "Your cousin" says it’s urgent, needs {amt} for a hospital bill, and cuts the call before you can ask anything.' },
    { body: 'The face on the call blinks strangely and the sound lags. Your "cousin" says send {amt} in the next 10 minutes, then hangs up.' },
  ],
  fm_school: [
    { body: 'School accounts office: {family}’s exam fee is pending. Pay on this number by 5 PM today or the hall ticket will be stopped.' },
    { body: 'Dear parent, {family} cannot sit tomorrow’s exam unless the fee is paid TODAY. Send it to this number and share the screenshot.' },
  ],
  fm_daughter: [
    { body: 'Mummy this is my new number, old phone broke. Pls send {small} for the hostel fee before tonight. Don’t call, I’m in the library.' },
    { body: 'Hi Papa, using a friend’s phone, mine fell in water. Hostel fee {small} due tonight. Can’t talk now, just send pls, don’t tell Mummy.' },
  ],
  fm_abroad: [
    { body: 'Voice note from "Mausi abroad": My phone got stolen, this is my new number. Send {amt} here, I’ll pay you back next week.',
      why: 'A voice note can be faked. Call your aunt on the number you already have.' },
    { body: 'A voice note in your uncle’s voice from a new number: "Beta, my wallet is lost at the airport. Please send {amt} to this account."' },
  ],
  fm_matrimony: [
    { body: 'You are the perfect match my family dreamed of! I sent you a gift but it is stuck at customs. Just pay the {amt} fee and it’s yours.',
      why: 'Someone you only met online whose "gift" needs a fee from you is a well-known scam. There is no gift.' },
    { body: 'I’ve never felt this way so fast. My ticket to India is booked, I only need {amt} for the visa fee. I’ll return it double.' },
  ],
  c_fm_brother: [
    { body: 'Bro urgent. Send {small} on {pay}, will explain later. My app is down.' },
    { body: 'Hey can u transfer {small} quickly? Card got blocked. Will return tonight for sure.' },
  ],
  ok_fm_codeword: [
    { body: 'Mummy says your family code word straight away, then reminds you to bring milk and bread.' },
    { body: 'The caller gives the code word you all agreed on, then asks what time you’ll be home for dinner.' },
  ],
  ok_fm_school_app: [
    { body: 'Reminder: term fees are due by {date}. Pay in this app or at the school office counter.' },
    { body: 'Fee notice: pay by {date} at the office or here in the app. Your receipt will show in the app.' },
  ],
  ok_fm_mom: [
    { body: 'Reached home safe? Call when free.' },
    { body: 'Made your favourite rajma today. Come for lunch on Sunday?' },
  ],
  ok_fm_video_real: [
    { body: 'You ask her the name of your childhood dog. She laughs, says it right away, and teases you about it.' },
    { body: 'Her face and voice match, she’s in her own kitchen, and she remembers the joke from your cousin’s wedding.' },
  ],
};

export const NEW: Pattern[] = [
  // ================= World 9: parcels and fake officers
  // a) harmless-looking senders
  { id: 'n9_fake_sender_freeze', kind: 'courier', verdict: 'scam', title: 'Look-alike bank sender, police freeze', from: '{fakeid}',
    body: '{bank}: Your account is FROZEN on police orders in a parcel case. Call the investigating officer at {num2} within 2 hours to unfreeze it.',
    clues: ['fakeSender', 'threat', 'rush'], from_round: 15,
    why: 'The sender name is one letter off the bank’s. Banks don’t pass you to officers. Open your bank’s own app or call the number on your card.' },
  { id: 'n9_hacked_code', kind: 'courier', verdict: 'scam', title: 'Friend asks for the delivery code', from: '{name} (saved contact)',
    body: 'Hey, I put your number by mistake for my parcel. A code will come on your phone now, just send it to me pls 🙏',
    clues: ['hacked', 'otp'], from_round: 50,
    why: 'Your friend’s account may be hacked. That "code" is really an OTP for your own account. Never send it; call {name} on their number.' },
  // b) safe plain numbers
  { id: 'n9_ok_gate', kind: 'courier', verdict: 'safe', title: 'Delivery person at the gate', from: '{num}',
    body: 'Bhaiya, I’m at the gate with your {shop} parcel. Guard is not letting me in, can you come down for 2 minutes?',
    clues: [], from_round: 1,
    why: 'Safe: a delivery person asking you to come down. Nothing to pay, no link, no code.' },
  { id: 'n9_ok_rider', kind: 'courier', verdict: 'safe', title: 'Rider confirms a time', from: '{num}',
    body: 'Hello, {courier} rider here. I’ll bring your parcel around 6 PM. It is prepaid, so nothing to pay. Is anyone home?',
    clues: [], from_round: 30,
    why: 'Safe: the rider only checks the time and even says nothing is due.' },
  // c) near misses from real senders
  { id: 'n9_ok_reschedule', kind: 'courier', verdict: 'safe', title: 'Missed delivery, no fee', from: '{courierid}',
    body: 'Delivery attempt failed, no one at home. We will try again on {date}. To pick another day, open the {shop} app. No fee.',
    clues: [], from_round: 3,
    why: 'Safe: the courier’s own sender name, no link, and it sends you to the shop’s app with no fee.' },
  { id: 'n9_ok_fraud_report', kind: 'courier', verdict: 'safe', title: 'Bank confirms your fraud report', from: '{bankid}',
    body: 'Your fraud complaint of {date} is registered and card XX{last4} is blocked as you asked. We never call to ask for an OTP or to move money.',
    clues: [], from_round: 80,
    why: 'Safe: the bank’s own sender name, about a report you made, and it asks for nothing.' },
  // d) look-alike addresses
  { id: 'n9_look_customs', kind: 'courier', verdict: 'scam', title: 'Customs duty on a look-alike bank page', from: '{num}',
    body: '{courier}: customs duty of {small} is pending on your parcel. Pay through {bank} net banking: {lookalike}',
    clues: ['lookalike', 'link', 'fee', 'sender'], from_round: 8,
    why: 'The address only looks like the bank’s, and it comes from a phone number. Check orders in the shop’s own app.' },
  { id: 'n9_look_case', kind: 'courier', verdict: 'scam', title: 'Clear your name on a look-alike page', from: '{num}',
    body: 'Notice: your bank account is linked to a parcel crime. Log in to {bank} at {lookalike} within 24 hrs to clear your name, or it will be seized.',
    clues: ['lookalike', 'link', 'threat', 'rush'], from_round: 120,
    why: 'The address only looks like the bank’s. Officers don’t send login links. Open your bank’s own app instead.' },

  // ================= World 10: family emergencies
  // a) harmless-looking senders
  { id: 'n10_hacked_invite', kind: 'family', verdict: 'scam', title: 'Family photos as an app file', from: '{name} (saved contact)',
    body: 'All the photos from Nani’s birthday are in this album app 😍 Install it to see them: Family_Album (APK file, 6 MB)',
    clues: ['hacked', 'apk'], from_round: 15,
    why: 'Photos come as pictures, never as an app file. The account may be hacked; don’t install it and call {name}.' },
  { id: 'n10_fake_nominee', kind: 'family', verdict: 'scam', title: 'Look-alike bank sender, nominee OTP', from: '{fakeid}',
    body: '{bank}: {family} added you as a nominee. Share the OTP sent to you now to confirm, or the request will be cancelled.',
    clues: ['fakeSender', 'otp', 'rush'], from_round: 50,
    why: 'The sender name is one letter off the bank’s, and it wants your OTP. Nobody real asks for it. Check in your own bank app.' },
  // b) safe plain numbers
  { id: 'n10_ok_tutor', kind: 'family', verdict: 'safe', title: 'New tutor says hello', from: '{num}',
    body: 'Namaste, I’m {name}, {family}’s new maths tutor. Classes start Monday at 5 PM at your home. See you then!',
    clues: [], from_round: 1,
    why: 'Safe: a tutor saying hello and the class time. Nothing asked.' },
  { id: 'n10_ok_neighbour', kind: 'family', verdict: 'safe', title: 'Neighbour has your milk', from: '{num}',
    body: 'Aunty, {name} from next door. The milkman left your packet at our door by mistake. Send someone, it’s with us.',
    clues: [], from_round: 30,
    why: 'Safe: a neighbour telling you something small. No money, no link, no code.' },
  // c) near misses from real senders
  { id: 'n10_ok_teacher', kind: 'family', verdict: 'safe', title: 'Teacher: trip fee at the office only', from: '{name} (saved contact, class teacher)',
    body: 'Reminder: school trip fee {small} by {date}, paid at the school office only. Please don’t pay anyone who calls asking for it.',
    clues: [], from_round: 3,
    why: 'Safe: the class teacher’s saved number, and the fee goes to the school office, the usual way.' },
  { id: 'n10_ok_payee_otp', kind: 'family', verdict: 'safe', title: 'OTP for a payee you are adding', from: '{bankid}',
    body: '{otp} is your OTP to add {family} as a payee. Don’t share it with anyone. Not you? Call the number on the back of your card.',
    clues: [], from_round: 80,
    why: 'Safe: the bank’s own sender name, for a step you are doing yourself, and it tells you not to share it.' },
  // d) look-alike addresses
  { id: 'n10_look_hospital', kind: 'family', verdict: 'scam', title: 'Hospital bill on a look-alike bank page', from: '{num}',
    body: 'Hospital billing: your father’s bill is {amt}. Pay through {bank} net banking at {lookalike} before discharge today.',
    clues: ['lookalike', 'link', 'sender', 'rush'], from_round: 8,
    why: 'The address only looks like the bank’s, and it comes from a phone number. Call your father and the hospital yourself.' },
  { id: 'n10_look_transfer', kind: 'family', verdict: 'scam', title: 'Money for family on hold', from: '{num}',
    body: '{bank}: your transfer of {amt} to {family} is ON HOLD. Release it now or it goes back: {lookalike}',
    clues: ['lookalike', 'link', 'sender', 'rush'], from_round: 120,
    why: 'The address only looks like the bank’s, and the sender is a phone number. See your transfers in your own bank app.' },
];
