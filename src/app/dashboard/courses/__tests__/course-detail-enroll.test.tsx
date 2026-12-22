import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getCourse, getEnrollment, createEnrollment } = vi.hoisted(() => ({
  getCourse: vi.fn(),
  getEnrollment: vi.fn(),
  createEnrollment: vi.fn(),
}));

vi.mock('@/lib/api/services', () => ({
  coursesApi: { get: getCourse },
  enrollmentsApi: { get: getEnrollment, create: createEnrollment },
}));

const { enrollInCourse } = vi.hoisted(() => ({ enrollInCourse: vi.fn() }));

vi.mock('@/lib/stellar/contract', () => ({ enrollInCourse }));

const { isFreighterInstalled, connectFreighter } = vi.hoisted(() => ({
  isFreighterInstalled: vi.fn(),
  connectFreighter: vi.fn(),
}));

vi.mock('@/lib/stellar/freighter', () => ({ isFreighterInstalled, connectFreighter }));

const { authState } = vi.hoisted(() => ({
  authState: {
    address: null as string | null,
    isConnected: true,
    setAddress: vi.fn(),
  },
}));

vi.mock('@/lib/hooks/use-auth-store', () => ({
  useAuthStore: () => authState,
}));

const { toast } = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/components/ui/ToastProvider', () => ({
  useToastContext: () => toast,
}));

const { push } = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  useParams: () => ({ id: 'course-1' }),
}));

vi.mock('@/components/ui', () => ({
  Breadcrumb: () => <nav data-testid="breadcrumb" />,
}));

import CourseDetailPage from '../[id]/page';
import type { Course } from '@/types';

const WALLET = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF';

const COURSE = {
  id: 'course-1',
  instructorAddress: WALLET,
  title: 'Tailoring fundamentals',
  description: 'Learn to cut and sew garments.',
  category: 'Tailoring',
  level: 'Beginner',
  language: 'English',
  thumbnailUrl: null,
  previewVideoUrl: null,
  price: 25,
  platformFeePercent: 10,
  status: 'PUBLISHED',
  totalLessons: 0,
  totalDuration: 3600,
  totalEnrollments: 0,
  totalRevenue: 0,
  txHash: null,
  approvedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  instructor: { name: 'Ada' },
  modules: [],
  _count: { enrollments: 0 },
} as unknown as Course;

describe('Course detail page — enroll without a wallet', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.address = null;
    authState.isConnected = true;
    getCourse.mockResolvedValue(COURSE);
    getEnrollment.mockRejectedValue(new Error('not enrolled'));
    createEnrollment.mockResolvedValue({});
    enrollInCourse.mockResolvedValue('tx-hash');
  });

  it('asks the user to connect a wallet when no address is set', async () => {
    render(<CourseDetailPage />);

    expect(await screen.findByRole('button', { name: 'Connect wallet to enroll' })).toBeInTheDocument();
  });

  it('shows feedback when Freighter is not installed', async () => {
    isFreighterInstalled.mockResolvedValue(false);
    render(<CourseDetailPage />);

    fireEvent.click(await screen.findByRole('button', { name: 'Connect wallet to enroll' }));

    expect(
      await screen.findByText('Install the Freighter wallet extension to enroll with USDC.'),
    ).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Freighter not found' }),
    );
    expect(connectFreighter).not.toHaveBeenCalled();
    expect(enrollInCourse).not.toHaveBeenCalled();
  });

  it('connects Freighter and continues enrolling when it is installed', async () => {
    isFreighterInstalled.mockResolvedValue(true);
    connectFreighter.mockResolvedValue(WALLET);
    render(<CourseDetailPage />);

    fireEvent.click(await screen.findByRole('button', { name: 'Connect wallet to enroll' }));

    await waitFor(() => {
      expect(enrollInCourse).toHaveBeenCalledWith({ callerAddress: WALLET, courseId: 'course-1' });
    });
    expect(authState.setAddress).toHaveBeenCalledWith(WALLET);
    expect(push).toHaveBeenCalledWith('/dashboard/courses/course-1/learn');
  });
});
