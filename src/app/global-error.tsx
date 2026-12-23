'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';
import '@/styles/globals.css';

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Last-resort error boundary for failures in the root layout or providers,
 * which `error.tsx` cannot catch. It replaces the root layout when active, so
 * it renders its own <html> and <body> and avoids any app providers or shared
 * components that may themselves be the cause of the crash.
 */
export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    console.error('Captured Global Error Boundary Exception:', error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#1E1B4B] px-6 py-12 text-center text-white">
          {/* Hamplard Logo — a plain anchor forces a full reload, rebuilding the crashed layout */}
          <a
            href="/"
            className="font-display text-2xl font-bold tracking-tight text-white mb-8 hover:text-saffron-300 transition-colors"
          >
            Hamplard
          </a>

          <div className="max-w-lg w-full bg-white/10 backdrop-blur-md border border-white/10 p-8 rounded-2xl shadow-2xl flex flex-col items-center">
            <div className="w-16 h-16 rounded-full bg-rose-500/20 text-rose-300 flex items-center justify-center mb-4">
              <AlertTriangle className="w-8 h-8" aria-hidden="true" />
            </div>

            {error?.digest && (
              <div className="inline-block px-3 py-1 bg-white/10 rounded-full text-xs font-semibold text-saffron-300 mb-3">
                Error ID: {error.digest}
              </div>
            )}

            <h1 className="text-3xl font-extrabold sm:text-4xl tracking-tight mb-3 text-white">
              Something went wrong
            </h1>

            <p className="text-slate-300 mb-8 text-sm sm:text-base leading-relaxed">
              Hamplard couldn&apos;t load properly. Please try again, or head back to the homepage.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 w-full justify-center">
              <button
                type="button"
                onClick={() => reset()}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 bg-saffron-500 hover:bg-saffron-600 text-ink-900 font-semibold rounded-xl transition-all shadow-md active:scale-95"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                Try again
              </button>

              <a
                href="/"
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 text-white font-semibold rounded-xl border border-white/20 transition-all active:scale-95"
              >
                <Home className="w-4 h-4" aria-hidden="true" />
                Go to homepage
              </a>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
