const DEFAULT_FOUNDERS = ['ayushraj.builds@gmail.com', 'ayushsinghhh019@gmail.com'];

/**
 * Resolves confirmed founder email allowlist from env + defaults.
 */
export function getAllowedFounders(): string[] {
  const fromEnv = [process.env.FOUNDER_EMAIL, process.env.FOUNDER_EMAILS]
    .filter(Boolean)
    .join(',')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_FOUNDERS, ...fromEnv]));
}

/**
 * Resolves accounts exempt from Focus Studio 7-day trial limits (founders + optional env allowlist).
 */
export function getSanctuaryExemptEmails(): string[] {
  const extra = (process.env.SANCTUARY_EXEMPT_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([...getAllowedFounders(), ...extra]));
}

export function isConfirmedFounderEmail(email?: string | null, emailConfirmedAt?: string | null): boolean {
  if (!emailConfirmedAt) return false;
  const clean = (email || '').trim().toLowerCase();
  if (!clean) return false;
  return getAllowedFounders().includes(clean);
}

export function isSanctuaryExemptUser(email?: string | null, emailConfirmedAt?: string | null): boolean {
  if (!emailConfirmedAt) return false;
  const clean = (email || '').trim().toLowerCase();
  if (!clean) return false;
  return getSanctuaryExemptEmails().includes(clean);
}
