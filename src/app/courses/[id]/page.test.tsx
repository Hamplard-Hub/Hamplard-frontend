import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getCourse, notFound } = vi.hoisted(() => ({
  getCourse: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
}));

vi.mock('next/navigation', () => ({ notFound }));
vi.mock('@/lib/api/services', () => ({ coursesApi: { get: getCourse } }));

import CoursePage from './page';

describe('CoursePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses the course not-found route for API 404 responses', async () => {
    getCourse.mockRejectedValueOnce(
      Object.assign(new Error('Course not found'), {
        isAxiosError: true,
        response: { status: 404 },
      }),
    );

    await expect(CoursePage({ params: { id: 'missing-course' } })).rejects.toThrow(
      'NEXT_NOT_FOUND',
    );
    expect(notFound).toHaveBeenCalledOnce();
  });

  it('propagates non-404 API failures to the route error boundary', async () => {
    const apiError = new Error('Service unavailable');
    getCourse.mockRejectedValueOnce(apiError);

    await expect(CoursePage({ params: { id: 'course-1' } })).rejects.toBe(apiError);
    expect(notFound).not.toHaveBeenCalled();
  });
});
