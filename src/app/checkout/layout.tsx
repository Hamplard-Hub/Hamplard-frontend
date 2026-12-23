import type { Metadata } from 'next';
import { TopBar } from '@/components/layout/TopBar';
import { buildMetadata } from '@/lib/seo';

export const metadata: Metadata = buildMetadata({
  title: 'Checkout',
  description: 'Complete your purchase securely on Hamplard.',
  path: '/checkout',
  noIndex: true,
});

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="checkout-page min-h-screen bg-[var(--color-bg-page)]">
      <TopBar />
      {children}
    </div>
  );
}
