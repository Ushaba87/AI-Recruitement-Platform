import crypto from 'crypto';

/**
 * Generate a cryptographically secure raw token and its SHA-256 hash
 */
export function generateInterviewToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  return { rawToken, tokenHash };
}

/**
 * Hash a raw token string using SHA-256
 */
export function hashToken(rawToken: string): string {
  if (!rawToken) return '';
  return crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
}
