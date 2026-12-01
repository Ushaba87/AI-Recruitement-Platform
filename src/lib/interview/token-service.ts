import crypto from 'crypto';

export function generateSecureToken(): string {
  // Generate random 32-byte non-guessable hex token string
  return crypto.randomBytes(24).toString('hex');
}

export function buildInterviewInvitationUrl(token: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || 'http://localhost:3000';
  return `${baseUrl}/interview/${token}`;
}
