'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, ShoppingCart, RefreshCw } from 'lucide-react';

interface SegmentErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function CheckoutError({ error, reset }: SegmentErrorProps) {
  useEffect(() => {
    console.error('Checkout segment error:', error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="max-w-md w-full bg-white/5 border border-white/10 p-8 rounded-2xl shadow-lg flex flex-col items-center">
        <div className="w-12 h-12 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center mb-4">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold mb-2">Checkout Error</h2>
        <p className="text-slate-400 text-sm mb-6">
          Something went wrong while loading checkout. Your cart items are safe.
          {error?.digest ? ` (Ref: ${error.digest})` : ''}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 w-full">
          <button
            type="button"
            onClick={() => reset()}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-saffron-500 hover:bg-saffron-600 text-ink-900 font-semibold rounded-xl transition-all"
          >
            <RefreshCw className="w-4 h-4" />
            Try again
          </button>
          <Link
            href="/cart"
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 font-semibold rounded-xl border border-white/20 transition-all"
          >
            <ShoppingCart className="w-4 h-4" />
            Back to Cart
          </Link>
        </div>
      </div>
    </div>
  );
}
