'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RefreshCw, ShoppingCart } from 'lucide-react';

interface SegmentErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function CheckoutError({ error, reset }: SegmentErrorProps) {
  useEffect(() => {
    console.error('Checkout segment error:', error);
  }, [error]);

  return (
    <main className="mx-auto flex max-w-5xl flex-col items-center justify-center px-6 py-16 text-center">
      <div className="flex w-full max-w-md flex-col items-center rounded-2xl border border-ink-100 bg-white p-8 shadow-lg">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h2 className="mb-2 text-xl font-bold text-ink-900">Checkout Error</h2>
        <p className="mb-6 text-sm text-ink-500">
          Something went wrong while loading checkout. Your cart items are safe.
          {error.digest ? ` (Ref: ${error.digest})` : ''}
        </p>
        <div className="flex w-full flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={reset}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-saffron-500 px-4 py-2.5 font-semibold text-ink-900 hover:bg-saffron-600"
          >
            <RefreshCw className="h-4 w-4" />
            Try again
          </button>
          <Link
            href="/cart"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-ink-200 px-4 py-2.5 font-semibold text-ink-700 hover:bg-ink-50"
          >
            <ShoppingCart className="h-4 w-4" />
            Back to Cart
          </Link>
        </div>
      </div>
    </main>
  );
}
