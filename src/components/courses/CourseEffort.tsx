import { cn } from '@/lib/utils';
import type { Course } from '@/types';

// ─── Difficulty ───────────────────────────────────────────────────────────────

export type DifficultyLevel = 1 | 2 | 3;

const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  1: 'Beginner',
  2: 'Intermediate',
  3: 'Advanced',
};

/**
 * Map a free-form course level ("beginner", "INTERMEDIATE", "Expert"…) onto
 * the 1–3 difficulty scale. Unknown or missing levels return null so callers
 * can hide the meter instead of guessing.
 */
export function difficultyFromLevel(level: string | null | undefined): DifficultyLevel | null {
  const normalized = level?.trim().toLowerCase();
  if (!normalized) return null;
  if (normalized.startsWith('beginner') || normalized === 'basic' || normalized === 'intro') return 1;
  if (normalized.startsWith('intermediate')) return 2;
  if (normalized.startsWith('advanced') || normalized === 'expert') return 3;
  return null;
}

// ─── Time commitment ──────────────────────────────────────────────────────────

const isPositive = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

/** Round to the nearest half hour, never below half an hour. */
const roundHours = (hours: number) => Math.max(0.5, Math.round(hours * 2) / 2);

const formatHours = (hours: number) => {
  const rounded = roundHours(hours);
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${text} ${rounded === 1 ? 'hr' : 'hrs'}`;
};

export interface TimeCommitment {
  hoursPerWeek: number;
  weeks: number;
  /** e.g. "3 hrs/week for 4 weeks" */
  label: string;
}

/**
 * Weekly time commitment and total length of a course.
 *
 * Uses the explicit `hoursPerWeek` / `durationWeeks` fields when present and
 * otherwise derives the missing half from `totalDuration` (seconds). Returns
 * null when there is not enough data, so the UI never renders `NaN` or
 * "0 hrs/week".
 */
export function getTimeCommitment(
  course: Pick<Course, 'totalDuration'> & Partial<Pick<Course, 'hoursPerWeek' | 'durationWeeks'>>,
): TimeCommitment | null {
  const totalHours = isPositive(course.totalDuration) ? course.totalDuration / 3600 : null;
  let hoursPerWeek = isPositive(course.hoursPerWeek) ? course.hoursPerWeek : null;
  let weeks = isPositive(course.durationWeeks) ? Math.ceil(course.durationWeeks) : null;

  if (hoursPerWeek === null && weeks !== null && totalHours !== null) {
    hoursPerWeek = totalHours / weeks;
  }
  if (weeks === null && hoursPerWeek !== null && totalHours !== null) {
    weeks = Math.max(1, Math.ceil(totalHours / hoursPerWeek));
  }
  if (hoursPerWeek === null || weeks === null) return null;

  const roundedHours = roundHours(hoursPerWeek);
  return {
    hoursPerWeek: roundedHours,
    weeks,
    label: `${formatHours(roundedHours)}/week for ${weeks} ${weeks === 1 ? 'week' : 'weeks'}`,
  };
}

// ─── Components ───────────────────────────────────────────────────────────────

interface DifficultyMeterProps {
  level: string | null | undefined;
  size?: 'sm' | 'md';
  className?: string;
}

/** 1–3 bar difficulty meter with a visible text label. Renders nothing for unknown levels. */
export function DifficultyMeter({ level, size = 'sm', className }: DifficultyMeterProps) {
  const difficulty = difficultyFromLevel(level);
  if (difficulty === null) return null;

  const label = DIFFICULTY_LABELS[difficulty];
  const barHeights = size === 'sm' ? ['h-1.5', 'h-2.5', 'h-3.5'] : ['h-2', 'h-3', 'h-4'];

  return (
    <span
      className={cn('inline-flex items-center gap-1.5', className)}
      title={`Difficulty: ${label}`}
    >
      <span
        role="img"
        aria-label={`Difficulty: ${label}, ${difficulty} of 3`}
        className="inline-flex items-end gap-0.5"
      >
        {barHeights.map((height, index) => (
          <span
            key={height}
            aria-hidden="true"
            className={cn(
              'w-1 rounded-sm',
              size === 'md' && 'w-1.5',
              height,
              index < difficulty ? 'bg-hamplard-primary' : 'bg-ink-200',
            )}
          />
        ))}
      </span>
      <span
        aria-hidden="true"
        className={cn('font-medium text-ink-600', size === 'sm' ? 'text-[11px]' : 'text-sm')}
      >
        {label}
      </span>
    </span>
  );
}

interface CourseEffortProps {
  course: Course;
  size?: 'sm' | 'md';
  className?: string;
}

/** Difficulty meter and weekly time commitment, side by side. */
export function CourseEffort({ course, size = 'sm', className }: CourseEffortProps) {
  const commitment = getTimeCommitment(course);
  const hasDifficulty = difficultyFromLevel(course.level) !== null;
  if (!commitment && !hasDifficulty) return null;

  return (
    <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1', className)}>
      <DifficultyMeter level={course.level} size={size} />
      {commitment && (
        <span className={cn('text-ink-500', size === 'sm' ? 'text-[11px]' : 'text-sm')}>
          {commitment.label}
        </span>
      )}
    </div>
  );
}
