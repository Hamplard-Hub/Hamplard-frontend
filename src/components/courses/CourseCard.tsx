'use client';

import { useRef, useState, useEffect } from 'react';
import Link from 'next/link';
import { Clock, Heart, Star, Users } from 'lucide-react';
import { useIsWishlisted, useWishlistStore } from '@/lib/hooks/use-wishlist-store';
import { useCompareStore } from '@/lib/hooks/use-compare-store';
import { useHoverPrefetch } from '@/lib/hooks/useHoverPrefetch';
import { courseInstructorPath } from '@/lib/instructors';
import { SmartImage } from '@/components/ui/SmartImage';
import { currencyApi } from '@/lib/api/services';
import { CourseEffort } from '@/components/courses/CourseEffort';
import type { Course } from '@/types';
import {
  CURRENCY_PREFERENCE_CHANGED_EVENT,
  DISPLAY_CURRENCIES,
  cn,
  courseTotalMins,
  detectCurrencyFromLocale,
  formatLocalCurrency,
  formatUsdc,
  getPreferredCurrency,
  isDisplayCurrency,
  levelChip,
  savePreferredCurrency,
  type CurrencyRates,
  type DisplayCurrency,
} from '@/lib/utils';

type BadgeVariant = 'bestseller' | 'new' | 'hot';

const BADGE_STYLES: Record<BadgeVariant, string> = {
  bestseller: 'bg-hamplard-lilac text-hamplard-deep',
  new:        'bg-hamplard-lilac text-hamplard-deep',
  hot:        'bg-orange-100 text-orange-700',
};

interface Props {
  course: Course;
  href?: string;
  showProgress?: number;
  priority?: boolean;
  freeCta?: boolean;
}

export function CourseCard({
  course,
  href,
  showProgress,
  priority = false,
  freeCta = false,
}: Props) {
  const dest = href ?? `/dashboard/courses/${course.id}`;
  const mins = courseTotalMins(course.totalDuration ?? 0);

  // The instructor's name links to their public profile (Issue #415). When the
  // course carries no usable instructor identifier the name stays plain text.
  const instructorName = course.instructor?.name ?? 'Hamplard Instructor';
  const instructorHref = courseInstructorPath(course);

  // Warm the router cache for the course page once the pointer has rested
  // on the card for 200ms (skipped on touch devices, cancelled on early exit).
  const hoverPrefetch = useHoverPrefetch(dest);

  const isWishlisted  = useIsWishlisted(course.id);
  const toggleWishlistId = useWishlistStore((state) => state.toggle);
  const isComparing = useCompareStore((state) => state.isComparing(course.id));
  const addToCompare = useCompareStore((state) => state.add);
  const removeFromCompare = useCompareStore((state) => state.remove);
  const compareCount = useCompareStore((state) => state.courses.length);
  const [isHovered, setIsHovered]     = useState(false);
  const [showPreview, setShowPreview]  = useState(false);
  const [displayCurrency, setDisplayCurrency] = useState<DisplayCurrency>('USD');
  const [currencyRates, setCurrencyRates] = useState<CurrencyRates | null>(null);
  const [currencyRatesUnavailable, setCurrencyRatesUnavailable] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const badge        = course.badge as BadgeVariant | undefined;
  const rating       = course.rating != null ? Math.min(5, Math.max(0, course.rating)) : null;
  const reviewCount  = course.reviewCount ?? 0;
  const hasDiscount  = course.originalPrice != null && course.originalPrice > course.price;
  const discountPct  = hasDiscount ? Math.round((1 - course.price / course.originalPrice!) * 100) : 0;
  const hasEffortRow = courseEffortLabel(course) !== null || courseDifficulty(course) !== null;

  function handleMouseEnter() {
    setIsHovered(true);
    hoverPrefetch.onMouseEnter();
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => setShowPreview(true), 200);
  }

  function handleMouseLeave() {
    setIsHovered(false);
    setShowPreview(false);
    hoverPrefetch.onMouseLeave();
    if (timeoutRef.current) { clearTimeout(timeoutRef.current); timeoutRef.current = null; }
  }

  function toggleWishlist(e: React.MouseEvent) {
    // The wishlist button sits above the stretched card link — stop the click
    // from reaching it so the learner stays on the page.
    e.preventDefault();
    e.stopPropagation();
    toggleWishlistId(course.id);
  }

  function toggleCompare(e: React.ChangeEvent<HTMLInputElement>) {
    e.stopPropagation();
    if (isComparing) {
      removeFromCompare(course.id);
    } else {
      addToCompare(course);
    }
  }

  useEffect(() => {
    return () => { if (timeoutRef.current) clearTimeout(timeoutRef.current); };
  }, []);

  useEffect(() => {
    const initialCurrency = getPreferredCurrency() ?? detectCurrencyFromLocale();
    setDisplayCurrency(initialCurrency);

    const handleCurrencyPreferenceChange = (event: Event) => {
      const selectedCurrency = (event as CustomEvent<string>).detail;
      if (isDisplayCurrency(selectedCurrency)) setDisplayCurrency(selectedCurrency);
    };
    window.addEventListener(CURRENCY_PREFERENCE_CHANGED_EVENT, handleCurrencyPreferenceChange);

    let cancelled = false;
    if (!freeCta) {
      currencyApi
        .getRates()
        .then((rates) => {
          if (!cancelled) {
            setCurrencyRates(rates);
            setCurrencyRatesUnavailable(false);
          }
        })
        .catch(() => {
          if (!cancelled) setCurrencyRatesUnavailable(true);
        });
    }

    return () => {
      cancelled = true;
      window.removeEventListener(
        CURRENCY_PREFERENCE_CHANGED_EVENT,
        handleCurrencyPreferenceChange,
      );
    };
  }, [course.price, freeCta]);

  return (
    <div className="group block relative">
      <article
        className={cn(
          'card overflow-hidden transition-all duration-200',
          isHovered && 'shadow-lifted -translate-y-0.5',
        )}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        {/*
          The card is a single link to the course. The link is stretched over
          the whole card instead of wrapping it, so the instructor's name can
          be a real link to their profile without nesting one <a> inside
          another.
        */}
        <Link
          href={dest}
          className="absolute inset-0 z-0 rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-hamplard-primary focus-visible:ring-offset-2"
          aria-label={`View course: ${course.title}`}
        />

        {/* ── Thumbnail ── */}
        <div className="relative aspect-video bg-gradient-to-br from-saffron-100 to-saffron-200 overflow-hidden">
          <SmartImage
            src={course.thumbnailUrl}
            alt={`${course.title} course thumbnail`}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
            className="object-cover group-hover:scale-105 transition-transform duration-300"
            priority={priority}
            fallback={
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-4xl" aria-hidden="true">
                  {course.category === 'Tailoring'       ? '🧵' :
                   course.category === 'Baking'          ? '🍰' :
                   course.category === 'Photography'     ? '📷' :
                   course.category === 'Makeup Artistry' ? '💄' :
                   course.category === 'Hairstyling'     ? '💇' :
                   course.category === 'Nail Technology' ? '💅' : '🎓'}
                </span>
              </div>
            }
          />

          {/* Badge — top-left */}
          {badge && BADGE_STYLES[badge] && (
            <span className={cn(
              'absolute top-2.5 left-2.5 px-2.5 py-1 text-xs font-semibold rounded-full capitalize',
              BADGE_STYLES[badge],
            )}>
              {badge}
            </span>
          )}

          {/* Level chip (fallback when no badge) */}
          {!badge && (
            <div className="absolute top-2.5 left-2.5">
              <span className={levelChip(course.level)}>{course.level}</span>
            </div>
          )}

          {/* Wishlist heart — top-right */}
          <button
            type="button"
            onClick={toggleWishlist}
            aria-pressed={isWishlisted}
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            className="absolute top-2.5 right-2.5 z-10 p-1.5 rounded-full bg-white/90 hover:bg-white shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-hamplard-primary"
          >
            <Heart
              className={cn(
                'w-4 h-4 transition-colors',
                isWishlisted ? 'fill-rose-500 text-rose-500' : 'text-gray-400',
              )}
            />
          </button>

          {/* Preview video overlay */}
          {course.previewVideoUrl && (
            <div className="absolute inset-0 z-[1] bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <div className="w-10 h-10 rounded-full bg-white/90 flex items-center justify-center">
                <div className="w-0 h-0 border-t-[6px] border-t-transparent border-b-[6px] border-b-transparent border-l-[10px] border-l-ink-800 ml-1" />
              </div>
            </div>
          )}
        </div>

        {/* ── Content ── */}
        <div className="p-4">
          <p className="text-xs text-saffron-600 font-medium mb-1">{course.category}</p>
          <h3 className="text-sm font-semibold text-ink-900 mb-2 line-clamp-2 leading-snug">
            {course.title}
          </h3>
          <p className="text-xs text-ink-500 mb-3 truncate relative z-10">
            {instructorHref ? (
              <Link
                href={instructorHref}
                className="rounded hover:text-hamplard-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-hamplard-primary"
              >
                {instructorName}
              </Link>
            ) : (
              instructorName
            )}
          </p>

          {/* Difficulty meter + weekly time commitment */}
          <CourseEffort course={course} className="mb-3" />

          {/* Star rating + review count */}
          {rating !== null && (
            <div className="flex items-center gap-1.5 mb-3">
              <div className="flex items-center gap-0.5" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={cn(
                      'w-3.5 h-3.5',
                      star <= Math.round(rating)
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-gray-200',
                    )}
                  />
                ))}
              </div>
              <span className="text-xs font-semibold text-ink-700">{rating.toFixed(1)}</span>
              <span className="text-xs text-ink-400">({reviewCount.toLocaleString()})</span>
            </div>
          )}

          {/* Stats row (shown when no rating available) */}
          {rating === null && (
            <div className="flex items-center gap-3 text-[11px] text-ink-400 mb-3">
              {mins > 0 && (
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {mins < 60 ? `${mins}m` : `${Math.floor(mins / 60)}h ${mins % 60}m`}
                </span>
              )}
              {course.totalLessons > 0 && (
                <span>{course.totalLessons} lessons</span>
              )}
              {course._count?.enrollments > 0 && (
                <span className="flex items-center gap-1">
                  <Users className="w-3 h-3" />
                  {course._count.enrollments.toLocaleString()}
                </span>
              )}
            </div>
          )}

          {/* Time commitment + difficulty meter (Issue #486) */}
          {hasEffortRow && (
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-ink-500 mb-3">
              <CourseEffort course={course} />
              <DifficultyMeter course={course} />
            </div>
          )}

          {/* Progress bar (enrolled view) */}
          {showProgress !== undefined && (
            <div className="mb-3">
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${showProgress}%` }} />
              </div>
              <p className="text-[10px] text-ink-400 mt-1">{showProgress}% complete</p>
            </div>
          )}

          {/* Price / free enrollment CTA */}
          <div className="pt-3 border-t border-ink-100">
            {freeCta ? (
              <span className="block w-full rounded-lg bg-hamplard-primary px-4 py-2.5 text-center text-sm font-semibold text-white transition-colors group-hover:bg-hamplard-primary/90">
                Enroll Free
              </span>
            ) : (
              <div className="relative z-10 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  {currencyRates ? (
                    <p className="text-base font-bold text-ink-900">
                      ≈ {formatLocalCurrency(course.price, displayCurrency, currencyRates)}
                    </p>
                  ) : (
                    <p className="text-xs text-ink-400">
                      {currencyRatesUnavailable
                        ? 'Local conversion unavailable'
                        : 'Loading local estimate'}
                    </p>
                  )}
                  <p className="mt-0.5 text-xs text-ink-500">
                    {formatUsdc(course.price)} USDC
                  </p>
                  {hasDiscount && course.originalPrice != null && (
                    <div className="mt-1 flex items-center gap-2">
                      <span className="text-xs text-ink-400 line-through">
                        {currencyRates
                          ? formatLocalCurrency(
                              course.originalPrice,
                              displayCurrency,
                              currencyRates,
                            )
                          : formatUsdc(course.originalPrice)}
                      </span>
                      <span className="text-xs font-semibold text-rose-600">
                        -{discountPct}%
                      </span>
                    </div>
                  )}
                </div>

                <label className="shrink-0">
                  <span className="sr-only">Display currency for {course.title}</span>
                  <select
                    aria-label={`Display currency for ${course.title}`}
                    value={displayCurrency}
                    onClick={(event) => event.stopPropagation()}
                    onChange={(event) => {
                      const selectedCurrency = event.target.value;
                      if (isDisplayCurrency(selectedCurrency)) {
                        setDisplayCurrency(selectedCurrency);
                        savePreferredCurrency(selectedCurrency);
                      }
                    }}
                    className="rounded-md border border-ink-200 bg-white px-2 py-1 text-xs text-ink-700 focus:border-hamplard-primary focus:outline-none focus:ring-2 focus:ring-hamplard-primary/30"
                  >
                    {DISPLAY_CURRENCIES.map((currency) => (
                      <option key={currency.code} value={currency.code}>
                        {currency.code}
                      </option>
                    ))}
                  </select>
                </label>

                {course.status === 'ACTIVE' && (
                  <span className="text-xs font-medium text-saffron-600 bg-saffron-50 px-2 py-0.5 rounded-lg">
                    Enroll now
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Compare checkbox */}
          <div className="flex items-center gap-2 pt-3 border-t border-ink-100 mt-3 relative z-10">
            <input
              type="checkbox"
              id={`compare-${course.id}`}
              checked={isComparing}
              onChange={toggleCompare}
              disabled={!isComparing && compareCount >= 3}
              onClick={(e) => e.stopPropagation()}
              className="w-4 h-4 rounded border-ink-300 text-saffron-600 focus:ring-2 focus:ring-saffron-500 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <label
              htmlFor={`compare-${course.id}`}
              onClick={(e) => e.stopPropagation()}
              className={cn(
                'text-xs text-ink-600 select-none cursor-pointer',
                !isComparing && compareCount >= 3 && 'opacity-50 cursor-not-allowed'
              )}
            >
              Compare
            </label>
          </div>
        </div>
      </article>

      {/* ── Quick-preview tooltip ── */}
      {showPreview && course.description && (
        <div className="absolute left-0 right-0 top-full mt-2 p-3 bg-white rounded-lg shadow-lg border border-ink-100 z-20 animate-slide-up">
          <p className="text-sm text-ink-700 leading-relaxed line-clamp-3">
            {course.description}
          </p>
          <div className="flex items-center gap-3 mt-2 text-xs text-ink-400">
            {mins > 0 && (
              <span>{mins < 60 ? `${mins}m` : `${Math.floor(mins / 60)}h ${mins % 60}m`}</span>
            )}
            {course.totalLessons > 0 && <span>{course.totalLessons} lessons</span>}
            <span className="capitalize">{course.level}</span>
          </div>
        </div>
      )}
    </div>
  );
}
