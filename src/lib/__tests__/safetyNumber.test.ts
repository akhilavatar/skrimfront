/**
 * Safety numbers round 1 — the code math (safetyNumber.ts) and the key
 * memory rules (contactKeys.ts).
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import {
  computeSafetyNumber,
  fingerprintHalf,
  formatSafetyNumber,
  buildQrPayload,
  checkScannedQr,
  type DeviceKeys,
} from '../e2e/safetyNumber';
import {
  diffDeviceList,
  diffOneDevice,
  verificationState,
  observeDeviceList,
  observeDevice,
  markVerified,
  acknowledgeChange,
  getContactKeys,
  takeUnshownChanges,
  configureContactKeysOwner,
  isSendPaused,
} from '../e2e/contactKeys';

function randKey(): string {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b));
}
function device(id: string): DeviceKeys {
  return { deviceId: id, signingIdentityPublicKey: randKey(), identityPublicKey: randKey() };
}

describe('safety number math', () => {
  it('both people see the same 60 digits, whatever order the devices come in', async () => {
    const a = [device('a1'), device('a2')];
    const b = [device('b1')];
    const mine = await computeSafetyNumber('alice', a, 'bob', b);
    const theirs = await computeSafetyNumber('bob', b, 'alice', [a[1], a[0]]);
    expect(mine).not.toBeNull();
    expect(mine!.code).toMatch(/^\d{60}$/);
    expect(theirs!.code).toBe(mine!.code);
    expect(formatSafetyNumber(mine!.code)).toHaveLength(12);
    expect(formatSafetyNumber(mine!.code).every((blk) => /^\d{5}$/.test(blk))).toBe(true);
  });

  it('changes when a device is added or a key is swapped, and depends on the user id', async () => {
    const a = [device('a1')];
    const base = await fingerprintHalf('alice', a);
    expect(await fingerprintHalf('alice', [...a, device('a2')])).not.toBe(base);
    expect(await fingerprintHalf('alice', [{ ...a[0], identityPublicKey: randKey() }])).not.toBe(base);
    expect(await fingerprintHalf('mallory', a)).not.toBe(base);
    expect(await fingerprintHalf('alice', a)).toBe(base);
  });

  it('has nothing to show without device keys', async () => {
    expect(await fingerprintHalf('alice', [])).toBeNull();
    expect(await fingerprintHalf('alice', [{ deviceId: 'x', signingIdentityPublicKey: '', identityPublicKey: '' }])).toBeNull();
    expect(await computeSafetyNumber('alice', [device('a1')], 'bob', [])).toBeNull();
  });

  it("the other phone's QR matches only when both halves match", async () => {
    const a = [device('a1')];
    const b = [device('b1')];
    const mine = (await computeSafetyNumber('alice', a, 'bob', b))!;
    const theirs = (await computeSafetyNumber('bob', b, 'alice', a))!;
    expect(checkScannedQr(buildQrPayload(theirs), mine)).toEqual({ ok: true });
    // My own QR scanned back is not a match (halves are the wrong way round).
    expect(checkScannedQr(buildQrPayload(mine), mine)).toEqual({ ok: false, reason: 'mismatch' });
    const fake = (await computeSafetyNumber('bob', [device('evil')], 'alice', a))!;
    expect(checkScannedQr(buildQrPayload(fake), mine)).toEqual({ ok: false, reason: 'mismatch' });
    expect(checkScannedQr('https://example.com', mine)).toEqual({ ok: false, reason: 'not_a_code' });
    expect(checkScannedQr(buildQrPayload(theirs).replace('skrim-sn:1', 'skrim-sn:9'), mine)).toEqual({ ok: false, reason: 'old_version' });
  });
});

describe('key memory rules', () => {
  it('remembers on first sight, then reports new devices and swapped keys but not devices that left', () => {
    const [d1, d2] = [device('d1'), device('d2')];
    const first = diffDeviceList('bob', undefined, [d1, d2], 1);
    expect(first.firstTime).toBe(true);
    expect(first.changes).toEqual([]);

    const left = diffDeviceList('bob', first.record, [d1], 2);
    expect(left.changes).toEqual([]);

    const d3 = device('d3');
    const added = diffDeviceList('bob', left.record, [d1, d3], 3);
    expect(added.changes.map((c) => [c.kind, c.deviceId])).toEqual([['new_device', 'd3']]);

    const swapped = diffDeviceList('bob', added.record, [{ ...d1, identityPublicKey: randKey() }, d3], 4);
    expect(swapped.changes.map((c) => [c.kind, c.deviceId])).toEqual([['keys_replaced', 'd1']]);
  });

  it('a header key matching what we know is quiet; a different one is a change', () => {
    const d1 = device('d1');
    const known = diffDeviceList('bob', undefined, [d1], 1).record;
    expect(diffOneDevice('bob', known, { deviceId: 'd1', identityPublicKey: d1.identityPublicKey }, 2).changes).toEqual([]);
    expect(diffOneDevice('bob', known, { deviceId: 'd1', identityPublicKey: randKey() }, 2).changes[0].kind).toBe('keys_replaced');
    expect(diffOneDevice('bob', known, { deviceId: 'd9', identityPublicKey: randKey() }, 2).changes[0].kind).toBe('new_device');
  });

  it('a verified contact with an unchecked new device is "changed" and paused; removing a device keeps it verified', () => {
    const [d1, d2] = [device('d1'), device('d2')];
    const rec = { ...diffDeviceList('bob', undefined, [d1, d2], 1).record, verifiedKeyIds: [`${d1.signingIdentityPublicKey}|${d1.identityPublicKey}`, `${d2.signingIdentityPublicKey}|${d2.identityPublicKey}`] };
    expect(verificationState(rec)).toBe('verified');
    const fewer = diffDeviceList('bob', rec, [d1], 2).record;
    expect(verificationState(fewer)).toBe('verified');
    expect(fewer.pausedSince).toBeUndefined();
    const more = diffDeviceList('bob', fewer, [d1, device('d3')], 3).record;
    expect(verificationState(more)).toBe('changed');
    expect(more.pausedSince).toBe(3);
    expect(verificationState(undefined)).toBe('unverified');
  });
});

describe('key memory store', () => {
  beforeEach(() => {
    (globalThis as any).indexedDB = new IDBFactory();
    configureContactKeysOwner(() => 'alice');
  });

  it('keeps the memory, marks verified, pauses on a new device, and Send anyway drops the tick', async () => {
    const d1 = device('d1');
    expect(await observeDeviceList('bob', [d1])).toEqual([]);
    await markVerified('bob', [d1]);
    expect(verificationState(await getContactKeys('bob'))).toBe('verified');

    const changes = await observeDevice('bob', { deviceId: 'd2', identityPublicKey: randKey() });
    expect(changes.map((c) => c.kind)).toEqual(['new_device']);
    const rec = await getContactKeys('bob');
    expect(verificationState(rec)).toBe('changed');
    expect(rec!.pausedSince).toBeTypeOf('number');

    expect((await takeUnshownChanges('bob')).length).toBe(1);
    expect(await takeUnshownChanges('bob')).toEqual([]);

    await acknowledgeChange('bob');
    const after = await getContactKeys('bob');
    expect(verificationState(after)).toBe('unverified');
    expect(after!.pausedSince).toBeUndefined();
  });

  it('a device list without keys (older server) changes nothing', async () => {
    await observeDeviceList('bob', [device('d1')]);
    const before = await getContactKeys('bob');
    expect(await observeDeviceList('bob', [{ deviceId: 'd2', signingIdentityPublicKey: '', identityPublicKey: '' }])).toEqual([]);
    expect(await getContactKeys('bob')).toEqual(before);
  });

  it('two accounts on one browser keep separate memories', async () => {
    await observeDeviceList('bob', [device('d1')]);
    await markVerified('bob', [(await getContactKeys('bob'))!.devices[0]]);
    configureContactKeysOwner(() => 'carol');
    expect(await getContactKeys('bob')).toBeUndefined();
  });
});

describe('round 3: notices and the pause', () => {
  beforeEach(() => {
    (globalThis as any).indexedDB = new IDBFactory();
    configureContactKeysOwner(() => 'alice');
  });

  it("a record started from one message header learns the person's other devices quietly", async () => {
    const [d1, d2] = [device('d1'), device('d2')];
    await observeDevice('bob', { deviceId: 'd1', identityPublicKey: d1.identityPublicKey });
    expect(await observeDeviceList('bob', [d1, d2])).toEqual([]);
    // From now on the list is known, so a third device is a change.
    expect((await observeDeviceList('bob', [d1, d2, device('d3')])).map((c) => c.kind)).toEqual(['new_device']);
  });

  it('sending pauses only for a verified contact with an unchecked device, until Send anyway', async () => {
    const d1 = device('d1');
    await observeDeviceList('bob', [d1]);
    await observeDeviceList('bob', [d1, device('d2')]);
    expect(await isSendPaused('bob')).toBe(false); // never verified: notice only

    configureContactKeysOwner(() => 'alice2');
    await observeDeviceList('bob', [d1]);
    await markVerified('bob', [d1]);
    expect(await isSendPaused('bob')).toBe(false);
    await observeDeviceList('bob', [d1, device('d9')]);
    expect(await isSendPaused('bob')).toBe(true);
    await acknowledgeChange('bob');
    expect(await isSendPaused('bob')).toBe(false);
  });

  it('checking the code again lifts the pause and keeps the tick', async () => {
    const d1 = device('d1');
    const d2 = device('d2');
    await observeDeviceList('bob', [d1]);
    await markVerified('bob', [d1]);
    await observeDeviceList('bob', [d1, d2]);
    expect(await isSendPaused('bob')).toBe(true);
    await markVerified('bob', [d1, d2]);
    expect(await isSendPaused('bob')).toBe(false);
    expect(verificationState(await getContactKeys('bob'))).toBe('verified');
  });
});
