export type InboxProvider =
  | 'gmail'
  | 'outlook'
  | 'yahoo'
  | 'icloud'
  | 'zoho'
  | 'proton';

type InboxLink = { name: string; url: string; provider: InboxProvider };

const INBOXES: Record<string, InboxLink> = {
  'gmail.com': { name: 'Gmail', url: 'https://mail.google.com/', provider: 'gmail' },
  'googlemail.com': { name: 'Gmail', url: 'https://mail.google.com/', provider: 'gmail' },
  'outlook.com': { name: 'Outlook', url: 'https://outlook.live.com/mail/', provider: 'outlook' },
  'hotmail.com': { name: 'Outlook', url: 'https://outlook.live.com/mail/', provider: 'outlook' },
  'live.com': { name: 'Outlook', url: 'https://outlook.live.com/mail/', provider: 'outlook' },
  'yahoo.com': { name: 'Yahoo Mail', url: 'https://mail.yahoo.com/', provider: 'yahoo' },
  'ymail.com': { name: 'Yahoo Mail', url: 'https://mail.yahoo.com/', provider: 'yahoo' },
  'icloud.com': { name: 'iCloud Mail', url: 'https://www.icloud.com/mail/', provider: 'icloud' },
  'me.com': { name: 'iCloud Mail', url: 'https://www.icloud.com/mail/', provider: 'icloud' },
  'mac.com': { name: 'iCloud Mail', url: 'https://www.icloud.com/mail/', provider: 'icloud' },
  'zoho.com': { name: 'Zoho Mail', url: 'https://mail.zoho.com/', provider: 'zoho' },
  'zohomail.in': { name: 'Zoho Mail', url: 'https://mail.zoho.com/', provider: 'zoho' },
  'proton.me': { name: 'Proton Mail', url: 'https://mail.proton.me/', provider: 'proton' },
  'protonmail.com': { name: 'Proton Mail', url: 'https://mail.proton.me/', provider: 'proton' },
};

export function inboxLinkFor(email: string) {
  const domain = email.trim().toLowerCase().split('@')[1];
  return domain ? INBOXES[domain] ?? null : null;
}
