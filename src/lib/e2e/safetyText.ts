/**
 * Safety numbers: the words on screen. [English, Hindi, Telugu, Tamil,
 * Kannada]; a missing language falls back to English. Same language choice
 * as the rest of the app (lib/arcade/i18n).
 */
import { makeText, type Row } from '../arcade/i18n';

const OWN: Record<string, Row> = {
  // round 2: the Security code sheet
  snTitle: ['Security code'],
  snMenu: ['Security code'],
  snIntro: ['Compare this code with {name}. If it matches on both phones, nobody else can read your chat, not even SkrimChat.'],
  snCovers: ['It covers your devices and theirs, so it changes when either of you adds a device or reinstalls SkrimChat.'],
  snReadAloud: ['Scan each other\'s QR, or read the numbers out loud in person or on a call you trust.'],
  snLoading: ['Working out the code…'],
  snLoadFailed: ['Couldn\'t load the code. Check your internet and try again.'],
  snNoKeys: ['There is no code yet: {name} or you haven\'t opened SkrimChat on a device with encryption since the update.'],
  snShowMine: ['Show my QR'],
  snScan: ['Scan their code'],
  snScanHint: ['Point your camera at the QR code on {name}\'s phone.'],
  snCamera: ['Camera permission is needed to scan a code.'],
  snStopScan: ['Stop scanning'],
  snCopy: ['Copy code'],
  snCopied: ['Code copied'],
  snMatch: ['The codes match. {name} is now verified.'],
  snMismatch: ['These codes don\'t match. Make sure you are scanning {name}\'s code for this chat. If it still doesn\'t match, someone may be in between.'],
  snNotACode: ['That isn\'t a SkrimChat security code.'],
  snOldVersion: ['That code is from a different version of SkrimChat. Both of you need the latest app.'],
  snMarkVerified: ['Mark as verified'],
  snMarkConfirm: ['Only mark as verified if every number matched {name}\'s screen.'],
  snClearVerified: ['Clear verified'],
  snVerified: ['Verified'],
  snVerifiedOn: ['You checked this code with {name} on {d}.'],
  snNotChecked: ['Not checked yet'],
  snChanged: ['{name}\'s code changed since you checked it. Check it again.'],
  snVerifiedBadge: ['Security code checked'],
  snChangedBadge: ['Security code changed'],
  snRetry: ['Try again'],
  snClose: ['Close'],
  snLearnMore: ['What is this?'],
  // round 3: notices and the pause before sending
  snNoticeNew: ['{name}\'s security code changed. They may have added a device or reinstalled SkrimChat.'],
  snNoticeReplaced: ['{name}\'s security code changed: one of their devices now has new keys.'],
  snPausedTitle: ['{name}\'s security code changed'],
  snPausedBody: ['You verified {name} before. A device you haven\'t checked would now get your messages. Check the code again, or send anyway.'],
  snCheckAgain: ['Check code'],
  snSendAnyway: ['Send anyway'],
  snCancel: ['Cancel'],
  snOwnNewDevice: ['A new device can now read your chats: {d}. Not you? Sign it out.'],
  snOwnNewDeviceUnknown: ['A new device can now read your chats. Not you? Sign it out.'],
  snOwnDevices: ['Open devices'],
  snDismiss: ['OK, it\'s mine'],
  // round 4: groups and the explainer page
  snGroupVerified: ['{n} of {m} checked'],
  snAboutTitle: ['Security codes'],
  snAbout1: ['Your chats and calls are end-to-end encrypted: only the phones in the chat hold the keys.'],
  snAbout2: ['A security code lets you make sure of that. You and the other person each see the same 60 digits, worked out from the keys on both your devices.'],
  snAbout3: ['If the codes match, you are talking to the right person and nobody is in between, not even SkrimChat\'s own server.'],
  snAbout4: ['The code changes when either of you adds a device, reinstalls SkrimChat or clears the browser\'s site data. The chat tells you when that happens.'],
  snAbout5: ['After you verify someone, SkrimChat waits for your OK before sending to them again if their code changes.'],
  snAbout6: ['In groups, check each member one by one from their chat. Group calls and group messages use the same keys.'],
  snAboutHow: ['How to check'],
  snAboutHow1: ['Open the chat, tap ⋮, then Security code.'],
  snAboutHow2: ['Scan the other person\'s QR, or read the numbers to each other.'],
  snAboutHow3: ['If they match, tap Mark as verified. A shield shows next to their name.'],
};

export const { T: SN_TEXT, tr: snTr, useT: useSnText } = makeText(OWN);
