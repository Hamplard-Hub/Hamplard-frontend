import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';

export const metadata: Metadata = buildMetadata({
  title: 'Compare Courses',
  description: 'Compare courses side by side on Hamplard.',
  path: '/compare',
  noIndex: true,
});

export default function CompareLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
