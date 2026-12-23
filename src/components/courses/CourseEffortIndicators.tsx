import { CalendarClock } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Course } from '@/types';

// Effort and difficulty indicators shared by the course card and the course
// detail page (Issue #486). Every field is optional on the API, so each helper
// returns `null` instead of rendering "NaN hrs" or an empty meter.

type EffortFields = Pick<Course, 'level'> &
  Partial<Pick<Course, 'weeklyHours' | 'durationWeeks' | 'difficulty'>>;

const DIFFICULTY_LABELS = ['Beginner', 'Intermediate', 'Advanced'] as const;

const LEVEL_TO_DIFFICULTY: Record<string, 1 | 2 | 3> = {
  beginner:     1,
  intermediate: 2,
  advanced:     3,
};

const positive = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;

/** 1.0 → "1", 2.5 → "2.5" */
const trimNumber = (value: number) => String(Math.round(value * 10) / 10);

/** Difficulty on a 1–3 scale, or `null` when the course carries no usable signal. */
export function courseDifficulty(course: EffortFields): 1 | 2 | 3 | null {
  const explicit = positive(course.difficulty);
  if (explicit !== null) {
    return Math.min(3, Math.max(1, Math.round(explicit))) as 1 | 2 | 3;
  }
  return LEVEL_TO_DIFFICULTY[course.level?.trim().toLowerCase() ?? ''] ?? null;
}

/** e.g. "3 hrs/week for 4 weeks", or a partial label when only one value is known. */
export function courseEffortLabel(course: EffortFields): string | null {
  const hours = positive(course.weeklyHours);
  const weeksRaw = positive(course.durationWeeks);
  const weeks = weeksRaw !== null ? Math.max(1, Math.round(weeksRaw)) : null;

  const hoursPart = hours !== null ? `${trimNumber(hours)} ${hours === 1 ? 'hr' : 'hrs'}/week` : null;
  const weeksPart = weeks !== null ? `${weeks} ${weeks === 1 ? 'week' : 'weeks'}` : null;

  if (hoursPart && weeksPart) return `${hoursPart} for ${weeksPart}`;
  return hoursPart ?? weeksPart;
}

interface DifficultyMeterProps {
  course: EffortFields;
  size?: 'sm' | 'md';
  className?: string;
}

/** Three ascending bars plus a text label; renders nothing when difficulty is unknown. */
export function DifficultyMeter({ course, size = 'sm', className }: DifficultyMeterProps) {
  const level = courseDifficulty(course);
  if (level === null) return null;

  const label = DIFFICULTY_LABELS[level - 1];
  const barHeights = size === 'sm' ? ['h-1.5', 'h-2.5', 'h-3.5'] : ['h-2', 'h-3', 'h-4'];

  return (
    <span
      className={cn('inline-flex items-center gap-1.5', className)}
      role="img"
      aria-label={`Difficulty: ${label} (${level} of 3)`}
    >
      <span className="flex items-end gap-0.5" aria-hidden="true">
        {barHeights.map((height, index) => (
          <span
            key={height}
            className={cn(
              'w-1 rounded-sm',
              height,
              index < level ? 'bg-saffron-500' : 'bg-ink-200',
            )}
          />
        ))}
      </span>
      <span aria-hidden="true">{label}</span>
    </span>
  );
}

interface CourseEffortProps {
  course: EffortFields;
  className?: string;
}

/** Weekly time commitment ("3 hrs/week for 4 weeks"); renders nothing when unknown. */
export function CourseEffort({ course, className }: CourseEffortProps) {
  const label = courseEffortLabel(course);
  if (!label) return null;

  return (
    <span className={cn('inline-flex items-center gap-1', className)}>
      <CalendarClock className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
