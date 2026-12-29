/**
 * UPI Scam Buster — the made-up names every practice message uses. No real
 * bank, payment app, courier, shop, office or police force is ever named, and
 * no link can work: every address ends in .example or .test, names the
 * internet keeps for examples and tests, so it can never be a real site.
 */

/** Made-up banks, with the sender name each one's real messages come from. */
export const BANKS = [
  { name: 'Sitara Bank', id: 'AX-SITARA', site: 'sitarabank.example', fakeIds: ['AX-SITRAA', 'VK-SITARB'], lookalikes: ['sitarabank-secure.example', 'sitara-bank-login.test', 'sitarabank.verify-now.example'] },
  { name: 'Kesari Bank', id: 'VM-KESARI', site: 'kesaribank.example', fakeIds: ['VM-KESRAI', 'JM-KESAR1'], lookalikes: ['kesaribank-help.example', 'kesari-bank-online.test', 'kesaribank.account-check.example'] },
  { name: 'Neelam Bank', id: 'JD-NEELAM', site: 'neelambank.example', fakeIds: ['JD-NEELM', 'AD-NEELAN'], lookalikes: ['neelambank-update.example', 'neelam-bank-care.test', 'neelambank.login-safe.example'] },
  { name: 'Prabhat Bank', id: 'BZ-PRABAT', site: 'prabhatbank.example', fakeIds: ['BZ-PRBHAT', 'BX-PRABAT'], lookalikes: ['prabhatbank-kyc.example', 'prabhat-bank-secure.test', 'prabhatbank.verify-id.example'] },
];
/** Made-up payment apps. */
export const PAY_APPS = ['Kesari Pay', 'ChaiPay', 'Mitra Pay', 'Tez Rupee'];
/** Made-up shops. */
export const SHOPS = ['Bazaar Mart', 'Lotus Store', 'Gali Kirana', 'Tara Electronics', 'Rangoli Fashions'];
/** Made-up couriers and offices. */
export const COURIERS = [
  { name: 'QuickShip Courier', id: 'QS-QSHIP' },
  { name: 'Dakiya Express', id: 'DK-DAKIYA' },
];
export const OFFICES = ['the electricity office', 'the gas agency', 'the water board office', 'the city tax office'];
export const OFFICE_IDS = ['EL-BIJLI', 'GS-AGENCY', 'WB-JALSEV', 'TX-NAGAR'];
/** First names for friends, family and made-up officers. */
export const NAMES = ['Ravi', 'Priya', 'Sunil', 'Meena', 'Arjun', 'Kavya', 'Imran', 'Lakshmi', 'Deepak', 'Fatima', 'Harpreet', 'Anita'];
export const FAMILY = ['Beta', 'Didi', 'Bhaiya', 'Chhotu', 'Pinky'];

/** Look-alike scam addresses (all end in .example or .test). */
export const FAKE_LINKS = [
  'sitara-bank-kyc.example', 'kesari-help-desk.test', 'neelam-rewards.example', 'bank-update-now.test',
  'refund-bijli.example', 'kyc-verify-fast.test', 'reward-points-free.example', 'parcel-fee-pay.test',
  'job-task-earn.example', 'lucky-draw-win.test', 'quick-loan-today.example', 'customs-clear.test',
];

/** A phone number shown partly hidden, like +91 98XXX XX012 (never a whole number). */
export function maskedNumber(r: () => number): string {
  const a = 6 + Math.floor(r() * 4), b = Math.floor(r() * 10);
  const tail = String(Math.floor(r() * 1000)).padStart(3, '0');
  return `+91 ${a}${b}XXX XX${tail}`;
}

/** Real names that must never appear in a practice message (checked in the tests and by the checker). */
export const NEVER_NAMED = [
  'sbi', 'state bank', 'hdfc', 'icici', 'axis bank', 'kotak', 'canara', 'bank of baroda', 'pnb', 'punjab national',
  'paytm', 'phonepe', 'phone pe', 'google pay', 'gpay', 'bhim', 'amazon', 'flipkart', 'meesho', 'myntra', 'swiggy', 'zomato',
  'whatsapp', 'telegram', 'instagram', 'facebook', 'youtube', 'anydesk', 'teamviewer',
  'rbi', 'reserve bank', 'npci', 'trai', 'cbi', 'income tax department', 'enforcement directorate', 'narcotics',
  'fedex', 'dhl', 'blue dart', 'india post', 'speed post', 'airtel', 'jio', 'vodafone', 'bsnl', 'lic',
  'aadhaar', 'aadhar', 'pan card', 'mumbai police', 'delhi police', 'cyber cell',
];
