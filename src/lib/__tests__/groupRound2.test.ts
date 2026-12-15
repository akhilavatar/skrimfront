import { describe, expect, it } from 'vitest';
import { skippedSummary } from '../groupsApi';
import { letterAvatar, groupNameCache, rememberGroupMemberName, resolveGroupSenderDisplay } from '../groupChatMembership';

describe('Medium round 2: groups', () => {
  it('summarises who could not be added, ignoring people already in the group', () => {
    expect(skippedSummary([{ userId: 'a', reason: 'blocked' }, { userId: 'b', reason: 'not_found' }, { userId: 'c', reason: 'already_member' }]))
      .toBe("2 couldn't be added (1 blocked, 1 not found)");
    expect(skippedSummary([{ userId: 'c', reason: 'already_member' }])).toBe('');
    expect(skippedSummary(undefined)).toBe('');
  });

  it('uses a local letter avatar, never a third-party address with the account id', () => {
    const url = letterAvatar('Priya', 'user-123');
    expect(url.startsWith('data:image/svg+xml')).toBe(true);
    expect(url).not.toContain('user-123');
    const unknown = resolveGroupSenderDisplay('gconv-x', 'cognito-secret-id-999');
    expect(unknown.senderAvatar).not.toContain('dicebear');
    expect(unknown.senderAvatar).not.toContain('cognito-secret-id-999');
  });

  it('keeps a member name from a notice so old messages still show it after they leave', () => {
    rememberGroupMemberName('left-user-1', 'Ravi');
    expect(resolveGroupSenderDisplay('gconv-x', 'left-user-1').senderName).toBe('Ravi');
    // A later roster row with no name doesn't wipe the remembered one.
    groupNameCache.set('left-user-1', { displayName: null, username: null, avatarUrl: null });
    expect(groupNameCache.get('left-user-1')?.displayName).toBe('Ravi');
  });
});
