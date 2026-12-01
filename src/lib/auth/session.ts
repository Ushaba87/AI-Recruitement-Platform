import { NextRequest } from 'next/server';
import { verifyToken, TokenPayload } from './jwt';

export function getSessionUser(req: NextRequest): TokenPayload | null {
  // Check authorization header
  const authHeader = req.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    return verifyToken(token);
  }

  // Check cookie 'token'
  const cookieToken = req.cookies.get('token')?.value;
  if (cookieToken) {
    return verifyToken(cookieToken);
  }

  return null;
}
