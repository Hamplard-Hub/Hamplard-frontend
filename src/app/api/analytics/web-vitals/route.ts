import { NextResponse } from 'next/server';
import { z } from 'zod';

/** Web-vitals beacons are tiny; anything bigger is not a metric. */
const MAX_BODY_BYTES = 2 * 1024;

const webVitalSchema = z
  .object({
    name: z.enum(['CLS', 'FCP', 'FID', 'INP', 'LCP', 'TTFB']),
    value: z.number().nonnegative(),
    rating: z.enum(['good', 'needs-improvement', 'poor']),
    id: z.string().max(100).optional(),
    path: z.string().max(512).optional(),
    timestamp: z.number().int().nonnegative().optional(),
  })
  .strict();

export async function POST(request: Request) {
  const declaredLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'Payload too large' }, { status: 413 });
  }

  let body: string;
  try {
    body = await request.text();
  } catch {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }

  // Content-Length can be missing or wrong (chunked bodies), so check the real size too.
  if (new TextEncoder().encode(body).byteLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'Payload too large' }, { status: 413 });
  }

  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const result = webVitalSchema.safeParse(json);
  if (!result.success) {
    return NextResponse.json({ error: 'Invalid web-vitals metric' }, { status: 400 });
  }

  // No analytics sink yet: log only the validated fields outside production, drop otherwise.
  if (process.env.NODE_ENV !== 'production') {
    const { name, value, rating, path } = result.data;
    console.info('[Analytics Stub]', { name, value, rating, path });
  }

  return new NextResponse(null, { status: 204 });
}
