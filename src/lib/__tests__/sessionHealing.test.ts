/**
 * Group messages Part 2 — self-healing 1:1 device sessions (session.ts).
 * Three simulated devices, each with its own IndexedDB universe, a fake
 * key server handing out one-time prekeys. Covers what groups hit all the
 * time: a member offline for the first message, a page reload, and two
 * people starting a session at the same moment.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { webKeyStorage } from '../keyStorage';
import { initiateSession, encryptMessage, decryptMessage } from '../session';
import type { PrekeyBundleResponse, SessionEnvelope } from '../types';

interface Party { name: string; db: IDBFactory; deviceId: string; bundle: () => PrekeyBundleResponse }

async function as<T>(p: Party, fn: () => Promise<T>): Promise<T> {
  const prev = (globalThis as any).indexedDB;
  (globalThis as any).indexedDB = p.db;
  try { return await fn(); } finally { (globalThis as any).indexedDB = prev; }
}

async function makeParty(name: string): Promise<Party> {
  const db = new IDBFactory();
  const p: Party = { name, db, deviceId: '', bundle: () => { throw new Error('unset'); } };
  const { identity, spk, otps } = await as(p, async () => ({
    identity: await webKeyStorage.getOrCreateDeviceIdentity(),
    spk: await webKeyStorage.generateSignedPrekey(),
    otps: await webKeyStorage.generateOneTimePrekeys(10),
  }));
  const remaining = [...otps];
  p.deviceId = identity.deviceId;
  p.bundle = () => ({
    userId: name,
    bundle: {
      identityPublicKey: identity.identityPublicKey,
      signingIdentityPublicKey: identity.signingIdentityPublicKey,
      signedPrekey: spk.publicKey,
      signedPreKeySignature: spk.signature,
      oneTimePrekey: remaining.shift() ?? null,
    },
  });
  return p;
}

let parties: Record<string, Party> = {};
const sid = (peer: Party) => `${peer.name}|${peer.deviceId}`;

async function send(from: Party, to: Party, text: string): Promise<SessionEnvelope> {
  return as(from, async () => {
    const s = await initiateSession(to.name, to.deviceId);
    return encryptMessage(s, text);
  });
}
const recv = (at: Party, from: Party, env: SessionEnvelope) => as(at, () => decryptMessage(sid(from), env));

beforeEach(async () => {
  parties = { a: await makeParty('alice'), b: await makeParty('bob'), c: await makeParty('cara') };
  vi.stubGlobal('fetch', async (url: string) => {
    const m = /\/keys\/bundle\/([^?]+)/.exec(url);
    const p = Object.values(parties).find(x => x.name === decodeURIComponent(m?.[1] || ''));
    if (!p) return new Response('{}', { status: 404 });
    return new Response(JSON.stringify(p.bundle()), { status: 200 });
  });
});

describe('self-healing sessions', () => {
  it('a member who missed the first messages can still read the next one', async () => {
    const { a, b } = parties;
    await send(a, b, 'm1 (bob offline)');
    await send(a, b, 'm2 (bob offline)');
    const m3 = await send(a, b, 'm3');
    expect(m3.initialMessage).toBeTruthy(); // header repeats until bob replies
    expect(await recv(b, a, m3)).toBe('m3');
    const r = await send(b, a, 'reply');
    expect(await recv(a, b, r)).toBe('reply');
    const m4 = await send(a, b, 'm4');
    expect(m4.initialMessage).toBeUndefined(); // acked -> no more header
    expect(await recv(b, a, m4)).toBe('m4');
  });

  it('keeps working after a reload (nothing important is only in memory)', async () => {
    const { a, b } = parties;
    expect(await recv(b, a, await send(a, b, 'hi'))).toBe('hi');
    expect(await recv(a, b, await send(b, a, 'hey'))).toBe('hey');
    // Re-import the module = a fresh page load with the same IndexedDB.
    vi.resetModules();
    const fresh = await import('../session');
    const env = await as(a, async () => fresh.encryptMessage(await fresh.initiateSession('bob', b.deviceId), 'after reload'));
    expect(await as(b, () => fresh.decryptMessage(sid(a), env))).toBe('after reload');
  });

  it('two people starting at the same time converge on one session', async () => {
    const { a, b } = parties;
    const fromA = await send(a, b, 'A first');
    const fromB = await send(b, a, 'B first');
    expect(await recv(b, a, fromA)).toBe('A first');
    expect(await recv(a, b, fromB)).toBe('B first');
    for (let i = 0; i < 3; i++) {
      expect(await recv(b, a, await send(a, b, `a${i}`))).toBe(`a${i}`);
      expect(await recv(a, b, await send(b, a, `b${i}`))).toBe(`b${i}`);
    }
  });

  it('a group of three: everyone reads everyone, in any order, with one person late', async () => {
    const { a, b, c } = parties;
    const aToB = await send(a, b, 'hello group'); const aToC = await send(a, c, 'hello group');
    expect(await recv(b, a, aToB)).toBe('hello group'); // cara offline, misses it
    const bToA = await send(b, a, 'hi from bob'); const bToC = await send(b, c, 'hi from bob');
    expect(await recv(a, b, bToA)).toBe('hi from bob');
    const cToA = await send(c, a, 'cara here'); const cToB = await send(c, b, 'cara here');
    expect(await recv(a, c, cToA)).toBe('cara here');
    expect(await recv(b, c, cToB)).toBe('cara here');
    expect(await recv(c, b, bToC)).toBe('hi from bob'); // late delivery of an older message
    for (const [x, y] of [[a, c], [c, a], [b, c], [c, b], [a, b]] as const) {
      expect(await recv(y, x, await send(x, y, `${x.name}->${y.name}`))).toBe(`${x.name}->${y.name}`);
    }
    void aToC;
  });

  it('rejects a tampered message without breaking the session', async () => {
    const { a, b } = parties;
    const env = await send(a, b, 'secret');
    const bad = { ...env, ratchet: { ...env.ratchet, ciphertext: env.ratchet.ciphertext.replace(/^./, c => (c === 'A' ? 'B' : 'A')) } };
    await expect(recv(b, a, bad)).rejects.toThrow();
    expect(await recv(b, a, env)).toBe('secret');
  });
});
