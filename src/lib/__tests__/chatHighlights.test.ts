import { describe, it, expect } from 'vitest';
import { applyHighlight, isHighlightEvent, buildHighlightEvent, MAX_HIGHLIGHTS } from '../chat/chatHighlights';

describe('chat highlights (Connect & Veil round 8)', () => {
  it('adds once, removes, and keeps who added it', () => {
    let list = applyHighlight([], { action: 'add', messageId: 'm1', preview: '  see   you at 3 ' }, 'them', 1);
    expect(list).toEqual([{ messageId: 'm1', preview: 'see you at 3', addedBy: 'them', at: 1 }]);
    expect(applyHighlight(list, { action: 'add', messageId: 'm1', preview: 'x' }, 'me', 2)).toBe(list);
    list = applyHighlight(list, { action: 'remove', messageId: 'm1' }, 'me', 3);
    expect(list).toEqual([]);
  });
  it('caps the list', () => {
    let list: any[] = [];
    for (let i = 0; i < MAX_HIGHLIGHTS + 5; i++) list = applyHighlight(list, { action: 'add', messageId: `m${i}` }, 'me', i);
    expect(list.length).toBe(MAX_HIGHLIGHTS);
    expect(list[0].messageId).toBe('m5');
  });
  it('checks incoming events', () => {
    expect(isHighlightEvent(buildHighlightEvent('add', 'm1', 'hi'))).toBe(true);
    expect(isHighlightEvent({ attachmentType: 'highlight', action: 'drop', messageId: 'm1' })).toBe(false);
    expect(isHighlightEvent({ attachmentType: 'poll', action: 'add', messageId: 'm1' })).toBe(false);
  });
});
