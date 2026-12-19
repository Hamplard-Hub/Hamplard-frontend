import Image from 'next/image';
import { CheckCircle2, Target } from 'lucide-react';
import type { CourseOutcome } from '@/types';

// ─── Props ───────────────────────────────────────────────────────────────────

interface CourseOutcomesProps {
  /** Finished projects with photos — rendered as the outcomes grid. */
  outcomes?: CourseOutcome[] | null;
  /** Skills the course builds — rendered as the skills checklist. */
  skills?: string[] | null;
}

// ─── Component ───────────────────────────────────────────────────────────────

/**
 * Outcome-oriented course framing (Issue #485): practical courses sell on what
 * the learner finishes, so the detail page leads with an outcomes grid (photos
 * of finished projects) followed by a skills checklist.
 *
 * Both sections render only when the API defines the data; the component
 * returns null otherwise so course pages without outcomes are unchanged.
 */
export function CourseOutcomes({ outcomes, skills }: CourseOutcomesProps) {
  const validOutcomes = (outcomes ?? []).filter((outcome) =>
    Boolean(outcome?.title?.trim()),
  );
  const validSkills = (skills ?? []).filter((skill) => Boolean(skill?.trim()));

  if (validOutcomes.length === 0 && validSkills.length === 0) return null;

  const hasBoth = validOutcomes.length > 0 && validSkills.length > 0;

  return (
    <section aria-labelledby="course-outcomes-heading" className="space-y-6">
      <div className="flex items-center gap-2 text-saffron-600">
        <Target className="h-4 w-4" aria-hidden="true" />
        <h2
          id="course-outcomes-heading"
          className="font-display text-2xl font-bold text-ink-900"
        >
          What you&rsquo;ll make
        </h2>
      </div>
      <p className="text-ink-500">
        This is a hands-on course. By the end you walk away with finished,
        portfolio-ready work.
      </p>

      {validOutcomes.length > 0 && (
        <div className="grid gap-6 sm:grid-cols-2">
          {validOutcomes.map((outcome) => (
            <figure
              key={outcome.id}
              className="overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-sm"
            >
              <div className="relative aspect-[4/3] bg-gradient-to-br from-saffron-100 to-saffron-200">
                {outcome.imageUrl ? (
                  <Image
                    src={outcome.imageUrl}
                    alt={outcome.title}
                    fill
                    sizes="(max-width: 640px) 100vw, 40vw"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-4xl" aria-hidden="true">
                    🧵
                  </div>
                )}
              </div>
              <figcaption className="space-y-1 p-4">
                <p className="text-sm font-semibold text-ink-900">{outcome.title}</p>
                {outcome.description ? (
                  <p className="text-sm leading-relaxed text-ink-500">
                    {outcome.description}
                  </p>
                ) : null}
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      {validSkills.length > 0 && (
        <div
          className={
            hasBoth
              ? 'rounded-2xl border border-ink-100 bg-white p-6 shadow-sm'
              : undefined
          }
        >
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-ink-400">
            Skills you&rsquo;ll walk away with
          </h3>
          <ul className="grid gap-3 sm:grid-cols-2">
            {validSkills.map((skill) => (
              <li key={skill} className="flex items-start gap-2.5 text-sm text-ink-700">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 flex-shrink-0 text-saffron-600"
                  aria-hidden="true"
                />
                <span>{skill}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
