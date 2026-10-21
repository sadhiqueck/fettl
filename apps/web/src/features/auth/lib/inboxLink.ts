const INBOXES: Record<string, { name: string; url: string }> = {
  'gmail.com': { name: 'Gmail', url: 'https://mail.google.com/' },
  'googlemail.com': { name: 'Gmail', url: 'https://mail.google.com/' },
  'outlook.com': { name: 'Outlook', url: 'https://outlook.live.com/mail/' },
  'hotmail.com': { name: 'Outlook', url: 'https://outlook.live.com/mail/' },
  'live.com': { name: 'Outlook', url: 'https://outlook.live.com/mail/' },
  'yahoo.com': { name: 'Yahoo Mail', url: 'https://mail.yahoo.com/' },
  'ymail.com': { name: 'Yahoo Mail', url: 'https://mail.yahoo.com/' },
  'icloud.com': { name: 'iCloud Mail', url: 'https://www.icloud.com/mail/' },
  'me.com': { name: 'iCloud Mail', url: 'https://www.icloud.com/mail/' },
  'mac.com': { name: 'iCloud Mail', url: 'https://www.icloud.com/mail/' },
  'zoho.com': { name: 'Zoho Mail', url: 'https://mail.zoho.com/' },
  'zohomail.in': { name: 'Zoho Mail', url: 'https://mail.zoho.com/' },
  'proton.me': { name: 'Proton Mail', url: 'https://mail.proton.me/' },
  'protonmail.com': { name: 'Proton Mail', url: 'https://mail.proton.me/' },
};

export function inboxLinkFor(email: string) {
  const domain = email.trim().toLowerCase().split('@')[1];
  return domain ? INBOXES[domain] ?? null : null;
}
