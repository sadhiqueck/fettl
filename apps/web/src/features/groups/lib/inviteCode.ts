const CODE_PATTERN = /^[A-Z1-9]{6}$/i;

export function parseInviteCode(input: string): string | null {
  const value = input.trim();
  if (CODE_PATTERN.test(value)) return value.toUpperCase();
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    const code = url.pathname.match(/\/groups\/join\/([A-Z1-9]{6})\/?$/i)?.[1];
    return code?.toUpperCase() ?? null;
  } catch {
    return null;
  }
}
