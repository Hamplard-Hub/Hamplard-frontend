'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { formatUsdc } from '@/lib/utils';

const HERO_ID = 'course-hero';

/**
 * Mobile-only sticky bar with the course price and enroll CTA. It is hidden
 * while the hero is on screen and slides in once the hero scrolls out of view.
 */
export function StickyEnrollBar({ price }: { price: number }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const hero = document.getElementById(HERO_ID);
    if (!hero || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => setVisible(!entry.isIntersecting),
      { threshold: 0 },
    );
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-200 bg-white px-5 py-3 shadow-lg lg:hidden">
      <div className="flex items-center justify-between gap-4">
        <p className="text-lg font-bold text-ink-900">{formatUsdc(price)} USDC</p>
        <Link href="/login" className="btn-primary px-6 py-3 text-center">
          Enroll
        </Link>
      </div>
    </div>
  );
}
