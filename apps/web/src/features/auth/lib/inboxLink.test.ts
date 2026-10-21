import { describe, expect, it } from 'vitest';
import { inboxLinkFor } from './inboxLink';

describe('inbox shortcuts', () => {
  it('opens the inbox for a recognized address', () => {
    expect(inboxLinkFor(' Person@Gmail.com ')).toEqual({
      name: 'Gmail',
      url: 'https://mail.google.com/',
      provider: 'gmail',
    });
  });

  it('does not guess the provider for a custom domain', () => {
    expect(inboxLinkFor('person@company.com')).toBeNull();
    expect(inboxLinkFor('person@gmail.com.example')).toBeNull();
  });
});
