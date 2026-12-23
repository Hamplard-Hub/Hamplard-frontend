import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@/test/msw/server';
import { getApiUrl } from '@/lib/api/config';
import type { Course } from '@/types';

const apiUrl = getApiUrl().replace(/\/+$/, '');
let updateRequest: Partial<Course> | undefined;
let updatedCourseId: string | undefined;
let submittedCourseId: string | undefined;

const { toast } = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/components/ui/ToastProvider', () => ({
  useToastContext: () => toast,
}));

const { push, router } = vi.hoisted(() => {
  const push = vi.fn();
  return { push, router: { push } };
});

vi.mock('next/navigation', () => ({
  useRouter: () => router,
  useParams: () => ({ id: 'course-1' }),
}));

vi.mock('@/components/instructor/CurriculumBuilder', () => ({
  CurriculumBuilder: () => <div data-testid="curriculum-builder" />,
}));

import CourseEditPage from '../[id]/edit/page';

const COURSE = {
  id: 'course-1',
  instructorAddress: 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF',
  title: 'Tailoring fundamentals',
  description: 'Learn to cut and sew garments.',
  category: 'Tailoring',
  level: 'Beginner',
  language: 'English',
  thumbnailUrl: 'https://example.com/thumb.jpg',
  previewVideoUrl: 'https://example.com/preview.mp4',
  price: 25,
  platformFeePercent: 10,
  status: 'DRAFT',
  totalLessons: 4,
  totalDuration: 3600,
  totalEnrollments: 12,
  totalRevenue: 300,
  txHash: null,
  approvedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  instructor: {
    name: 'Ada',
    stellarAddress: 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF',
    avatarUrl: null,
  },
  modules: [],
  _count: { enrollments: 12 },
} as unknown as Course;

describe('Instructor course edit page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateRequest = undefined;
    updatedCourseId = undefined;
    submittedCourseId = undefined;
    server.use(
      http.patch(`${apiUrl}/courses/:id`, async ({ request, params }) => {
        updatedCourseId = String(params.id);
        updateRequest = (await request.json()) as Partial<Course>;
        return HttpResponse.json({
          success: true,
          data: { ...COURSE, ...updateRequest, id: String(params.id) },
        });
      }),
      http.post(`${apiUrl}/courses/:id/submit`, ({ params }) => {
        submittedCourseId = String(params.id);
        return HttpResponse.json({
          success: true,
          data: { ...COURSE, id: String(params.id), status: 'PENDING' },
        });
      }),
    );
  });

  it('renders the five course sections', async () => {
    render(<CourseEditPage />);

    expect(await screen.findByRole('tab', { name: 'Details' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Curriculum' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Pricing' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Media' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Settings' })).toBeInTheDocument();
  });

  it('prefills the form with the course details', async () => {
    render(<CourseEditPage />);

    const title = await screen.findByLabelText(/title/i);
    expect(title).toHaveValue('Tailoring fundamentals');
    expect(screen.getByLabelText(/description/i)).toHaveValue(
      'Learn to cut and sew garments.',
    );
    expect(screen.getByLabelText(/category/i)).toHaveValue('Tailoring');
    expect(screen.getByLabelText(/level/i)).toHaveValue('Beginner');
    expect(screen.getByLabelText(/language/i)).toHaveValue('English');
  });

  it('saves the active tab as a draft', async () => {
    render(<CourseEditPage />);

    const title = await screen.findByLabelText(/title/i);
    fireEvent.change(title, { target: { value: 'Tailoring fundamentals v2' } });
    fireEvent.blur(title);

    await waitFor(() => expect(screen.getByTestId('unsaved-badge')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /save draft/i }));

    await waitFor(() => expect(updateRequest).toBeDefined());
    expect(updatedCourseId).toBe('course-1');
    expect(updateRequest).toMatchObject({
      title: 'Tailoring fundamentals v2',
    });
  });

  it('warns before switching sections with unsaved changes', async () => {
    render(<CourseEditPage />);

    const title = await screen.findByLabelText(/title/i);
    fireEvent.change(title, { target: { value: 'Changed' } });
    fireEvent.blur(title);

    await waitFor(() => expect(screen.getByTestId('unsaved-badge')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('tab', { name: 'Pricing' }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /keep editing/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /discard changes/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /save changes/i })).toBeInTheDocument();

    // The tab has not switched yet.
    expect(screen.getByRole('tab', { name: 'Details' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('discards changes and switches sections', async () => {
    render(<CourseEditPage />);

    const title = await screen.findByLabelText(/title/i);
    fireEvent.change(title, { target: { value: 'Changed' } });
    fireEvent.blur(title);

    await waitFor(() => expect(screen.getByTestId('unsaved-badge')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('tab', { name: 'Pricing' }));
    fireEvent.click(await screen.findByRole('button', { name: /discard changes/i }));

    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Pricing' })).toHaveAttribute(
        'aria-selected',
        'true',
      ),
    );
    expect(updateRequest).toBeUndefined();
  });

  it('submits the course for review', async () => {
    render(<CourseEditPage />);

    await screen.findByLabelText(/title/i);

    fireEvent.click(screen.getAllByRole('button', { name: /submit for review/i })[0]);

    await waitFor(() => expect(submittedCourseId).toBe('course-1'));
    expect(updateRequest).toBeDefined();
    await waitFor(() => expect(push).toHaveBeenCalledWith('/dashboard/instructor/courses'));
  });
});
