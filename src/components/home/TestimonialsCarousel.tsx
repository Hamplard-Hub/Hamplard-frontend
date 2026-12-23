'use client';
import Image from 'next/image';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, Star, Quote } from 'lucide-react';
import { cn } from '@/lib/utils';

// ── Types ─────────────────────────────────────────────────────────

export interface Testimonial {
  id: string;
  name: string;
  role: string;
  courseTaken: string;
  quote: string;
  rating: number; // 1-5
  avatarUrl?: string | null;
}

interface TestimonialsCarouselProps {
  testimonials: Testimonial[];
  /** Auto-advance interval in milliseconds. Default: 5000ms (5 seconds) */
  autoAdvanceInterval?: number;
  /** Optional heading above the carousel */
  heading?: string;
  /** Optional subtitle below heading */
  subtitle?: string;
}

// ── Initials Avatar ───────────────────────────────────────────────

function InitialsAvatar({ name }: { name: string }) {
  const initials = name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br from-saffron-400 to-saffron-600 flex items-center justify-center text-white font-bold text-sm sm:text-base shrink-0">
      {initials}
    </div>
  );
}

// ── Star Rating ───────────────────────────────────────────────────

function StarRating({ rating }: { rating: number }) {
  const clampedRating = Math.min(5, Math.max(0, rating));
  
  return (
    <div className="flex items-center gap-0.5" aria-label={`${clampedRating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={cn(
            'w-4 h-4',
            star <= Math.round(clampedRating)
              ? 'fill-amber-400 text-amber-400'
              : 'text-gray-200'
          )}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

// ── Testimonial Card ──────────────────────────────────────────────

function TestimonialCard({ testimonial }: { testimonial: Testimonial }) {
  return (
    <div className="card p-6 h-full flex flex-col bg-white hover:shadow-lifted transition-shadow duration-200">
      {/* Quote icon */}
      <Quote className="w-8 h-8 text-saffron-200 mb-4" aria-hidden="true" />
      
      {/* Quote text */}
      <blockquote className="text-sm sm:text-base text-ink-700 leading-relaxed mb-6 flex-1">
        &ldquo;{testimonial.quote}&rdquo;
      </blockquote>
      
      {/* Author info */}
      <div className="flex items-center gap-3 pt-4 border-t border-ink-100">
        {testimonial.avatarUrl ? (
          <Image
            src={testimonial.avatarUrl}
            alt={`${testimonial.name} avatar`}
            width={56}
            height={56}
            sizes="(max-width: 640px) 48px, 56px"
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full object-cover shrink-0"
          />
        ) : (
          <InitialsAvatar name={testimonial.name} />
        )}
        
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-ink-900 truncate">{testimonial.name}</p>
          <p className="text-xs text-ink-500 truncate">{testimonial.role}</p>
          <p className="text-xs text-saffron-600 font-medium truncate mt-0.5">
            {testimonial.courseTaken}
          </p>
          <div className="mt-1.5">
            <StarRating rating={testimonial.rating} />
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Carousel Component ───────────────────────────────────────

export function TestimonialsCarousel({
  testimonials,
  autoAdvanceInterval = 5000,
  heading = 'What Our Students Say',
  subtitle = 'Real stories from learners who transformed their skills on Hamplard',
}: TestimonialsCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isPausedByUser, setIsPausedByUser] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  // Cards visible at once; mirrors the basis-* breakpoints on the slides below.
  // Starts at 1 on both server and client so hydration matches, then syncs on mount.
  const [itemsPerPage, setItemsPerPage] = useState(1);
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const totalTestimonials = testimonials.length;
  // Number of slide positions: the last one shows the final `itemsPerPage` cards,
  // so the track can never be translated past its content.
  const totalPositions = Math.max(1, totalTestimonials - itemsPerPage + 1);

  useEffect(() => {
    const md = window.matchMedia('(min-width: 768px)');
    const lg = window.matchMedia('(min-width: 1024px)');
    const update = () => setItemsPerPage(lg.matches ? 3 : md.matches ? 2 : 1);
    update();

    md.addEventListener('change', update);
    lg.addEventListener('change', update);
    return () => {
      md.removeEventListener('change', update);
      lg.removeEventListener('change', update);
    };
  }, []);

  // Keep the index in range when the breakpoint changes
  useEffect(() => {
    setActiveIndex((prev) => Math.min(prev, totalPositions - 1));
  }, [totalPositions]);

  // Check for reduced motion preference
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);

    const handleChange = (e: MediaQueryListEvent) => {
      setPrefersReducedMotion(e.matches);
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  // Auto-advance logic
  useEffect(() => {
    // Don't auto-advance if:
    // - User prefers reduced motion
    // - Carousel is paused by the user or pointer hover
    // - Less than 2 testimonials
    if (prefersReducedMotion || isPausedByUser || isHovered || totalPositions < 2) {
      return;
    }

    autoAdvanceTimerRef.current = setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % totalPositions);
    }, autoAdvanceInterval);

    return () => {
      if (autoAdvanceTimerRef.current) {
        clearTimeout(autoAdvanceTimerRef.current);
      }
    };
  }, [activeIndex, isPausedByUser, isHovered, prefersReducedMotion, totalPositions, autoAdvanceInterval]);

  const goToPrevious = useCallback(() => {
    setIsPausedByUser(true);
    setActiveIndex((prev) => (prev - 1 + totalPositions) % totalPositions);
  }, [totalPositions]);

  const goToNext = useCallback(() => {
    setIsPausedByUser(true);
    setActiveIndex((prev) => (prev + 1) % totalPositions);
  }, [totalPositions]);

  const goToIndex = useCallback((index: number) => {
    setIsPausedByUser(true);
    setActiveIndex(index);
  }, []);

  // Handle keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToPrevious();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToNext();
      }
    },
    [goToPrevious, goToNext]
  );

  if (totalTestimonials === 0) {
    return null;
  }

  return (
    <section
      className="py-12 sm:py-16"
      aria-roledescription="carousel"
      aria-label="Student testimonials"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={(event) => {
        if (
          event.target instanceof HTMLElement &&
          event.target.hasAttribute('data-carousel-rotation-control')
        ) {
          return;
        }
        setIsPausedByUser(true);
      }}
      onKeyDown={handleKeyDown}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-10 sm:mb-12">
          <h2 className="section-heading mb-2">{heading}</h2>
          {subtitle && (
            <p className="text-sm sm:text-base text-ink-500 max-w-2xl mx-auto">
              {subtitle}
            </p>
          )}
          {totalPositions > 1 && (
            <button
              type="button"
              data-carousel-rotation-control
              onClick={() => setIsPausedByUser((paused) => !paused)}
              disabled={prefersReducedMotion}
              aria-label={
                prefersReducedMotion
                  ? 'Automatic slide rotation is disabled by your reduced motion preference'
                  : isPausedByUser
                    ? 'Resume automatic slide rotation'
                    : 'Pause automatic slide rotation'
              }
              aria-pressed={isPausedByUser}
              className="mx-auto mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg border border-ink-200 px-4 text-sm font-medium text-ink-700 hover:bg-hamplard-lilac focus:outline-none focus:ring-2 focus:ring-hamplard-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isPausedByUser
                ? <Play className="h-4 w-4" aria-hidden="true" />
                : <Pause className="h-4 w-4" aria-hidden="true" />}
              {isPausedByUser ? 'Resume rotation' : 'Pause rotation'}
            </button>
          )}
        </div>

        {/* Carousel Container */}
        <div className="relative">
          {/* Previous Button */}
          <button
            type="button"
            onClick={goToPrevious}
            aria-label="Previous testimonial"
            className={cn(
              'hidden lg:flex absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1/2 z-10',
              'w-11 h-11 sm:w-12 sm:h-12 items-center justify-center rounded-full',
              'bg-white shadow-md border border-ink-100',
              'transition-all hover:bg-hamplard-lilac hover:scale-110',
              'focus:outline-none focus:ring-2 focus:ring-hamplard-primary focus:ring-offset-2'
            )}
          >
            <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6 text-hamplard-deep" aria-hidden="true" />
          </button>

          {/* Next Button */}
          <button
            type="button"
            onClick={goToNext}
            aria-label="Next testimonial"
            className={cn(
              'hidden lg:flex absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 z-10',
              'w-11 h-11 sm:w-12 sm:h-12 items-center justify-center rounded-full',
              'bg-white shadow-md border border-ink-100',
              'transition-all hover:bg-hamplard-lilac hover:scale-110',
              'focus:outline-none focus:ring-2 focus:ring-hamplard-primary focus:ring-offset-2'
            )}
          >
            <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6 text-hamplard-deep" aria-hidden="true" />
          </button>

          {/* Mobile Arrows */}
          <div className="flex lg:hidden items-center justify-between mb-4">
            <button
              type="button"
              onClick={goToPrevious}
              aria-label="Previous testimonial"
              className="w-11 h-11 flex items-center justify-center rounded-full bg-white shadow-sm border border-ink-200 hover:bg-hamplard-lilac transition-colors focus:outline-none focus:ring-2 focus:ring-hamplard-primary"
            >
              <ChevronLeft className="w-5 h-5 text-hamplard-deep" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goToNext}
              aria-label="Next testimonial"
              className="w-11 h-11 flex items-center justify-center rounded-full bg-white shadow-sm border border-ink-200 hover:bg-hamplard-lilac transition-colors focus:outline-none focus:ring-2 focus:ring-hamplard-primary"
            >
              <ChevronRight className="w-5 h-5 text-hamplard-deep" aria-hidden="true" />
            </button>
          </div>

          {/* Testimonials Track: a single row of slides, each 1/itemsPerPage wide.
              Gutters come from slide padding (not `gap`) so translate % maps exactly to slides. */}
          <div className="overflow-hidden">
            <div
              className={cn(
                'flex -mx-2 sm:-mx-3',
                !prefersReducedMotion && 'transition-transform duration-500 ease-in-out'
              )}
              style={{
                transform: `translateX(-${activeIndex * (100 / itemsPerPage)}%)`,
              }}
              role="group"
              aria-label="Testimonial slides"
              tabIndex={0}
              aria-live="polite"
              aria-atomic="true"
            >
              {testimonials.map((testimonial, index) => (
                <div
                  key={testimonial.id}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`Slide ${index + 1} of ${totalTestimonials}: ${testimonial.name}`}
                  className="shrink-0 basis-full md:basis-1/2 lg:basis-1/3 px-2 sm:px-3"
                >
                  <TestimonialCard testimonial={testimonial} />
                </div>
              ))}
            </div>
          </div>

          {/* Dot Navigation */}
          {totalPositions > 1 && (
            <div
              className="flex items-center justify-center gap-2 mt-8"
              role="group"
              aria-label="Testimonial navigation"
            >
              {testimonials.slice(0, totalPositions).map((testimonial, index) => (
                <button
                  key={testimonial.id}
                  type="button"
                  aria-current={index === activeIndex ? 'true' : undefined}
                  aria-label={`Go to testimonial ${index + 1} of ${totalPositions}`}
                  onClick={() => goToIndex(index)}
                  className="flex h-11 w-11 items-center justify-center rounded-full focus:outline-none focus:ring-2 focus:ring-hamplard-primary focus:ring-offset-2"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'rounded-full transition-all duration-300',
                      index === activeIndex
                        ? 'w-8 h-2 bg-hamplard-primary'
                        : 'w-2 h-2 bg-ink-200 hover:bg-ink-300'
                    )}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Status indicator (for accessibility and debugging) */}
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          Showing testimonial {activeIndex + 1} of {totalTestimonials}
        </div>
      </div>
    </section>
  );
}
