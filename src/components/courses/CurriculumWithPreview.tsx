'use client';

import { useCallback, useState } from 'react';
import { CoursePreviewModal } from '@/components/courses/CoursePreviewModal';
import { CurriculumAccordion } from '@/components/courses/CurriculumAccordion';
import type { CourseModule, Lesson } from '@/types';

interface CurriculumWithPreviewProps {
  modules: CourseModule[];
  courseTitle: string;
  instructorName?: string;
  posterUrl?: string;
}

/**
 * CurriculumWithPreview
 *
 * Client wrapper for the course detail page: renders the curriculum accordion
 * and lets non-enrolled visitors play lessons the instructor marked as free
 * preview inside the shared CoursePreviewModal. Lessons without the free
 * preview flag stay locked behind enrolment.
 */
export function CurriculumWithPreview({
  modules,
  courseTitle,
  instructorName,
  posterUrl,
}: CurriculumWithPreviewProps) {
  const [previewLesson, setPreviewLesson] = useState<Lesson | null>(null);

  const handlePreviewLesson = useCallback((lesson: Lesson) => {
    setPreviewLesson(lesson);
  }, []);

  const handleClose = useCallback(() => setPreviewLesson(null), []);

  return (
    <>
      <CurriculumAccordion
        modules={modules}
        onPreviewLesson={handlePreviewLesson}
      />
      <CoursePreviewModal
        isOpen={previewLesson !== null}
        onClose={handleClose}
        videoUrl={previewLesson?.videoUrl ?? ''}
        courseTitle={
          previewLesson ? `${courseTitle} — ${previewLesson.title}` : courseTitle
        }
        instructorName={instructorName}
        posterUrl={posterUrl}
      />
    </>
  );
}

export default CurriculumWithPreview;
