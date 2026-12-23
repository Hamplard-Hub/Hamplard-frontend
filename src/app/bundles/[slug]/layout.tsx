import type { Metadata } from 'next';
import { getBundleForMetadata } from '@/lib/api/server';
import { buildMetadata, siteConfig } from '@/lib/seo';

type BundleLayoutProps = {
  children: React.ReactNode;
};

/**
 * The bundle detail page is a client component, so its per-bundle metadata
 * lives here in the server layout.
 */
export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const bundle = await getBundleForMetadata(params.slug);

  if (!bundle) {
    return buildMetadata({
      title: 'Course Bundle',
      description: `Explore curated course bundles and save on ${siteConfig.name}.`,
      path: `/bundles/${params.slug}`,
    });
  }

  const courseCount = bundle.courses?.length ?? 0;
  const description =
    bundle.description?.trim().slice(0, 300) ||
    `Get ${courseCount} practical ${courseCount === 1 ? 'course' : 'courses'} in the ${bundle.title} bundle on ${siteConfig.name}.`;

  return buildMetadata({
    title: bundle.title,
    description,
    path: `/bundles/${bundle.slug}`,
    images: bundle.thumbnailUrl ? [bundle.thumbnailUrl] : undefined,
    type: 'website',
  });
}

export default function BundleLayout({ children }: BundleLayoutProps) {
  return <>{children}</>;
}
