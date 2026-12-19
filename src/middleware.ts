import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Exact public paths and their sub-routes.
 * Matching is segment-aware: `/courses` is public but `/coursesX` is not.
 */
const PUBLIC_PATHS = [
  '/login',
  '/signup',
  '/forgot-password',
  '/auth/login',
  '/auth/signup',
  '/courses',
  '/certificates',
];

/**
 * Routes that require authentication.
 * Any path that starts with one of these prefixes (or equals it) is protected.
 */
const PROTECTED_PREFIXES = [
  '/dashboard',
  '/checkout',
  '/notifications',
  '/gift',
  '/settings',
];

/** Routes that require an INSTRUCTOR or ADMIN role. */
const INSTRUCTOR_PREFIX = '/dashboard/instructor';

const INSTRUCTOR_ROLES = new Set(['INSTRUCTOR', 'ADMIN']);

/** Returns true when the path is public (exact match or sub-route). */
function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(p + '/'),
  );
}

/** Returns true when the path requires the user to be authenticated. */
function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(p + '/'),
  );
}

/** Returns true when the path is inside the instructor dashboard. */
function isInstructorPath(pathname: string): boolean {
  return (
    pathname === INSTRUCTOR_PREFIX ||
    pathname.startsWith(INSTRUCTOR_PREFIX + '/')
  );
}

/** Reads the `role` claim from a JWT access token, or null if unavailable. */
function getTokenRole(token: string): string | null {
  const parts = token.split('.');
  if (parts.length < 2) return null;

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      '=',
    );
    const payload = JSON.parse(atob(padded)) as { role?: unknown };
    return typeof payload.role === 'string' ? payload.role : null;
  } catch {
    return null;
  }
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Root and public paths need no auth check.
  if (pathname === '/' || isPublicPath(pathname)) return NextResponse.next();

  const token = request.cookies.get('hamplard_token')?.value;

  if (!token && isProtectedPath(pathname)) {
    const url = new URL('/login', request.url);
    url.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(url);
  }

  if (isInstructorPath(pathname)) {
    const role = token ? getTokenRole(token) : null;
    if (!role || !INSTRUCTOR_ROLES.has(role)) {
      const url = new URL('/teach', request.url);
      url.searchParams.set('toast', 'instructor-only');
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon|public).*)'],
};
