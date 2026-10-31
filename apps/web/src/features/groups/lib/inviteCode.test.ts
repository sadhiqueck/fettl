import { describe, expect, it } from 'vitest';
import { parseInviteCode } from './inviteCode';

describe('invite code entry', () => {
  it('accepts a code or shared link without joining from an arbitrary URL', () => {
    expect(parseInviteCode(' ab12cd ')).toBe('AB12CD');
    expect(parseInviteCode('https://app.sqck.online/groups/join/ab12cd?source=share')).toBe('AB12CD');
    expect(parseInviteCode('https://example.com/ab12cd')).toBeNull();
    expect(parseInviteCode('invalid')).toBeNull();
  });
});
