/**
 * Integration tests for the Learn page
 * src/app/dashboard/courses/[id]/learn/page.tsx
 *
 * Covers:
 *  - Loading and initial lesson selection
 *  - Lesson selection from sidebar + URL ?lesson= sync
 *  - Mark complete flow
 *  - Autoplay countdown display and cancel
 *  - Course completion modal
 *  - Network / 404 error states
 */

import React from 'react';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import type { Course, Enrollment, Lesson, CourseModule } from '@/types';

// ── Navigation mocks ────────────────────────────────────────────────────────

const mockReplace = vi.fn();
const mockRouterObj = {
  replace: mockReplace,
  push: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  refresh: vi.fn(),
  prefetch: vi.fn(),
};
let mockLessonParam: string | null = null;

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'course-abc' }),
  useRouter: () => mockRouterObj,
  useSearchParams: () => ({
    get: (key: string) => (key === 'lesson' ? mockLessonParam : null),
    toString: () => (mockLessonParam ? `lesson=${mockLessonParam}` : ''),
  }),
  usePathname: () => '/dashboard/courses/course-abc/learn',
}));

// ── API service mocks ───────────────────────────────────────────────────────

const mockCoursesGet = vi.fn();
const mockEnrollmentsGet = vi.fn();
const mockLessonsMarkComplete = vi.fn();

vi.mock('@/lib/api/services', () => ({
  coursesApi:     { get: (...args: unknown[]) => mockCoursesGet(...args) },
  enrollmentsApi: { get: (...args: unknown[]) => mockEnrollmentsGet(...args) },
  lessonsApi:     { markComplete: (...args: unknown[]) => mockLessonsMarkComplete(...args) },
}));

// ── Offline queue mock ──────────────────────────────────────────────────────

vi.mock('@/lib/offline', () => ({
  queueProgressUpdate: vi.fn(),
}));

// ── Offline downloads mock ──────────────────────────────────────────────────

vi.mock('@/lib/hooks/use-offline-downloads', () => ({
  useOfflineDownloads: () => ({
    supported: false,
    isDownloaded: () => false,
    downloadingId: null,
    download: vi.fn(),
  }),
}));

// ── Toast mock ──────────────────────────────────────────────────────────────

const mockToast = { success: vi.fn(), warning: vi.fn(), error: vi.fn() };
vi.mock('@/lib/hooks/use-toast', () => ({
  useToast: () => mockToast,
}));

// ── Heavy sub-component stubs ───────────────────────────────────────────────
// These components have their own test suites; we stand them in here so the
// learn-page tests don't depend on complex external renderers (video, canvas, etc.).

vi.mock('@/components/learn/VideoPlayer', () => ({
  VideoPlayer: React.forwardRef(
    (
      { onEnded }: { onEnded?: () => void },
      _ref: React.ForwardedRef<HTMLVideoElement>,
    ) =>
      React.createElement('div', {
        'data-testid': 'video-player',
        onClick: onEnded,
      }),
  ),
}));

vi.mock('@/components/learn/AutoplayCountdown', () => ({
  AutoplayCountdown: ({
    nextTitle,
    onComplete,
    onCancel,
  }: {
    nextTitle: string;
    onComplete: () => void;
    onCancel: () => void;
  }) =>
    React.createElement(
      'div',
      { 'data-testid': 'autoplay-countdown' },
      React.createElement('span', null, `Up next: ${nextTitle}`),
      React.createElement('button', { onClick: onComplete }, 'Play now'),
      React.createElement('button', { onClick: onCancel }, 'Cancel autoplay'),
    ),
  default: ({
    nextTitle,
    onComplete,
    onCancel,
  }: {
    nextTitle: string;
    onComplete: () => void;
    onCancel: () => void;
  }) =>
    React.createElement(
      'div',
      { 'data-testid': 'autoplay-countdown' },
      React.createElement('span', null, `Up next: ${nextTitle}`),
      React.createElement('button', { onClick: onComplete }, 'Play now'),
      React.createElement('button', { onClick: onCancel }, 'Cancel autoplay'),
    ),
}));

vi.mock('@/components/learn/CourseCompletionModal', () => ({
  default: ({
    open,
    courseTitle,
    onClose,
  }: {
    open: boolean;
    courseTitle: string;
    courseId: string;
    onClose: () => void;
  }) =>
    open
      ? React.createElement(
          'div',
          { 'data-testid': 'completion-modal' },
          React.createElement('p', null, `Congratulations! You completed ${courseTitle}`),
          React.createElement('button', { onClick: onClose }, 'Close modal'),
        )
      : null,
}));

vi.mock('@/components/learn/NotesPanel', () => ({
  default: () => React.createElement('div', { 'data-testid': 'notes-panel' }),
}));

vi.mock('@/components/learn/QuizComponent', () => ({
  QuizComponent: () => React.createElement('div', { 'data-testid': 'quiz-component' }),
}));

vi.mock('@/components/learn/AssignmentSubmission', () => ({
  AssignmentSubmission: () =>
    React.createElement('div', { 'data-testid': 'assignment-submission' }),
}));

vi.mock('@/components/learn/StepChecklist', () => ({
  StepChecklist: () => React.createElement('div', { 'data-testid': 'step-checklist' }),
}));

vi.mock('@/components/learn/PrintableLessonGuide', () => ({
  default: () => null,
}));

vi.mock('@/components/ui/Breadcrumb', () => ({
  Breadcrumb: () => React.createElement('nav', { 'aria-label': 'breadcrumb' }),
}));

vi.mock('@/components/learn/LearnSidebar', () => ({
  getModuleLockInfo: () => ({ isLocked: false }),
}));

// ── Fixtures ────────────────────────────────────────────────────────────────

function makeLesson(overrides: Partial<Lesson> = {}): Lesson {
  return {
    id: 'lesson-1',
    moduleId: 'module-1',
    title: 'Intro to Tailoring',
    description: null,
    type: 'TEXT',
    videoUrl: null,
    videoDuration: null,
    content: '<p>Welcome to the course</p>',
    resourceUrl: null,
    quiz: null,
    position: 1,
    isFree: true,
    ...overrides,
  };
}

function makeCourse(lessons: Lesson[], overrides: Partial<Course> = {}): Course {
  const module: CourseModule = {
    id: 'module-1',
    courseId: 'course-abc',
    title: 'Module One',
    position: 1,
    lessons,
  };
  return {
    id: 'course-abc',
    instructorAddress: '0xabc',
    title: 'Tailoring Fundamentals',
    description: null,
    category: 'Crafts',
    level: 'Beginner',
    language: 'en',
    thumbnailUrl: null,
    previewVideoUrl: null,
    price: 0,
    platformFeePercent: 0,
    status: 'ACTIVE',
    totalLessons: lessons.length,
    totalDuration: 0,
    totalEnrollments: 1,
    totalRevenue: 0,
    txHash: null,
    approvedAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    instructor: { name: 'Amara', stellarAddress: '0xabc' },
    modules: [module],
    _count: { enrollments: 1 },
    ...overrides,
  };
}

function makeEnrollment(
  course: Course,
  completedLessonIds: string[] = [],
): Enrollment {
  return {
    id: 'enrollment-1',
    studentId: 'student-1',
    courseId: course.id,
    amountPaid: 0,
    txHash: null,
    status: 'ACTIVE',
    progressPercent: 0,
    completedAt: null,
    enrolledAt: new Date().toISOString(),
    course,
    lessonProgress: completedLessonIds.map((lessonId) => ({
      id: `progress-${lessonId}`,
      enrollmentId: 'enrollment-1',
      lessonId,
      completed: true,
      watchedSecs: 0,
      completedAt: new Date().toISOString(),
    })),
  };
}

// ── Lazy import ─────────────────────────────────────────────────────────────
// Import after mocks are established so vi.mock hoisting takes effect before
// the module resolves its own imports.
const { default: LearnPage } = await import(
  '@/app/dashboard/courses/[id]/learn/page'
);

// ── Test suite ──────────────────────────────────────────────────────────────

describe('LearnPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLessonParam = null;
    localStorage.clear();
    // Default: autoplay on (matches page default)
    localStorage.setItem('hamplard:autoplay', 'true');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ── Loading state ──────────────────────────────────────────────────────

  it('shows a loading spinner while data is fetching', async () => {
    // Never resolves during this test
    mockCoursesGet.mockReturnValue(new Promise(() => {}));
    mockEnrollmentsGet.mockReturnValue(new Promise(() => {}));

    render(React.createElement(LearnPage));

    // The Loader2 icon renders an SVG with the animate-spin class; there is no
    // explicit role="status" on the wrapper div.
    expect(document.querySelector('.animate-spin')).toBeTruthy();
    // No lesson content should be shown yet
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  // ── Error states ───────────────────────────────────────────────────────

  it('shows a not-found message on 404', async () => {
    mockCoursesGet.mockRejectedValue({ response: { status: 404 } });
    mockEnrollmentsGet.mockRejectedValue({ response: { status: 404 } });

    render(React.createElement(LearnPage));

    await waitFor(() =>
      expect(screen.getByText(/course not found/i)).toBeInTheDocument(),
    );
  });

  it('shows a network error with a retry button on other failures', async () => {
    mockCoursesGet.mockRejectedValue(new Error('Network error'));
    mockEnrollmentsGet.mockRejectedValue(new Error('Network error'));

    render(React.createElement(LearnPage));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument(),
    );
  });

  it('retries the API calls when the user clicks Try again', async () => {
    const lesson = makeLesson();
    const course = makeCourse([lesson]);
    const enrollment = makeEnrollment(course);

    mockCoursesGet
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValue(course);
    mockEnrollmentsGet
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValue(enrollment);

    render(React.createElement(LearnPage));

    const retryBtn = await screen.findByRole('button', { name: /try again/i });
    fireEvent.click(retryBtn);

    // The lesson title appears in both the sidebar <p> and the content <h1>;
    // asserting on the heading is sufficient and unambiguous.
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: lesson.title })).toBeInTheDocument(),
    );
    expect(mockCoursesGet).toHaveBeenCalledTimes(2);
  });

  // ── Initial lesson selection ───────────────────────────────────────────

  it('renders the first incomplete lesson on initial load', async () => {
    const lesson = makeLesson({ title: 'Needle threading basics' });
    const course = makeCourse([lesson]);
    const enrollment = makeEnrollment(course);

    mockCoursesGet.mockResolvedValue(course);
    mockEnrollmentsGet.mockResolvedValue(enrollment);

    render(React.createElement(LearnPage));

    // The title appears in both the sidebar and the content area; check the heading.
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Needle threading basics' })).toBeInTheDocument(),
    );
  });

  it('opens the module containing the first incomplete lesson', async () => {
    const lesson = makeLesson({ title: 'Fabric selection' });
    const course = makeCourse([lesson]);
    const enrollment = makeEnrollment(course);

    mockCoursesGet.mockResolvedValue(course);
    mockEnrollmentsGet.mockResolvedValue(enrollment);

    render(React.createElement(LearnPage));

    await waitFor(() =>
      expect(screen.getByText('Module One')).toBeInTheDocument(),
    );
  });

  // ── Lesson selection from ?lesson= URL param ───────────────────────────

  it('respects a ?lesson= URL parameter on initial load', async () => {
    const lesson1 = makeLesson({ id: 'lesson-1', title: 'Lesson One' });
    const lesson2 = makeLesson({ id: 'lesson-2', title: 'Lesson Two', position: 2 });
    const course = makeCourse([lesson1, lesson2]);
    const enrollment = makeEnrollment(course);

    mockLessonParam = 'lesson-2';
    mockCoursesGet.mockResolvedValue(course);
    mockEnrollmentsGet.mockResolvedValue(enrollment);

    render(React.createElement(LearnPage));

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Lesson Two' })).toBeInTheDocument(),
    );
  });

  // ── Lesson selection from sidebar ──────────────────────────────────────

  it('switches lessons when the user clicks a lesson in the sidebar', async () => {
    const lesson1 = makeLesson({ id: 'lesson-1', title: 'Intro' });
    const lesson2 = makeLesson({ id: 'lesson-2', title: 'Advanced Stitching', position: 2 });
    const course = makeCourse([lesson1, lesson2]);
    const enrollment = makeEnrollment(course);

    mockCoursesGet.mockResolvedValue(course);
    mockEnrollmentsGet.mockResolvedValue(enrollment);

    render(React.createElement(LearnPage));

    // Wait for the initial lesson heading to appear
    await waitFor(() => screen.getByRole('heading', { name: 'Intro' }));

    // Lessons list is expanded; click the second lesson button in the sidebar
    const lessonButtons = screen.getAllByRole('button', { name: /advanced stitching/i });
    fireEvent.click(lessonButtons[0]);

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Advanced Stitching' })).toBeInTheDocument(),
    );
  });

  it('updates the URL when a sidebar lesson is selected', async () => {
    const lesson1 = makeLesson({ id: 'lesson-1', title: 'Intro' });
    const lesson2 = makeLesson({ id: 'lesson-2', title: 'Sizing', position: 2 });
    const course = makeCourse([lesson1, lesson2]);
    const enrollment = makeEnrollment(course);

    mockCoursesGet.mockResolvedValue(course);
    mockEnrollmentsGet.mockResolvedValue(enrollment);

    render(React.createElement(LearnPage));

    await waitFor(() => screen.getByRole('heading', { name: 'Intro' }));

    const lessonBtn = screen.getAllByRole('button', { name: /sizing/i })[0];
    fireEvent.click(lessonBtn);

    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith(
        expect.stringContaining('lesson=lesson-2'),
        expect.anything(),
      ),
    );
  });

  // ── Mark complete ──────────────────────────────────────────────────────

  it('shows "Mark complete" button when the lesson is not yet done', async () => {
    const lesson = makeLesson({ type: 'VIDEO', videoUrl: null });
    const course = makeCourse([lesson]);
    const enrollment = makeEnrollment(course);

    mockCoursesGet.mockResolvedValue(course);
    mockEnrollmentsGet.mockResolvedValue(enrollment);

    render(React.createElement(LearnPage));

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: /mark complete/i }),
      ).toBeInTheDocument(),
    );
  });

  it('calls lessonsApi.markComplete and refreshes enrollment on click', async () => {
    const lesson = makeLesson({ id: 'lesson-1', type: 'VIDEO', videoUrl: null });
    const course = makeCourse([lesson]);
    const enrollment = makeEnrollment(course);
    const updatedEnrollment = makeEnrollment(course, ['lesson-1']);

    mockCoursesGet.mockResolvedValue(course);
    // First call: initial load; second call: refresh after mark-complete
    mockEnrollmentsGet
      .mockResolvedValueOnce(enrollment)
      .mockResolvedValueOnce(updatedEnrollment);
    mockLessonsMarkComplete.mockResolvedValue({});

    render(React.createElement(LearnPage));

    // Wait for the page to fully load before clicking
    const markBtn = await screen.findByRole('button', { name: /mark complete/i });
    await act(async () => {
      fireEvent.click(markBtn);
    });

    await waitFor(() =>
      expect(mockLessonsMarkComplete).toHaveBeenCalledWith(
        'lesson-1',
        'enrollment-1',
      ),
    );
    // After re-fetching enrollment, the button should become "Completed"
    await waitFor(() =>
      expect(screen.getAllByText(/completed/i).length).toBeGreaterThan(0),
    );
  });

  it('shows the "Completed" badge when the lesson is already done', async () => {
    const lesson = makeLesson({ id: 'lesson-1' });
    const course = makeCourse([lesson]);
    const enrollment = makeEnrollment(course, ['lesson-1']);

    mockCoursesGet.mockResolvedValue(course);
    mockEnrollmentsGet.mockResolvedValue(enrollment);

    render(React.createElement(LearnPage));

    await waitFor(() =>
      expect(screen.getByText(/completed/i)).toBeInTheDocument(),
    );
    expect(screen.queryByRole('button', { name: /mark complete/i })).not.toBeInTheDocument();
  });

  it('shows an offline error message when markComplete fails', async () => {
    const lesson = makeLesson({ type: 'VIDEO', videoUrl: null });
    const course = makeCourse([lesson]);
    const enrollment = makeEnrollment(course);

    mockCoursesGet.mockResolvedValue(course);
    mockEnrollmentsGet.mockResolvedValue(enrollment);
    mockLessonsMarkComplete.mockRejectedValue(new Error('Network error'));

    render(React.createElement(LearnPage));

    const markBtn = await screen.findByRole('button', { name: /mark complete/i });
    fireEvent.click(markBtn);

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        /could not reach the server/i,
      ),
    );
  });

  // ── Autoplay countdown ─────────────────────────────────────────────────

  it('shows autoplay countdown after video ends when autoplay is on', async () => {
    const lesson1 = makeLesson({
      id: 'lesson-1',
      title: 'Part 1',
      type: 'VIDEO',
      videoUrl: 'https://example.com/vid1.mp4',
    });
    const lesson2 = makeLesson({
      id: 'lesson-2',
      title: 'Part 2',
      type: 'VIDEO',
      videoUrl: 'https://example.com/vid2.mp4',
      position: 2,
    });
    const course = makeCourse([lesson1, lesson2]);
    const enrollment = makeEnrollment(course);

    // autoplay = true is already set in localStorage by beforeEach
    mockCoursesGet.mockResolvedValue(course);
    mockEnrollmentsGet.mockResolvedValue(enrollment);

    render(React.createElement(LearnPage));

    // Wait for the video player to appear
    await waitFor(() => screen.getByTestId('video-player'));

    // Simulate video ended by clicking our stub (which calls onEnded)
    fireEvent.click(screen.getByTestId('video-player'));

    await waitFor(() =>
      expect(screen.getByTestId('autoplay-countdown')).toBeInTheDocument(),
    );
    expect(screen.getByText(/up next: Part 2/i)).toBeInTheDocument();
  });

  it('does NOT show autoplay countdown when autoplay is disabled', async () => {
    localStorage.setItem('hamplard:autoplay', 'false');

    const lesson1 = makeLesson({
      id: 'lesson-1',
      type: 'VIDEO',
      videoUrl: 'https://example.com/v1.mp4',
    });
    const lesson2 = makeLesson({
      id: 'lesson-2',
      title: 'Part 2',
      type: 'VIDEO',
      videoUrl: 'https://example.com/v2.mp4',
      position: 2,
    });
    const course = makeCourse([lesson1, lesson2]);
    const enrollment = makeEnrollment(course);

    mockCoursesGet.mockResolvedValue(course);
    mockEnrollmentsGet.mockResolvedValue(enrollment);

    render(React.createElement(LearnPage));

    await waitFor(() => screen.getByTestId('video-player'));
    fireEvent.click(screen.getByTestId('video-player'));

    // Give React a tick to settle
    await act(async () => {});

    expect(screen.queryByTestId('autoplay-countdown')).not.toBeInTheDocument();
  });

  it('cancels the autoplay countdown when the user clicks Cancel', async () => {
    const lesson1 = makeLesson({
      id: 'lesson-1',
      type: 'VIDEO',
      videoUrl: 'https://example.com/v1.mp4',
    });
    const lesson2 = makeLesson({
      id: 'lesson-2',
      title: 'Next Lesson',
      type: 'VIDEO',
      videoUrl: 'https://example.com/v2.mp4',
      position: 2,
    });
    const course = makeCourse([lesson1, lesson2]);
    const enrollment = makeEnrollment(course);

    mockCoursesGet.mockResolvedValue(course);
    mockEnrollmentsGet.mockResolvedValue(enrollment);

    render(React.createElement(LearnPage));

    await waitFor(() => screen.getByTestId('video-player'));
    fireEvent.click(screen.getByTestId('video-player'));

    await waitFor(() => screen.getByTestId('autoplay-countdown'));

    fireEvent.click(screen.getByRole('button', { name: /cancel autoplay/i }));

    expect(screen.queryByTestId('autoplay-countdown')).not.toBeInTheDocument();
  });

  it('advances to the next lesson when the countdown completes', async () => {
    const lesson1 = makeLesson({
      id: 'lesson-1',
      title: 'Part 1',
      type: 'VIDEO',
      videoUrl: 'https://example.com/v1.mp4',
    });
    const lesson2 = makeLesson({
      id: 'lesson-2',
      title: 'Part 2',
      type: 'VIDEO',
      videoUrl: 'https://example.com/v2.mp4',
      position: 2,
    });
    const course = makeCourse([lesson1, lesson2]);
    const enrollment = makeEnrollment(course);

    mockCoursesGet.mockResolvedValue(course);
    mockEnrollmentsGet.mockResolvedValue(enrollment);

    render(React.createElement(LearnPage));

    await waitFor(() => screen.getByTestId('video-player'));
    fireEvent.click(screen.getByTestId('video-player'));

    await waitFor(() => screen.getByTestId('autoplay-countdown'));

    // Click "Play now" to trigger onComplete immediately
    fireEvent.click(screen.getByRole('button', { name: /play now/i }));

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Part 2' })).toBeInTheDocument(),
    );
  });

  // ── Completion modal ───────────────────────────────────────────────────

  it('shows the completion modal when all lessons are freshly completed', async () => {
    const lesson = makeLesson({ id: 'lesson-1' });
    const course = makeCourse([lesson]);
    const incompleteEnrollment = makeEnrollment(course, []);
    const completeEnrollment = makeEnrollment(course, ['lesson-1']);

    // Clear any "seen" flag so the modal is allowed to show
    localStorage.removeItem('course-completion:course-abc');

    mockCoursesGet.mockResolvedValue(course);
    mockLessonsMarkComplete.mockResolvedValue({});
    mockEnrollmentsGet
      .mockResolvedValueOnce(incompleteEnrollment)
      .mockResolvedValueOnce(completeEnrollment);

    render(React.createElement(LearnPage));

    // Wait for page to fully load, then mark complete
    const markBtn = await screen.findByRole('button', { name: /mark complete/i });
    await act(async () => {
      fireEvent.click(markBtn);
    });

    await waitFor(() =>
      expect(screen.getByTestId('completion-modal')).toBeInTheDocument(),
    );
    expect(
      screen.getByText(/congratulations! you completed tailoring fundamentals/i),
    ).toBeInTheDocument();
  });

  it('does NOT show the completion modal when the user has already seen it', async () => {
    const lesson = makeLesson({ id: 'lesson-1' });
    const course = makeCourse([lesson]);
    const completeEnrollment = makeEnrollment(course, ['lesson-1']);

    // Simulate having already seen the modal
    localStorage.setItem('course-completion:course-abc', 'true');

    mockCoursesGet.mockResolvedValue(course);
    mockEnrollmentsGet.mockResolvedValue(completeEnrollment);

    render(React.createElement(LearnPage));

    await waitFor(() => screen.getByText(/completed/i));

    expect(screen.queryByTestId('completion-modal')).not.toBeInTheDocument();
  });

  it('closes the completion modal when onClose is called', async () => {
    const lesson = makeLesson({ id: 'lesson-1' });
    const course = makeCourse([lesson]);
    const incompleteEnrollment = makeEnrollment(course, []);
    const completeEnrollment = makeEnrollment(course, ['lesson-1']);

    localStorage.removeItem('course-completion:course-abc');

    mockCoursesGet.mockResolvedValue(course);
    mockLessonsMarkComplete.mockResolvedValue({});
    mockEnrollmentsGet
      .mockResolvedValueOnce(incompleteEnrollment)
      .mockResolvedValueOnce(completeEnrollment);

    render(React.createElement(LearnPage));

    const closeMarkBtn = await screen.findByRole('button', { name: /mark complete/i });
    await act(async () => {
      fireEvent.click(closeMarkBtn);
    });

    await waitFor(() => screen.getByTestId('completion-modal'));

    fireEvent.click(screen.getByRole('button', { name: /close modal/i }));

    await waitFor(() =>
      expect(screen.queryByTestId('completion-modal')).not.toBeInTheDocument(),
    );
  });

  // ── Progress display ───────────────────────────────────────────────────

  it('shows the correct lesson count and progress percentage in the sidebar', async () => {
    const lesson1 = makeLesson({ id: 'lesson-1' });
    const lesson2 = makeLesson({ id: 'lesson-2', position: 2, title: 'Lesson 2' });
    const course = makeCourse([lesson1, lesson2]);
    const enrollment = makeEnrollment(course, ['lesson-1']);

    mockCoursesGet.mockResolvedValue(course);
    mockEnrollmentsGet.mockResolvedValue(enrollment);

    render(React.createElement(LearnPage));

    await waitFor(() =>
      expect(screen.getByText('1/2 lessons')).toBeInTheDocument(),
    );
    expect(screen.getByText('50%')).toBeInTheDocument();
  });

  // ── Sidebar tabs ───────────────────────────────────────────────────────

  it('switches to the Notes tab when clicked', async () => {
    const lesson = makeLesson();
    const course = makeCourse([lesson]);
    const enrollment = makeEnrollment(course);

    mockCoursesGet.mockResolvedValue(course);
    mockEnrollmentsGet.mockResolvedValue(enrollment);

    render(React.createElement(LearnPage));

    await waitFor(() => screen.getByRole('tab', { name: /notes/i }));

    fireEvent.click(screen.getByRole('tab', { name: /notes/i }));

    await waitFor(() =>
      expect(screen.getByTestId('notes-panel')).toBeInTheDocument(),
    );
  });

  // ── Content type rendering ─────────────────────────────────────────────

  it('renders a VIDEO lesson with the VideoPlayer stub', async () => {
    const lesson = makeLesson({
      type: 'VIDEO',
      videoUrl: 'https://example.com/video.mp4',
      content: null,
    });
    const course = makeCourse([lesson]);
    const enrollment = makeEnrollment(course);

    mockCoursesGet.mockResolvedValue(course);
    mockEnrollmentsGet.mockResolvedValue(enrollment);

    render(React.createElement(LearnPage));

    await waitFor(() =>
      expect(screen.getByTestId('video-player')).toBeInTheDocument(),
    );
  });

  it('renders a QUIZ lesson with the QuizComponent stub', async () => {
    const lesson = makeLesson({ type: 'QUIZ', content: null });
    const course = makeCourse([lesson]);
    const enrollment = makeEnrollment(course);

    mockCoursesGet.mockResolvedValue(course);
    mockEnrollmentsGet.mockResolvedValue(enrollment);

    render(React.createElement(LearnPage));

    await waitFor(() =>
      expect(screen.getByTestId('quiz-component')).toBeInTheDocument(),
    );
  });

  it('renders an ASSIGNMENT lesson with the AssignmentSubmission stub', async () => {
    const lesson = makeLesson({ type: 'ASSIGNMENT', content: null });
    const course = makeCourse([lesson]);
    const enrollment = makeEnrollment(course);

    mockCoursesGet.mockResolvedValue(course);
    mockEnrollmentsGet.mockResolvedValue(enrollment);

    render(React.createElement(LearnPage));

    await waitFor(() =>
      expect(screen.getByTestId('assignment-submission')).toBeInTheDocument(),
    );
  });
});
