/**
 * Group messages Part 2 — sendEncryptedToGroup: one encrypted copy per
 * member device (plus the sender's other devices), packed into
 * "group-envelopes" frames; every recipient device can decrypt only its own.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';

vi.mock('../deviceRegistration', () => ({ ensureDeviceRegistered: async () => undefined }));
vi.mock('../../getSignalingUrl', () => ({ getSignalingHttpUrl: () => 'https://api.test', getSignalingUrl: () => 'wss://api.test/ws' }));

import { webKeyStorage } from '../keyStorage';
import { decryptMessage } from '../session';
import { sendEncryptedToGroup } from '../chatSend';
import { forgetCachedDevices } from '../deviceDirectory';

interface Device { user: string; db: IDBFactory; deviceId: string; bundle: () => any }
async function as<T>(d: Device, fn: () => Promise<T>): Promise<T> {
  const prev = (globalThis as any).indexedDB; (globalThis as any).indexedDB = d.db;
  try { return await fn(); } finally { (globalThis as any).indexedDB = prev; }
}
async function device(user: string): Promise<Device> {
  const d: Device = { user, db: new IDBFactory(), deviceId: '', bundle: () => null };
  const k = await as(d, async () => ({ id: await webKeyStorage.getOrCreateDeviceIdentity(), spk: await webKeyStorage.generateSignedPrekey(), otps: await webKeyStorage.generateOneTimePrekeys(5) }));
  d.deviceId = k.id.deviceId;
  const otps = [...k.otps];
  d.bundle = () => ({ userId: user, bundle: { identityPublicKey: k.id.identityPublicKey, signingIdentityPublicKey: k.id.signingIdentityPublicKey, signedPrekey: k.spk.publicKey, signedPreKeySignature: k.spk.signature, oneTimePrekey: otps.shift() ?? null } });
  return d;
}

class FakeSocket { readyState = 1; sent: any[] = []; send(x: string) { this.sent.push(JSON.parse(x)); } }

let devices: Device[] = [];
beforeEach(async () => {
  (globalThis as any).WebSocket = { OPEN: 1 };
  forgetCachedDevices();
  // Same five devices for every test (the app caches "my device id" for the page's life).
  if (!devices.length) devices = [await device('akhil'), await device('ravi'), await device('ravi'), await device('priya'), await device('akhil')];
  devices = devices.slice(0, 5);
  vi.stubGlobal('fetch', async (url: string, init?: any) => {
    if (url.endsWith('/devices/lookup')) {
      const { userIds } = JSON.parse(init.body);
      const map: Record<string, string[]> = {};
      for (const u of userIds) map[u] = devices.filter(d => d.user === u).map(d => d.deviceId);
      map['ghost'] = [];
      return new Response(JSON.stringify({ success: true, devices: map }), { status: 200 });
    }
    const m = /\/keys\/bundle\/([^?]+)\?deviceId=(.+)$/.exec(url);
    const d = devices.find(x => x.user === m?.[1] && x.deviceId === decodeURIComponent(m?.[2] || ''));
    return d ? new Response(JSON.stringify(d.bundle()), { status: 200 }) : new Response('{}', { status: 404 });
  });
});

describe('sendEncryptedToGroup', () => {
  it('encrypts one copy per member device (and my other device); each device reads only its own', async () => {
    const [me, ravi1, ravi2, priya, myLaptop] = devices;
    const sock = new FakeSocket();
    const res = await as(me, () => sendEncryptedToGroup(sock as any, 'akhil', ['akhil', 'ravi', 'priya', 'ghost'], '{"t":"live-chat-message","p":"namaste"}'));
    expect(res.ok).toBe(true);
    expect(res.devicesReached).toBe(3);
    expect(res.membersWithoutDevices).toEqual(['ghost']);
    expect(sock.sent).toHaveLength(1);
    const frame = sock.sent[0];
    expect(frame.type).toBe('group-envelopes');
    expect(frame.senderDeviceId).toBe(me.deviceId);
    expect(frame.envelopes.map((e: any) => e.targetDeviceId).sort()).toEqual([ravi1, ravi2, priya, myLaptop].map(d => d.deviceId).sort());
    expect(JSON.stringify(frame)).not.toContain('namaste');

    for (const d of [ravi1, ravi2, priya, myLaptop]) {
      const mine = frame.envelopes.find((e: any) => e.targetDeviceId === d.deviceId);
      expect(await as(d, () => decryptMessage(`akhil|${me.deviceId}`, mine.envelope))).toBe('{"t":"live-chat-message","p":"namaste"}');
      const other = frame.envelopes.find((e: any) => e.targetDeviceId !== d.deviceId);
      await expect(as(d, () => decryptMessage(`akhil|${me.deviceId}x`, other.envelope))).rejects.toThrow();
    }
  });

  it('splits a big group into frames within the server limits', async () => {
    const extra: Device[] = [];
    for (let i = 0; i < 70; i++) extra.push(await device(`m${i}`));
    devices.push(...extra);
    const sock = new FakeSocket();
    const res = await as(devices[0], () => sendEncryptedToGroup(sock as any, 'akhil', extra.map(d => d.user), 'hi'));
    expect(res.devicesReached).toBe(70);
    expect(sock.sent.length).toBeGreaterThan(1);
    for (const f of sock.sent) {
      expect(f.envelopes.length).toBeLessThanOrEqual(64);
      expect(JSON.stringify(f).length).toBeLessThan(65_536);
    }
    expect(sock.sent.reduce((n, f) => n + f.envelopes.length, 0)).toBe(71); // 70 members + my laptop
  }, 60_000);
});
