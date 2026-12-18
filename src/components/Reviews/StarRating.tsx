import React, { useRef, useState } from "react";

const LABELS = ["", "Awful", "Poor", "Okay", "Good", "Excellent"] as const;
const DESC = [
  "",
  "Not what I expected.",
  "Needs more depth.",
  "Decent, worth watching.",
  "Solid and well-structured.",
  "Absolutely outstanding!",
] as const;

const STAR_POINTS =
  "20,3 24.9,14.6 37.6,15.6 28.3,24.4 31.1,37 20,30.4 8.9,37 11.7,24.4 2.4,15.6 15.1,14.6";

const EMPTY_COUNTS: RatingCounts = [0, 0, 0, 0, 0];

/** Review counts per star level, ordered from 1 star to 5 stars. */
export type RatingCounts = readonly [number, number, number, number, number];

/** Course metadata shown in the selector header. */
export interface StarRatingCourse {
  /** Course title, e.g. "Modern Tailoring". */
  title: string;
  /** Instructor display name. */
  instructorName?: string;
  /** Number of lessons in the course. */
  lessonCount?: number;
  /** Optional icon/thumbnail rendered in the course badge. Defaults to the title's initial. */
  icon?: React.ReactNode;
}

export interface StarRatingSelectorProps {
  /** Course being rated. When omitted, the course header is not rendered. */
  course?: StarRatingCourse;
  /** Controlled rating (0 = no rating, 1–5 = stars). */
  value?: number;
  /** Initial rating when uncontrolled. */
  defaultValue?: number;
  /** Called whenever the rating changes (0 when cleared). */
  onChange?: (rating: number) => void;
  /** Existing review counts per star level, ordered 1★ → 5★. */
  ratingCounts?: RatingCounts;
  /** Prompt heading. */
  heading?: string;
  /** Supporting copy below the heading. */
  description?: string;
  className?: string;
}

function clampRating(n: number): number {
  return Math.max(0, Math.min(5, Math.round(n)));
}

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      viewBox="0 0 40 40"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="block h-10 w-10"
    >
      <polygon
        points={STAR_POINTS}
        strokeWidth={1.8}
        strokeLinejoin="round"
        className={
          filled
            ? "fill-hamplard-primary stroke-hamplard-primary transition-colors duration-150"
            : "fill-ink-50 stroke-ink-500/60 transition-colors duration-150 dark:fill-ink-700 dark:stroke-ink-500"
        }
      />
    </svg>
  );
}

export default function StarRatingSelector({
  course,
  value,
  defaultValue = 0,
  onChange,
  ratingCounts = EMPTY_COUNTS,
  heading = "How would you rate this course?",
  description = "Your rating helps other students find great content.",
  className = "",
}: StarRatingSelectorProps) {
  const isControlled = value !== undefined;
  const [internalSel, setInternalSel] = useState(() => clampRating(defaultValue));
  const sel = isControlled ? clampRating(value) : internalSel;

  const [hov, setHov] = useState(0);
  const [focusIdx, setFocusIdx] = useState(sel || 1);
  const starRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const total = ratingCounts.reduce((a, b) => a + b, 0);
  const active = hov || sel;
  const pillActive = active > 0;
  const pillText = active ? `${active} — ${LABELS[active]}` : "No rating yet";
  const avgNum = sel ? `${sel}.0` : "—";
  const avgSub = sel ? DESC[sel] : "Select a rating above";

  function setSel(next: number) {
    const clamped = clampRating(next);
    if (!isControlled) setInternalSel(clamped);
    if (clamped !== sel) onChange?.(clamped);
  }

  function handleStarClick(i: number) {
    setSel(sel === i ? 0 : i);
    setHov(0);
    setFocusIdx(i);
  }

  function focusStar(i: number) {
    const clamped = Math.max(1, Math.min(5, i));
    setFocusIdx(clamped);
    setSel(clamped);
    setHov(0);
    starRefs.current[clamped - 1]?.focus();
  }

  function handleStarKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, i: number) {
    switch (e.key) {
      case "ArrowRight":
      case "ArrowUp":
        e.preventDefault();
        focusStar(i + 1);
        break;
      case "ArrowLeft":
      case "ArrowDown":
        e.preventDefault();
        focusStar(i - 1);
        break;
      case "Home":
        e.preventDefault();
        focusStar(1);
        break;
      case "End":
        e.preventDefault();
        focusStar(5);
        break;
      case " ":
      case "Enter":
        e.preventDefault();
        setSel(i);
        setHov(0);
        setFocusIdx(i);
        break;
      default:
        break;
    }
  }

  function clearAll() {
    setSel(0);
    setHov(0);
  }

  const courseMeta = course
    ? [
        course.instructorName ? `By ${course.instructorName}` : null,
        typeof course.lessonCount === "number"
          ? `${course.lessonCount} lesson${course.lessonCount === 1 ? "" : "s"}`
          : null,
      ].filter(Boolean)
    : [];

  return (
    <div className={`w-full max-w-[460px] font-sans ${className}`}>
      <div className="overflow-hidden rounded-xl border border-ink-200 bg-white dark:border-ink-700 dark:bg-ink-900">
        {/* Header */}
        <div className="border-b border-ink-200 px-6 pb-4 pt-5 dark:border-ink-700">
          {course && (
            <div className="mb-4 flex items-center gap-2.5">
              <div
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-hamplard-lilac text-lg text-hamplard-mid dark:bg-hamplard-deep dark:text-hamplard-lilac"
              >
                {course.icon ?? course.title.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="m-0 truncate text-sm font-medium text-ink-900 dark:text-ink-100">
                  {course.title}
                </p>
                {courseMeta.length > 0 && (
                  <p className="m-0 truncate text-xs text-ink-500 dark:text-ink-200">
                    {courseMeta.join(" · ")}
                  </p>
                )}
              </div>
            </div>
          )}

          <p className="mb-1 text-[15px] font-medium text-ink-900 dark:text-ink-100">{heading}</p>
          <p className="mb-4 text-[13px] text-ink-500 dark:text-ink-200">{description}</p>

          {/* Stars */}
          <div role="radiogroup" aria-label="Star rating" className="mb-3 flex items-center gap-0.5">
            {[1, 2, 3, 4, 5].map((i) => (
              <button
                key={i}
                ref={(el) => {
                  starRefs.current[i - 1] = el;
                }}
                type="button"
                role="radio"
                aria-label={`${i} star${i > 1 ? "s" : ""}`}
                aria-checked={sel === i}
                tabIndex={focusIdx === i ? 0 : -1}
                onFocus={() => setFocusIdx(i)}
                onMouseEnter={() => setHov(i)}
                onMouseLeave={() => setHov(0)}
                onClick={() => handleStarClick(i)}
                onKeyDown={(e) => handleStarKeyDown(e, i)}
                className="cursor-pointer rounded border-0 bg-transparent p-1 leading-none transition-transform duration-100 ease-out active:scale-[0.92] focus:outline-none focus-visible:ring-2 focus-visible:ring-hamplard-primary focus-visible:ring-offset-2 dark:focus-visible:ring-offset-ink-900"
              >
                <StarIcon filled={i <= active} />
              </button>
            ))}
          </div>

          {/* Pill + Clear */}
          <div className="flex items-center gap-2.5">
            <div
              className={`inline-flex min-w-[130px] items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-medium transition-colors duration-150 ${
                pillActive
                  ? "border-hamplard-primary/50 bg-hamplard-lilac text-hamplard-mid dark:border-hamplard-primary dark:bg-hamplard-deep dark:text-hamplard-lilac"
                  : "border-ink-200 bg-ink-50 text-ink-500 dark:border-ink-700 dark:bg-ink-700 dark:text-ink-200"
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-150 ${
                  pillActive ? "bg-hamplard-primary" : "bg-ink-200 dark:bg-ink-500"
                }`}
              />
              <span>{pillText}</span>
            </div>
            {sel > 0 && (
              <button
                type="button"
                aria-label="Clear rating"
                onClick={clearAll}
                className="ml-auto cursor-pointer border-0 bg-transparent p-0 text-xs text-ink-500 underline underline-offset-2 hover:text-ink-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-hamplard-primary dark:text-ink-200 dark:hover:text-ink-100"
              >
                Clear
              </button>
            )}
          </div>

          <div aria-live="polite" className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-ink-900 dark:text-ink-100">{avgNum}</span>
            <span className="text-[13px] text-ink-500 dark:text-ink-200">{avgSub}</span>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 pb-5 pt-4">
          <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-200">
            Rating breakdown
          </p>

          {[5, 4, 3, 2, 1].map((i) => {
            const pct = total > 0 ? Math.round((ratingCounts[i - 1] / total) * 100) : 0;
            const isSelected = sel === i;
            return (
              <button
                key={i}
                aria-label={`Filter to ${i} stars`}
                aria-pressed={isSelected}
                onClick={() => {
                  setSel(sel === i ? 0 : i);
                  setHov(0);
                }}
                type="button"
                className="flex w-full cursor-pointer items-center gap-2.5 border-0 bg-transparent py-1.5 text-left text-sm text-ink-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-hamplard-primary dark:text-ink-200"
              >
                <span className="w-[42px] shrink-0">{i} ★</span>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 100 8"
                  preserveAspectRatio="none"
                  className="h-2 flex-1 overflow-hidden rounded"
                >
                  <rect width="100" height="8" rx="4" className="fill-ink-100 dark:fill-ink-700" />
                  {pct > 0 && (
                    <rect
                      width={pct}
                      height="8"
                      rx="4"
                      className={
                        isSelected
                          ? "fill-hamplard-primary"
                          : "fill-hamplard-primary/50 dark:fill-hamplard-primary/60"
                      }
                    />
                  )}
                </svg>
                <span className="w-[38px] text-right">{pct}%</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
