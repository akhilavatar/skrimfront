/**
 * src/lib/e2e/safetyNumber.ts
 *
 * Safety numbers round 1 (Jan 2027): the "security code" two people compare
 * to be sure nobody (not even our own server) slipped a fake key into their
 * chat. Same idea as Signal's safety numbers / WhatsApp's security code.
 *
 * SkrimChat keys are per DEVICE (each phone/browser has its own Ed25519
 * signing key + X25519 identity key), so one person's half of the code
 * covers ALL of their active devices — like WhatsApp's code, it changes
 * when they add a device or reinstall.
 *
 * How one half is made (Signal's numeric fingerprint method, with a key
 * list instead of one key):
 *   keyList = for each device, sorted by signing key: signingKey || identityKey (raw bytes)
 *   h = SHA-512(version(2 bytes) || keyList || utf8(userId))
 *   repeat 5200 times: h = SHA-512(h || keyList)
 *   digits = first 30 bytes of h, in 6 chunks of 5 bytes, each chunk read as a
 *            big-endian number mod 100000, written as 5 digits.
 * The full code is both 30-digit halves, the smaller one first, so both
 * phones show the same 60 digits (12 blocks of 5).
 *
 * Nothing here is secret: it only reads PUBLIC keys. Pure functions only
 * (no storage, no network) so they are easy to test.
 */

import { base64ToBytes, concatBytes, utf8ToBytes } from "./codec";

/** One device's public keys (base64 raw), as GET /devices/:userId returns them. */
export interface DeviceKeys {
  deviceId: string;
  signingIdentityPublicKey: string;
  identityPublicKey: string;
}

export const SAFETY_NUMBER_VERSION = 1;
const ITERATIONS = 5200;
/** QR payload prefix; the version lets a later format be told apart. */
const QR_PREFIX = "skrim-sn";

/** A device's identity as one string: used to tell if the same keys were seen before. */
export function deviceKeyId(d: Pick<DeviceKeys, "signingIdentityPublicKey" | "identityPublicKey">): string {
  return `${d.signingIdentityPublicKey}|${d.identityPublicKey}`;
}

/** Keeps only devices with both keys, one per key pair, sorted by signing key (so order never matters). */
export function normaliseDevices(devices: DeviceKeys[]): DeviceKeys[] {
  const seen = new Set<string>();
  const out: DeviceKeys[] = [];
  for (const d of devices) {
    if (!d || !d.signingIdentityPublicKey || !d.identityPublicKey) continue;
    const id = deviceKeyId(d);
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(d);
  }
  out.sort((a, b) => (a.signingIdentityPublicKey < b.signingIdentityPublicKey ? -1 : a.signingIdentityPublicKey > b.signingIdentityPublicKey ? 1 : 0));
  return out;
}

async function sha512(bytes: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-512", bytes as BufferSource));
}

function chunkToDigits(bytes: Uint8Array, offset: number): string {
  // 5 bytes = 40 bits; stays exact in a JS number (< 2^53).
  let n = 0;
  for (let i = 0; i < 5; i++) n = n * 256 + bytes[offset + i];
  return String(n % 100000).padStart(5, "0");
}

/**
 * One person's 30-digit half. Returns null when the person has no device
 * with keys (nothing to check yet).
 */
export async function fingerprintHalf(userId: string, devices: DeviceKeys[]): Promise<string | null> {
  const list = normaliseDevices(devices);
  if (list.length === 0) return null;
  const keyList = concatBytes(
    ...list.flatMap((d) => [base64ToBytes(d.signingIdentityPublicKey), base64ToBytes(d.identityPublicKey)]),
  );
  const version = new Uint8Array([(SAFETY_NUMBER_VERSION >> 8) & 0xff, SAFETY_NUMBER_VERSION & 0xff]);
  let h = await sha512(concatBytes(version, keyList, utf8ToBytes(userId)));
  for (let i = 0; i < ITERATIONS; i++) h = await sha512(concatBytes(h, keyList));
  let out = "";
  for (let i = 0; i < 6; i++) out += chunkToDigits(h, i * 5);
  return out;
}

/** The 60-digit code both people see: the smaller half first. */
export function combineHalves(a: string, b: string): string {
  return a <= b ? a + b : b + a;
}

/** 12 blocks of 5 digits, for showing (3 rows of 4 reads well on a phone). */
export function formatSafetyNumber(code: string): string[] {
  const blocks: string[] = [];
  for (let i = 0; i < code.length; i += 5) blocks.push(code.slice(i, i + 5));
  return blocks;
}

export interface SafetyNumber {
  /** 60 digits. */
  code: string;
  myHalf: string;
  theirHalf: string;
}

export async function computeSafetyNumber(
  myUserId: string,
  myDevices: DeviceKeys[],
  theirUserId: string,
  theirDevices: DeviceKeys[],
): Promise<SafetyNumber | null> {
  const [myHalf, theirHalf] = await Promise.all([
    fingerprintHalf(myUserId, myDevices),
    fingerprintHalf(theirUserId, theirDevices),
  ]);
  if (!myHalf || !theirHalf) return null;
  return { code: combineHalves(myHalf, theirHalf), myHalf, theirHalf };
}

/**
 * What my QR code says: my half first, then theirs. The other phone reads
 * it and checks that MY half matches what it worked out for me, and THEIR
 * half matches its own.
 */
export function buildQrPayload(sn: SafetyNumber): string {
  return `${QR_PREFIX}:${SAFETY_NUMBER_VERSION}:${sn.myHalf}:${sn.theirHalf}`;
}

export type QrCheck =
  | { ok: true }
  | { ok: false; reason: "not_a_code" | "old_version" | "mismatch" };

/** Checks a scanned QR against the code this phone worked out. */
export function checkScannedQr(scanned: string, mine: SafetyNumber): QrCheck {
  const parts = String(scanned || "").trim().split(":");
  if (parts.length !== 4 || parts[0] !== QR_PREFIX || !/^\d{30}$/.test(parts[2]) || !/^\d{30}$/.test(parts[3])) {
    return { ok: false, reason: "not_a_code" };
  }
  if (Number(parts[1]) !== SAFETY_NUMBER_VERSION) return { ok: false, reason: "old_version" };
  // Their QR: their half first, then mine.
  if (parts[2] === mine.theirHalf && parts[3] === mine.myHalf) return { ok: true };
  return { ok: false, reason: "mismatch" };
}
