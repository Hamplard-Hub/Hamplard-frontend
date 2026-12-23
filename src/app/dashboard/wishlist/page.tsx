'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { BellRing, Heart, ShoppingCart, Trash2, TrendingDown } from 'lucide-react';
import { coursesApi, wishlistApi } from '@/lib/api/services';
import { CourseCard } from '@/components/courses/CourseCard';
import { Button } from '@/components/ui/Button';
import { Switch } from '@/components/ui/Switch';
import { formatUsdc } from '@/lib/utils';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { useCartStore } from '@/lib/hooks/use-cart-store';
import { useToast } from '@/lib/hooks/use-toast';
import { useWishlistHydrated, useWishlistStore } from '@/lib/hooks/use-wishlist-store';
import type { Course } from '@/types';

type BulkAction = 'move' | 'clear';

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

interface PriceDrop {
  course: Course;
  previousPrice: number;
  percent: number;
}

export default function WishlistPage() {
  const courseIds      = useWishlistStore((state) => state.courseIds);
  const removeFromList = useWishlistStore((state) => state.remove);
  const clearWishlist  = useWishlistStore((state) => state.clear);
  const priceAlerts    = useWishlistStore((state) => state.priceAlerts);
  const savedPrices    = useWishlistStore((state) => state.savedPrices);
  const setPriceAlert  = useWishlistStore((state) => state.setPriceAlert);
  const mergeAlerts    = useWishlistStore((state) => state.mergePriceAlerts);
  const recordPrice    = useWishlistStore((state) => state.recordPrice);
  const acknowledge    = useWishlistStore((state) => state.acknowledgePrice);
  const addToCart      = useCartStore((state) => state.addItems);
  const hydrated       = useWishlistHydrated();
  const toast          = useToast();

  const [bulkAction, setBulkAction]     = useState<BulkAction | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const [courses, setCourses] = useState<Record<string, Course>>({});
  const [loading, setLoading] = useState(true);
  // Ids we have already tried to fetch, so a course that 404s is not re-requested
  // on every render.
  const requested = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!hydrated) return;

    const missing = courseIds.filter((id) => !requested.current.has(id));
    if (missing.length === 0) { setLoading(false); return; }
    missing.forEach((id) => requested.current.add(id));

    let cancelled = false;
    setLoading(true);

    Promise.all(
      missing.map((id) =>
        coursesApi.get(id)
          .then((course) => [id, course] as const)
          .catch(() => null),
      ),
    )
      .then((results) => {
        if (cancelled) return;
        setCourses((prev) => {
          const next = { ...prev };
          results.forEach((entry) => { if (entry) next[entry[0]] = entry[1]; });
          return next;
        });
      })
      .catch((error) => {
        if (cancelled) return;
        console.error('Failed to load wishlist courses:', error);
        toast.error({ title: 'Unable to load saved courses', description: 'Please try again later.' });
      })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [hydrated, courseIds]);

  // Pull alert settings saved on the server once the local copy is ready.
  // When the backend is unreachable the locally persisted settings stay.
  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    wishlistApi.getPriceAlerts().then((alerts) => {
      if (!cancelled && alerts) mergeAlerts(alerts);
    });
    return () => { cancelled = true; };
  }, [hydrated, mergeAlerts]);

  // Remember the price each course had the first time we saw it, so later
  // visits can tell whether it dropped.
  useEffect(() => {
    Object.values(courses).forEach((course) => recordPrice(course.id, Number(course.price)));
  }, [courses, recordPrice]);

  // Driven by the store's order so un-hearting a card removes it immediately.
  const saved        = courseIds.map((id) => courses[id]).filter(Boolean) as Course[];

  const priceDrops = useMemo<Record<string, PriceDrop>>(() => {
    const drops: Record<string, PriceDrop> = {};
    saved.forEach((course) => {
      const previousPrice = savedPrices[course.id];
      const price = Number(course.price);
      if (!priceAlerts[course.id] || previousPrice == null || !(price < previousPrice)) return;
      drops[course.id] = {
        course,
        previousPrice,
        percent: previousPrice > 0 ? Math.round((1 - price / previousPrice) * 100) : 0,
      };
    });
    return drops;
  }, [saved, savedPrices, priceAlerts]);
  const dropList = Object.values(priceDrops);

  // Notify once per course and price while the page is open.
  const notifiedDrops = useRef<Set<string>>(new Set());
  useEffect(() => {
    const fresh = dropList.filter(({ course }) => !notifiedDrops.current.has(`${course.id}:${course.price}`));
    if (fresh.length === 0) return;
    fresh.forEach(({ course }) => notifiedDrops.current.add(`${course.id}:${course.price}`));
    toast.success({
      title: fresh.length === 1
        ? `Price drop: ${fresh[0].course.title}`
        : `${plural(fresh.length, 'course')} on your wishlist dropped in price`,
      description: fresh.length === 1
        ? `Now ${formatUsdc(fresh[0].course.price)} USDC, down from ${formatUsdc(fresh[0].previousPrice)}.`
        : 'Look for the price-drop badges below.',
    });
  }, [dropList, toast]);

  const handleTogglePriceAlert = async (course: Course, enabled: boolean) => {
    setPriceAlert(course.id, enabled);
    if (enabled) recordPrice(course.id, Number(course.price));
    const synced = await wishlistApi.setPriceAlert(course.id, enabled, Number(course.price));
    toast.success({
      title: enabled ? 'Price-drop alert on' : 'Price-drop alert off',
      description: [
        enabled
          ? `We will let you know if "${course.title}" drops below ${formatUsdc(savedPrices[course.id] ?? course.price)} USDC.`
          : `You will no longer get price alerts for "${course.title}".`,
        synced ? null : 'Saved on this device.',
      ].filter(Boolean).join(' '),
    });
  };

  const unavailable  = hydrated && !loading ? courseIds.length - saved.length : 0;
  const bulkDisabled = !hydrated || loading || bulkAction !== null;

  // ── Price-drop alerts (Issue #489) ────────────────────────────────────────
  // Remember the first price seen for every saved course so a later drop can be spotted.
  useEffect(() => {
    saved.forEach((course) => {
      if (priceAlerts[course.id]?.baselinePrice == null) recordPrice(course.id, course.price);
    });
  }, [saved, priceAlerts, recordPrice]);

  const priceDrops = useMemo(() => {
    const drops: Record<string, PriceDrop> = {};
    saved.forEach((course) => {
      const alert = priceAlerts[course.id];
      const previous = alert?.baselinePrice;
      if (!alert?.enabled || previous == null || previous <= 0) return;
      if (!Number.isFinite(course.price) || course.price >= previous) return;
      drops[course.id] = {
        course,
        previousPrice: previous,
        percent: Math.round((1 - course.price / previous) * 100),
      };
    });
    return drops;
  }, [saved, priceAlerts]);
  const dropList = useMemo(() => Object.values(priceDrops), [priceDrops]);

  // Raise one in-app notification per detected drop; the service ignores repeats.
  const notified = useRef<Set<string>>(new Set());
  useEffect(() => {
    dropList.forEach(({ course, previousPrice }) => {
      const key = `${course.id}:${course.price}`;
      if (notified.current.has(key)) return;
      notified.current.add(key);
      wishlistApi.notifyPriceDrop({
        courseId: course.id,
        courseTitle: course.title,
        previousPrice,
        currentPrice: course.price,
      }).catch(() => null);
    });
  }, [dropList]);

  const handleTogglePriceAlert = (course: Course) => {
    const enabled = !priceAlerts[course.id]?.enabled;
    setPriceAlert(course.id, enabled, course.price);
    wishlistApi.setPriceAlert(course.id, enabled).catch(() => null);
    toast.success({
      title: enabled ? 'Price-drop alert on' : 'Price-drop alert off',
      description: enabled
        ? `We'll let you know if "${course.title}" gets cheaper.`
        : `You won't get price alerts for "${course.title}".`,
    });
  };

  const handleMoveAllToCart = async () => {
    setBulkAction('move');
    try {
      // Give courses that failed to load earlier one more try, so a flaky
      // request does not silently leave them behind.
      const ids = [...courseIds];
      const retried = await Promise.all(
        ids
          .filter((id) => !courses[id])
          .map((id) => coursesApi.get(id).then((course) => [id, course] as const).catch(() => null)),
      );
      const found: Record<string, Course> = { ...courses };
      retried.forEach((entry) => { if (entry) found[entry[0]] = entry[1]; });
      if (retried.some(Boolean)) setCourses(found);

      const movable = ids.map((id) => found[id]).filter(Boolean) as Course[];
      if (movable.length === 0) {
        toast.error({
          title: 'Nothing was moved',
          description: 'We could not load your saved courses right now. Please try again.',
        });
        return;
      }

      const added = addToCart(movable);
      movable.forEach((course) => removeFromList(course.id));

      const details: string[] = [];
      const alreadyInCart = movable.length - added;
      if (alreadyInCart > 0) details.push(`${plural(alreadyInCart, 'course')} already in your cart.`);
      const leftBehind = ids.length - movable.length;
      if (leftBehind > 0) {
        details.push(`${plural(leftBehind, 'course')} could not be loaded and stayed in your wishlist.`);
      }

      toast.success({
        title: `Moved ${plural(movable.length, 'course')} to your cart`,
        description: details.join(' ') || undefined,
      });
    } finally {
      setBulkAction(null);
    }
  };

  const handleClearWishlist = () => {
    setBulkAction('clear');
    try {
      const count = courseIds.length;
      clearWishlist();
      setConfirmClear(false);
      toast.success({ title: 'Wishlist cleared', description: `Removed ${plural(count, 'course')}.` });
    } finally {
      setBulkAction(null);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="section-heading">Wishlist</h1>
          <p className="text-sm text-ink-500 mt-0.5">
            {courseIds.length} course{courseIds.length !== 1 ? 's' : ''} saved
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {courseIds.length > 0 && (
            <>
              <Button
                variant="primary"
                onClick={handleMoveAllToCart}
                disabled={bulkDisabled}
                isLoading={bulkAction === 'move'}
                loadingText="Moving…"
                icon={<ShoppingCart className="w-4 h-4" aria-hidden="true" />}
              >
                Move all to cart
              </Button>
              <Button
                variant="tertiary"
                onClick={() => setConfirmClear(true)}
                disabled={bulkDisabled}
                isLoading={bulkAction === 'clear'}
                loadingText="Clearing…"
                icon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
              >
                Clear wishlist
              </Button>
            </>
          )}
          <Link href="/" className="btn-secondary">
            Browse courses
          </Link>
        </div>
      </div>

      {!hydrated || loading ? (
        <div className="course-grid">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card overflow-hidden animate-pulse">
              <div className="aspect-video bg-ink-100" />
              <div className="p-4 space-y-2">
                <div className="h-3 bg-ink-100 rounded w-20" />
                <div className="h-4 bg-ink-100 rounded w-full" />
                <div className="h-3 bg-ink-100 rounded w-32" />
              </div>
            </div>
          ))}
        </div>
      ) : courseIds.length === 0 ? (
        <EmptyState
          icon={<Heart className="w-6 h-6" />}
          title="Your wishlist is empty"
          description="Tap the heart on any course to save it for later."
          actionLabel="Browse courses"
          actionHref="/"
        />
      ) : (
        <>
          {dropList.length > 0 && (
            <div
              role="status"
              className="mb-5 flex items-start gap-3 rounded-xl border border-leaf-500/30 bg-leaf-50 p-4 text-sm text-leaf-700"
            >
              <BellRing className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                <span className="font-semibold">
                  {dropList.length === 1
                    ? 'A course on your wishlist dropped in price.'
                    : `${plural(dropList.length, 'course')} on your wishlist dropped in price.`}
                </span>{' '}
                Now could be a good time to enroll.
              </p>
            </div>
          )}
          {dropList.length > 0 && (
            <section
              role="status"
              aria-labelledby="price-drop-heading"
              className="card mb-6 border border-rose-100 bg-rose-50/60 p-4"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600">
                  <TrendingDown className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 id="price-drop-heading" className="text-sm font-semibold text-ink-900">
                    {dropList.length === 1
                      ? 'A saved course just got cheaper'
                      : `${dropList.length} saved courses just got cheaper`}
                  </h2>
                  <ul className="mt-2 space-y-1.5">
                    {dropList.map(({ course, previousPrice, percent }) => (
                      <li key={course.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-600">
                        <span className="font-medium text-ink-800">{course.title}</span>
                        <span>
                          <span className="line-through text-ink-400">{formatUsdc(previousPrice)}</span>
                          {' → '}
                          <span className="font-semibold text-rose-700">{formatUsdc(course.price)}</span>
                          {' '}
                          <span className="text-rose-600">(−{percent}%)</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => acknowledgeDrop(course.id, course.price)}
                          className="text-xs font-medium text-saffron-700 hover:underline focus:outline-none focus-visible:underline"
                          aria-label={`Dismiss price drop for ${course.title}`}
                        >
                          Dismiss
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          )}

          <div className="course-grid">
            {saved.map((course) => {
              const drop = priceDrops[course.id];
              return (
                <div key={course.id} className="flex flex-col gap-2">
                  <CourseCard course={course} />
                  {drop && (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-leaf-50 px-3 py-2 text-xs text-leaf-700">
                      <span className="flex items-center gap-1.5 font-medium">
                        <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                        {drop.percent > 0 ? `Price dropped ${drop.percent}%` : 'Price dropped'}
                        <span className="font-normal">
                          (was {formatUsdc(drop.previousPrice)})
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => acknowledge(course.id, Number(course.price))}
                        className="rounded-md px-2 py-1 font-medium hover:bg-leaf-500/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-leaf-500"
                        aria-label={`Dismiss price drop for ${course.title}`}
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                  <div className="rounded-xl border border-ink-100 bg-white px-3 py-2">
                    <Switch
                      size="sm"
                      checked={Boolean(priceAlerts[course.id])}
                      onCheckedChange={(enabled) => handleTogglePriceAlert(course, enabled)}
                      label="Price-drop alert"
                      aria-label={`Price-drop alert for ${course.title}`}
                      className="items-center"
                    />
                  </div>
                </div>
              );
            })}
          </div>
          {unavailable > 0 && (
            <p className="text-xs text-ink-400 mt-4">
              {unavailable} saved course{unavailable !== 1 ? 's' : ''} could not be loaded right now.
            </p>
          )}
        </>
      )}

      <ConfirmDialog
        open={confirmClear}
        destructive
        title="Clear your wishlist?"
        description={`This removes all ${plural(courseIds.length, 'saved course')}. You can save them again from any course page.`}
        confirmLabel="Clear wishlist"
        loadingText="Clearing…"
        isLoading={bulkAction === 'clear'}
        onConfirm={handleClearWishlist}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}
