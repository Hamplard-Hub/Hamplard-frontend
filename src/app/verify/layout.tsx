import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';

export const metadata: Metadata = buildMetadata({
  title: 'Verify Certificate',
  description:
    'Verify authentic Hamplard course certificates and credentials anchored on the Stellar blockchain.',
  path: '/verify',
  noIndex: true,
});

export default function VerifyLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
