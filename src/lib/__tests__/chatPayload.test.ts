import { describe, it, expect } from 'vitest';
import { encodeChatText, decodeChatText } from '../chatPayload';

describe('chatPayload (CON-B44)', () => {
  it('leaves a plain message as its text', () => {
    expect(encodeChatText('hello')).toBe('hello');
    expect(decodeChatText('hello')).toEqual({ text: 'hello' });
  });

  it('carries the reply quote inside the message', () => {
    const raw = encodeChatText('sure!', { id: 'm1', fromSender: false, text: 'coming tonight?' });
    expect(raw).not.toBe('sure!');
    expect(decodeChatText(raw)).toEqual({ text: 'sure!', replyTo: { id: 'm1', fromSender: false, text: 'coming tonight?' } });
  });

  it('cuts long quotes and survives broken input', () => {
    const raw = encodeChatText('ok', { id: 'm2', fromSender: true, text: 'x'.repeat(500) });
    expect(decodeChatText(raw).replyTo?.text.length).toBe(140);
    expect(decodeChatText('⁣skr1⁣{not json').text).toBe('⁣skr1⁣{not json');
  });
});
