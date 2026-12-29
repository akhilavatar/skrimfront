import { describe, expect, it } from 'vitest';
import { addressIn, screenFor } from './draw';
import { fillVars, PATTERNS, render } from './content';
import { rng } from './rng';
import { T } from './i18n';

describe('UPI Scam Buster round 4: each message on its own kind of screen', () => {
  it('picks the screen from the kind of message', () => {
    expect(screenFor({ kind: 'sms', from: 'AX-SITARA', body: 'hi' })).toBe('sms');
    expect(screenFor({ kind: 'chat', from: 'Imran (saved contact)', body: 'hi' })).toBe('chat');
    expect(screenFor({ kind: 'collect', from: 'x', body: 'hi' })).toBe('pay');
    expect(screenFor({ kind: 'qr', from: 'x', body: 'hi' })).toBe('qr');
    expect(screenFor({ kind: 'call', from: '+91 98XXX XX012', body: 'Caller: hello' })).toBe('call');
    expect(screenFor({ kind: 'family', from: '+91 98XXX XX012 (call)', body: 'A voice that sounds like your son' })).toBe('call');
    expect(screenFor({ kind: 'kyc', from: 'x', body: 'Update at sitarabank-secure.example now' })).toBe('web');
    expect(screenFor({ kind: 'kyc', from: 'x', body: 'Update in the app' })).toBe('sms');
    expect(screenFor({ kind: 'prize', from: 'x', body: 'won' })).toBe('popup');
    expect(screenFor({ kind: 'courier', from: 'DK-DAKIYA', body: 'arrives' })).toBe('track');
    expect(screenFor({ kind: 'courier', from: 'Video call: "officer"', body: 'stay on call' })).toBe('video');
  });
  it('every message of the game gets a screen, and the browser bar shows its address', () => {
    const seen = new Set(PATTERNS.map((p) => screenFor(render({ pid: p.id, vars: fillVars(rng(5)) }))));
    for (const s of ['sms', 'chat', 'pay', 'qr', 'call', 'web', 'popup', 'track', 'video']) expect(seen.has(s as never)).toBe(true);
    expect(addressIn('go to kyc-verify-fast.test now')).toBe('kyc-verify-fast.test');
    expect(addressIn('nothing here')).toBeNull();
  });
  it('the words on the screens are in all 5 languages', () => {
    for (const k of ['scr_typing', 'scr_video', 'scr_ordered', 'scr_shipped', 'scr_out', 'scr_prize', 'scr_scanpay']) expect(T[k].length).toBe(5);
  });
});
