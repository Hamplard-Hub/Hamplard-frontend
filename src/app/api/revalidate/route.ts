import { createHash, timingSafeEqual } from 'crypto';
import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';

/** Only these sections can be revalidated on demand. */
const ALLOWED_PREFIXES = ['/courses/', '/categories/', '/instructors/'];

/** Compares in constant time. Hashing first gives equal lengths, so the length is not leaked either. */
function secretMatches(given: unknown, expected: string): boolean {
  if (typeof given !== 'string' || given.length === 0) return false;
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

function isAllowedPath(path: string): boolean {
  return (
    ALLOWED_PREFIXES.some((prefix) => path.startsWith(prefix) && path.length > prefix.length) &&
    !path.split('/').some((segment) => segment === '..' || segment === '.') &&
    !path.includes('\\')
  );
}

/**
 * On-demand revalidation API route for instructors' content updates.
 * 
 * This endpoint allows instructors or admin systems to trigger immediate
 * cache invalidation when course content is updated, without waiting for
 * the 5-minute ISR revalidation period.
 * 
 * @example
 * POST /api/revalidate
 * Authorization: Bearer your-revalidation-token
 * { "path": "/courses/course_123" }
 *
 * The secret is still accepted in the body for existing callers:
 * {
 *   "path": "/courses/course_123",
 *   "secret": "your-revalidation-token"
 * }
 * 
 * Or revalidate a category:
 * {
 *   "path": "/categories/tailoring",
 *   "secret": "your-revalidation-token"
 * }
 */

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { path, secret } = body;

    // Verify the secret token to prevent unauthorized revalidation
    const revalidationSecret = process.env.REVALIDATION_SECRET;
    
    if (!revalidationSecret) {
      return NextResponse.json(
        { 
          revalidated: false, 
          error: 'Revalidation is not configured on this server' 
        },
        { status: 500 }
      );
    }

    const header = request.headers.get('authorization');
    const given = header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : secret;
    if (!secretMatches(given, revalidationSecret)) {
      return NextResponse.json(
        { revalidated: false, error: 'Invalid secret' },
        { status: 401 }
      );
    }

    // Validate path parameter
    if (!path || typeof path !== 'string') {
      return NextResponse.json(
        { revalidated: false, error: 'Path parameter is required' },
        { status: 400 }
      );
    }

    if (!isAllowedPath(path)) {
      return NextResponse.json(
        { revalidated: false, error: `Path must start with ${ALLOWED_PREFIXES.join(', ')}` },
        { status: 400 }
      );
    }

    // Revalidate the specified path
    revalidatePath(path);

    return NextResponse.json({ 
      revalidated: true, 
      path,
      now: Date.now() 
    });
  } catch (error) {
    return NextResponse.json(
      { 
        revalidated: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      },
      { status: 500 }
    );
  }
}
