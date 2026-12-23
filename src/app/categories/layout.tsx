import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';

export const metadata: Metadata = buildMetadata({
  title: 'Browse Categories',
  description:
    'Explore Hamplard courses across fashion, beauty, food, media, and trades to find practical skills that match your goals.',
  path: '/categories',
});

export default function CategoriesLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
