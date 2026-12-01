import { NextRequest, NextResponse } from 'next/server';

type SessionRole = 'ADMIN' | 'RECRUITER' | 'CANDIDATE';

function decodeBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function asArrayBuffer(value: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(value.byteLength);
  new Uint8Array(copy).set(value);
  return copy;
}

async function readVerifiedRole(token: string): Promise<SessionRole | null> {
  const secret = process.env.JWT_SECRET;
  if (!secret) return null;

  try {
    const [encodedHeader, encodedPayload, encodedSignature] = token.split('.');
    if (!encodedHeader || !encodedPayload || !encodedSignature) return null;

    const header = JSON.parse(new TextDecoder().decode(decodeBase64Url(encodedHeader)));
    const payload = JSON.parse(new TextDecoder().decode(decodeBase64Url(encodedPayload)));
    if (header.alg !== 'HS256' || !payload.exp || payload.exp <= Math.floor(Date.now() / 1000)) return null;
    if (!['ADMIN', 'RECRUITER', 'CANDIDATE'].includes(payload.role)) return null;

    const key = await crypto.subtle.importKey(
      'raw',
      asArrayBuffer(new TextEncoder().encode(secret)),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      asArrayBuffer(decodeBase64Url(encodedSignature)),
      asArrayBuffer(new TextEncoder().encode(`${encodedHeader}.${encodedPayload}`))
    );

    return valid ? payload.role as SessionRole : null;
  } catch {
    return null;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Define route protection rules
  const isAdminRoute = pathname.startsWith('/admin');
  const isRecruiterRoute = pathname.startsWith('/recruiter');
  const isCandidateRoute = pathname.startsWith('/candidate');

  if (!isAdminRoute && !isRecruiterRoute && !isCandidateRoute) {
    return NextResponse.next();
  }

  const token = req.cookies.get('token')?.value;

  if (!token) {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(loginUrl);
  }

  const userRole = await readVerifiedRole(token);
  if (!userRole) {
    return NextResponse.redirect(new URL('/login', req.url));
  }

  if (pathname === '/admin' || pathname === '/admin/') {
    return userRole === 'ADMIN'
      ? NextResponse.redirect(new URL('/admin/dashboard', req.url))
      : NextResponse.redirect(new URL(getRoleDashboard(userRole), req.url));
  }
  if (pathname === '/recruiter' || pathname === '/recruiter/') {
    return userRole === 'RECRUITER'
      ? NextResponse.redirect(new URL('/recruiter/dashboard', req.url))
      : NextResponse.redirect(new URL(getRoleDashboard(userRole), req.url));
  }
  if (pathname === '/candidate' || pathname === '/candidate/') {
    return userRole === 'CANDIDATE'
      ? NextResponse.redirect(new URL('/candidate/dashboard', req.url))
      : NextResponse.redirect(new URL(getRoleDashboard(userRole), req.url));
  }

  const allowed =
    (isAdminRoute && userRole === 'ADMIN') ||
    (isRecruiterRoute && userRole === 'RECRUITER') ||
    (isCandidateRoute && userRole === 'CANDIDATE');
  return allowed
    ? NextResponse.next()
    : NextResponse.redirect(new URL(getRoleDashboard(userRole), req.url));
}

function getRoleDashboard(role: string): string {
  switch (role) {
    case 'ADMIN':
      return '/admin/dashboard';
    case 'RECRUITER':
      return '/recruiter/dashboard';
    case 'CANDIDATE':
      return '/candidate/dashboard';
    default:
      return '/login';
  }
}

export const config = {
  matcher: ['/admin/:path*', '/recruiter/:path*', '/candidate/:path*'],
};
