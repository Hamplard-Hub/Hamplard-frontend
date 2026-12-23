import { http, HttpResponse } from 'msw';
import type { Course, Enrollment, User } from '@/types';
import { getApiUrl } from '@/lib/api/config';

const apiUrl = getApiUrl().replace(/\/+$/, '');
const timestamp = '2026-01-01T00:00:00.000Z';

export const mockUser: User = {
  id: 'user-1',
  name: 'Alice',
  email: 'alice@example.com',
  stellarAddress: 'GAABC',
  avatarUrl: null,
  bio: null,
  role: 'STUDENT',
  isVerified: true,
  createdAt: timestamp,
};

export const mockCourse: Course = {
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
  createdAt: timestamp,
  updatedAt: timestamp,
  instructor: {
    name: 'Ada',
    stellarAddress: 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF',
    avatarUrl: null,
  },
  modules: [],
  _count: { enrollments: 12 },
};

const mockEnrollment: Enrollment = {
  id: 'enrollment-1',
  studentId: mockUser.id,
  courseId: mockCourse.id,
  amountPaid: mockCourse.price,
  txHash: null,
  status: 'ACTIVE',
  progressPercent: 0,
  completedAt: null,
  enrolledAt: timestamp,
  course: mockCourse,
  lessonProgress: [],
};

const ok = <T extends Record<string, unknown> | unknown[] | string | number | boolean | null>(
  data: T,
) => HttpResponse.json({ success: true, data });

export const handlers = [
  http.post(`${apiUrl}/auth/email/login`, () =>
    ok({ accessToken: 'token-123', user: mockUser }),
  ),
  http.post(`${apiUrl}/auth/login`, () =>
    ok({ accessToken: 'token-123', user: mockUser }),
  ),
  http.get(`${apiUrl}/auth/nonce`, () => ok({ nonce: 'test-nonce' })),
  http.get(`${apiUrl}/users/me`, () => ok(mockUser)),
  http.get(`${apiUrl}/courses`, () =>
    ok({
      data: [mockCourse],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    }),
  ),
  http.get(`${apiUrl}/courses/categories`, () => ok([{ name: 'Tailoring', count: 1 }])),
  http.get(`${apiUrl}/courses/:id`, ({ params }) =>
    ok({ ...mockCourse, id: String(params.id) }),
  ),
  http.patch(`${apiUrl}/courses/:id`, async ({ request, params }) => {
    const updates = (await request.json()) as Partial<Course>;
    return ok({ ...mockCourse, ...updates, id: String(params.id) });
  }),
  http.post(`${apiUrl}/courses/:id/submit`, ({ params }) =>
    ok({ ...mockCourse, id: String(params.id), status: 'PENDING' }),
  ),
  http.get(`${apiUrl}/enrollments/my`, () =>
    ok({
      data: [mockEnrollment],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    }),
  ),
  http.get(`${apiUrl}/enrollments/:courseId/check`, () => ok(true)),
  http.get(`${apiUrl}/enrollments/:courseId`, ({ params }) =>
    ok({ ...mockEnrollment, courseId: String(params.courseId) }),
  ),
  http.post(`${apiUrl}/enrollments`, async ({ request }) => {
    const payload = (await request.json()) as Partial<Enrollment>;
    return ok({ ...mockEnrollment, ...payload });
  }),
];
