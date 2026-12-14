/** Group Info → chat hand-off and Group Info's real lists (announcements, polls). */
import { describe, it, expect, beforeEach } from 'vitest';
import { queueGroupAction, takeGroupAction, listAnnouncements, listPolls, rememberGroupItems } from '../groupChatActions';

class MemStorage { m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, v); } removeItem(k: string) { this.m.delete(k); } }
beforeEach(() => { (globalThis as any).localStorage = new MemStorage(); (globalThis as any).sessionStorage = new MemStorage(); });

describe('groupChatActions', () => {
  it('hands one action to the chat, once', () => {
    queueGroupAction('gconv-x', { kind: 'announcement', text: '  Match at 8 PM  ' });
    expect(takeGroupAction('gconv-x')).toEqual({ kind: 'announcement', text: 'Match at 8 PM' });
    expect(takeGroupAction('gconv-x')).toBeNull();
  });

  it('drops invalid polls (needs a question and 2+ options)', () => {
    queueGroupAction('g', { kind: 'poll', question: 'Where?', options: ['Ameerpet', ' '] });
    expect(takeGroupAction('g')).toBeNull();
    queueGroupAction('g', { kind: 'poll', question: 'Where?', options: ['Ameerpet', 'Gachibowli', ''] });
    expect(takeGroupAction('g')).toEqual({ kind: 'poll', question: 'Where?', options: ['Ameerpet', 'Gachibowli'] });
  });

  it('lists only real announcements and polls, newest first', () => {
    localStorage.setItem('skrimchat_messages_g', JSON.stringify([
      { id: '1', type: 'text', text: 'hi', sender: 'them', createdAt: 1 },
      { id: '2', type: 'text', text: 'Old news', announcement: true, sender: 'them', createdAt: 2 },
      { id: '3', type: 'text', text: 'Recalled', announcement: true, recalled: true, sender: 'me', createdAt: 3 },
      { id: '4', type: 'poll', sender: 'me', poll: { question: 'q', options: [] }, createdAt: 4 },
      { id: '5', type: 'poll', sender: 'me', poll: { question: 'q2', options: [], pollId: 'p5' }, createdAt: 5 },
      { id: '6', type: 'text', text: 'New news', announcement: true, sender: 'me', createdAt: 6 },
    ]));
    expect(listAnnouncements('g').map(m => m.id)).toEqual(['6', '2']);
    expect(listPolls('g').map(m => m.id)).toEqual(['5']);
    expect(listAnnouncements('other')).toEqual([]);
  });

  it('keeps announcements and polls after they leave the last-100 history', () => {
    const old = { id: 'a1', type: 'text', text: 'Match at 8', announcement: true, sender: 'them', createdAt: 10 } as any;
    rememberGroupItems('g', [old, { id: 'x', type: 'text', text: 'chat', sender: 'me', createdAt: 11 } as any]);
    localStorage.setItem('skrimchat_messages_g', JSON.stringify([{ id: 'y', type: 'text', text: 'newer', sender: 'me', createdAt: 99 }]));
    expect(listAnnouncements('g').map(m => m.id)).toEqual(['a1']);
    rememberGroupItems('g', [{ ...old, recalled: true }]); // a later recall still removes it
    expect(listAnnouncements('g')).toEqual([]);
  });
});
