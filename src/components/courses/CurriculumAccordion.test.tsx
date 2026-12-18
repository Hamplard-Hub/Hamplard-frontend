import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CurriculumAccordion } from '@/components/courses/CurriculumAccordion';
import { CurriculumWithPreview } from '@/components/courses/CurriculumWithPreview';
import type { CourseModule, Lesson } from '@/types';

const lesson = (
  id: string,
  title: string,
  overrides: Partial<Lesson> = {},
): Lesson => ({
  id,
  moduleId: 'm1',
  title,
  description: null,
  type: 'VIDEO',
  videoUrl: null,
  videoDuration: 120,
  content: null,
  resourceUrl: null,
  position: 1,
  isFree: false,
  ...overrides,
});

const MODULES: CourseModule[] = [
  {
    id: 'm1',
    courseId: 'course-1',
    title: 'Getting started',
    position: 1,
    lessons: [
      lesson('l1', 'Welcome', { isFree: true, videoUrl: '/welcome.mp4' }),
      lesson('l2', 'Deep dive', { isFree: false, videoUrl: '/deep-dive.mp4' }),
    ],
  },
];

beforeEach(() => {
  // jsdom has no media playback; the preview modal autoplays on open.
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('CurriculumAccordion free previews', () => {
  it('renders a preview button for free lessons that invokes the handler with the lesson', () => {
    const onPreviewLesson = vi.fn();
    render(
      <CurriculumAccordion modules={MODULES} onPreviewLesson={onPreviewLesson} />,
    );

    const button = screen.getByRole('button', {
      name: 'Preview lesson: Welcome',
    });
    fireEvent.click(button);

    expect(onPreviewLesson).toHaveBeenCalledTimes(1);
    expect(onPreviewLesson.mock.calls[0][0]).toMatchObject({
      id: 'l1',
      title: 'Welcome',
      videoUrl: '/welcome.mp4',
      isFree: true,
    });
  });

  it('shows a lock affordance for lessons without a free preview and keeps them non-clickable', () => {
    render(<CurriculumAccordion modules={MODULES} />);

    expect(screen.getByText('Deep dive')).toBeInTheDocument();
    expect(screen.getByText('Locked')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Preview lesson: Deep dive' }),
    ).not.toBeInTheDocument();
  });

  it('marks free lessons with a Preview badge even when no handler is provided', () => {
    render(<CurriculumAccordion modules={MODULES} />);

    expect(screen.getAllByText('Preview').length).toBeGreaterThan(0);
  });
});

describe('CurriculumWithPreview', () => {
  it('plays a free-preview lesson in the preview modal without enrolment', () => {
    render(
      <CurriculumWithPreview
        modules={MODULES}
        courseTitle="Practical Tailoring"
        instructorName="Amina Yusuf"
      />,
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Preview lesson: Welcome' }),
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText(/Practical Tailoring — Welcome/i)).toBeInTheDocument();
    expect(screen.getByText(/Amina Yusuf/i)).toBeInTheDocument();

    const video = dialog.querySelector('video');
    expect(video).not.toBeNull();
    expect(video?.getAttribute('src')).toBe('/welcome.mp4');

    fireEvent.click(screen.getByRole('button', { name: 'Close preview modal' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('does not open the modal for locked lessons', () => {
    render(
      <CurriculumWithPreview modules={MODULES} courseTitle="Practical Tailoring" />,
    );

    expect(
      screen.queryByRole('button', { name: 'Preview lesson: Deep dive' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
