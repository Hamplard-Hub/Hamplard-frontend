import { afterEach, describe, expect, it, vi } from 'vitest';
import robots from '@/app/robots';
import { DISALLOWED_PATHS, buildMetadata } from '@/lib/seo';
import { metadata as checkoutMetadata } from '@/app/checkout/layout';
import { metadata as cartMetadata } from '@/app/cart/layout';
import { metadata as compareMetadata } from '@/app/compare/layout';
import { metadata as resetPasswordMetadata } from '@/app/reset-password/layout';
import { metadata as giftClaimMetadata } from '@/app/gift/claim/layout';
import { metadata as dashboardMetadata } from '@/app/dashboard/layout';
import { generateMetadata as generateBundleMetadata } from '@/app/bundles/[slug]/layout';
import { getBundleForMetadata } from '@/lib/api/server';
import type { Course } from '@/types';

vi.mock('@/lib/api/server', () => ({
  getBundleForMetadata: vi.fn(),
}));

describe('SEO & Robots Configuration', () => {
  it('DISALLOWED_PATHS includes sensitive routes: dashboard, gift-claim, checkout, cart, compare, and reset-password', () => {
    expect(DISALLOWED_PATHS).toContain('/dashboard');
    expect(DISALLOWED_PATHS).toContain('/gift/claim');
    expect(DISALLOWED_PATHS).toContain('/checkout');
    expect(DISALLOWED_PATHS).toContain('/cart');
    expect(DISALLOWED_PATHS).toContain('/compare');
    expect(DISALLOWED_PATHS).toContain('/reset-password');
  });

  it('robots() function disallows all DISALLOWED_PATHS in robots.txt rules', () => {
    const robotsConfig = robots();
    const rules = Array.isArray(robotsConfig.rules) ? robotsConfig.rules[0] : robotsConfig.rules;
    const disallowList = Array.isArray(rules?.disallow) ? rules.disallow : [rules?.disallow];

    expect(disallowList).toContain('/dashboard');
    expect(disallowList).toContain('/gift/claim');
    expect(disallowList).toContain('/checkout');
    expect(disallowList).toContain('/cart');
    expect(disallowList).toContain('/compare');
    expect(disallowList).toContain('/reset-password');
  });

  it('buildMetadata emits robots { index: false, follow: true } when noIndex is true', () => {
    const meta = buildMetadata({
      title: 'Private Page',
      path: '/private',
      noIndex: true,
    });

    expect(meta.robots).toEqual({ index: false, follow: true });
  });

  it('route layouts for sensitive paths emit noindex robots metadata', () => {
    expect(dashboardMetadata.robots).toMatchObject({ index: false });
    expect(checkoutMetadata.robots).toEqual({ index: false, follow: true });
    expect(cartMetadata.robots).toEqual({ index: false, follow: true });
    expect(compareMetadata.robots).toEqual({ index: false, follow: true });
    expect(resetPasswordMetadata.robots).toEqual({ index: false, follow: true });
    expect(giftClaimMetadata.robots).toEqual({ index: false, follow: true });
  });
});

describe('Bundle Page Metadata', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('emits bundle-specific title, description, and OG tags when bundle is fetched', async () => {
    vi.mocked(getBundleForMetadata).mockResolvedValue({
      id: 'bundle-1',
      slug: 'tailoring-starter-pack',
      title: 'Tailoring Starter Pack',
      description: 'Master pattern drafting and garment construction.',
      thumbnailUrl: 'https://cdn.hamplard.com/bundles/tailoring.jpg',
      totalValue: 120,
      bundlePrice: 80,
      courses: [{ id: 'c1' }, { id: 'c2' }] as unknown as Course[],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });

    const meta = await generateBundleMetadata({ params: { slug: 'tailoring-starter-pack' } });

    expect(meta.title).toBe('Tailoring Starter Pack');
    expect(meta.description).toBe('Master pattern drafting and garment construction.');
    expect(meta.openGraph).toMatchObject({
      title: 'Tailoring Starter Pack | Hamplard',
      description: 'Master pattern drafting and garment construction.',
      images: ['https://cdn.hamplard.com/bundles/tailoring.jpg'],
    });
  });

  it('falls back gracefully when bundle fetch fails', async () => {
    vi.mocked(getBundleForMetadata).mockResolvedValue(null);

    const meta = await generateBundleMetadata({ params: { slug: 'missing-bundle' } });

    expect(meta.title).toBe('Course Bundle');
    expect(meta.alternates?.canonical).toContain('/bundles/missing-bundle');
  });
});
