import type { Metadata } from 'next';
import { CheckoutContent } from '@/components/checkout/CheckoutContent';

export const metadata: Metadata = {
  title: 'Checkout',
  description: 'Complete your Hamplard course purchase securely with card or PayPal.',
};

export default function CheckoutPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-10 xl:px-10">
      <CheckoutContent />
    </main>
  );
}
