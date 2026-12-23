import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CourseBrowseClient } from '../CourseBrowseClient';
import type { Course } from '@/types';

const mocks = vi.hoisted(() => ({
  params: '',
  replace: vi.fn(),
  list: vi.fn(),
  getCategories: vi.fn(),
  observerCallback: null as IntersectionObserverCallback | null,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace }),
  usePathname: () => '/courses',
  useSearchParams: () => new URLSearchParams(mocks.params),
}));

vi.mock('@/lib/api/services', () => ({
  coursesApi: { list: mocks.list, getCategories: mocks.getCategories },
}));

vi.mock('@/components/courses/CourseCard', () => ({
  CourseCard: ({ course }: { course: Course }) => (
    <article>{course.title}</article>
  ),
}));

vi.mock('@/components/courses/CompareBar', () => ({
  CompareBar: () => null,
}));

vi.mock('@/components/skeletons', () => ({
  CourseCardSkeleton: () => <div data-testid="course-skeleton" />,
}));

function makeCourse(overrides: Partial<Course>): Course {
  return {
    id: overrides.title ?? 'course',
    instructorAddress: 'GTEST',
    title: 'Course',
    description: null,
    category: 'Baking',
    level: 'Beginner',
    language: 'English',
    thumbnailUrl: null,
    previewVideoUrl: null,
    price: 10,
    platformFeePercent: 10,
    status: 'ACTIVE',
    totalLessons: 10,
    totalDuration: 3600,
    totalEnrollments: 100,
    totalRevenue: 0,
    txHash: null,
    approvedAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    instructor: { name: 'Instructor' },
    modules: [],
    _count: { enrollments: 100 },
    rating: 4.0,
    ...overrides,
  };
}

const COURSES: Course[] = [
  makeCourse({
    title: 'Baking Basics',
    category: 'Baking',
    level: 'Beginner',
    price: 0,
    rating: 4.8,
    totalDuration: 3600, // 1h
    totalEnrollments: 500,
    createdAt: '2026-01-03T00:00:00.000Z',
  }),
  makeCourse({
    title: 'Advanced Tailoring',
    category: 'Tailoring',
    level: 'Advanced',
    price: 75,
    rating: 3.6,
    totalDuration: 8 * 3600, // 8h
    totalEnrollments: 50,
    createdAt: '2026-01-02T00:00:00.000Z',
  }),
  makeCourse({
    title: 'Baking Masterclass',
    category: 'Baking',
    level: 'Advanced',
    price: 30,
    rating: 4.2,
    totalDuration: 4 * 3600, // 4h
    totalEnrollments: 900,
    createdAt: '2026-01-01T00:00:00.000Z',
  }),
];

type ListParams = {
  category?: string;
  level?: string;
  search?: string;
  page?: number;
  limit?: number;
};

function apiList(params: ListParams = {}) {
  let data = [...COURSES];
  if (params.category) data = data.filter((c) => c.category === params.category);
  if (params.level) data = data.filter((c) => c.level === params.level);
  if (params.search) {
    data = data.filter((c) =>
      c.title.toLowerCase().includes(params.search!.toLowerCase()),
    );
  }
  const page = params.page ?? 1;
  const limit = params.limit ?? 12;
  return Promise.resolve({
    data: data.slice((page - 1) * limit, page * limit),
    meta: { total: data.length },
  });
}

/** Simulates Next navigation after router.replace by re-rendering with the new URL. */
function applyLastReplace(rerender: (ui: React.ReactElement) => void) {
  const url = mocks.replace.mock.calls.at(-1)?.[0] as string;
  mocks.params = url.split('?')[1] ?? '';
  rerender(<CourseBrowseClient />);
}

function lastReplaceUrl() {
  return mocks.replace.mock.calls.at(-1)?.[0] as string;
}

function renderedTitles() {
  return screen.getAllByRole('article').map((el) => el.textContent);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.params = '';
  mocks.observerCallback = null;
  mocks.list.mockImplementation(apiList);
  mocks.getCategories.mockResolvedValue([
    { name: 'Baking', count: 2 },
    { name: 'Tailoring', count: 1 },
  ]);
  global.IntersectionObserver = class {
    constructor(cb: IntersectionObserverCallback) {
      mocks.observerCallback = cb;
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
});

describe('Courses browse page filters', () => {
  it('renders courses and category options from the API', async () => {
    render(<CourseBrowseClient />);

    expect(await screen.findByText('Baking Basics')).toBeInTheDocument();
    expect(screen.getByText('Advanced Tailoring')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Baking/ })).toBeInTheDocument();
    expect(mocks.list).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, limit: 12 }),
    );
  });

  it('category filter updates the URL and the results', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<CourseBrowseClient />);
    await screen.findByText('Baking Basics');

    await user.click(screen.getByRole('button', { name: /Tailoring/ }));
    expect(lastReplaceUrl()).toContain('category=Tailoring');

    applyLastReplace(rerender);
    expect(await screen.findByText('Advanced Tailoring')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByText('Baking Basics')).not.toBeInTheDocument(),
    );
    expect(mocks.list).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'Tailoring' }),
    );
  });

  it('level filter updates the URL and the results', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<CourseBrowseClient />);
    await screen.findByText('Baking Basics');

    await user.click(screen.getByRole('button', { name: 'Advanced' }));
    expect(lastReplaceUrl()).toContain('level=Advanced');

    applyLastReplace(rerender);
    await waitFor(() =>
      expect(screen.queryByText('Baking Basics')).not.toBeInTheDocument(),
    );
    expect(screen.getByText('Advanced Tailoring')).toBeInTheDocument();
    expect(screen.getByText('Baking Masterclass')).toBeInTheDocument();
  });

  it('price filter updates the URL and filters results client-side', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<CourseBrowseClient />);
    await screen.findByText('Baking Basics');

    await user.click(screen.getByRole('button', { name: 'Free' }));
    expect(lastReplaceUrl()).toContain('price=free');

    applyLastReplace(rerender);
    await waitFor(() =>
      expect(screen.queryByText('Advanced Tailoring')).not.toBeInTheDocument(),
    );
    expect(renderedTitles()).toEqual(['Baking Basics']);
  });

  it('rating filter updates the URL and filters results client-side', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<CourseBrowseClient />);
    await screen.findByText('Baking Basics');

    await user.click(screen.getByRole('button', { name: '4.5 & up' }));
    expect(lastReplaceUrl()).toContain('rating=4.5');

    applyLastReplace(rerender);
    await waitFor(() =>
      expect(screen.queryByText('Baking Masterclass')).not.toBeInTheDocument(),
    );
    expect(renderedTitles()).toEqual(['Baking Basics']);
  });

  it('duration filter updates the URL and filters results client-side', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<CourseBrowseClient />);
    await screen.findByText('Baking Basics');

    await user.click(screen.getByRole('button', { name: '7+ hours' }));
    expect(lastReplaceUrl()).toContain('duration=long');

    applyLastReplace(rerender);
    await waitFor(() =>
      expect(screen.queryByText('Baking Basics')).not.toBeInTheDocument(),
    );
    expect(renderedTitles()).toEqual(['Advanced Tailoring']);
  });

  it('search submit updates the URL and the results', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<CourseBrowseClient />);
    await screen.findByText('Baking Basics');

    await user.type(screen.getByPlaceholderText('Search courses…'), 'tailoring');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    expect(lastReplaceUrl()).toContain('search=tailoring');

    applyLastReplace(rerender);
    await waitFor(() =>
      expect(screen.queryByText('Baking Basics')).not.toBeInTheDocument(),
    );
    expect(screen.getByText('Advanced Tailoring')).toBeInTheDocument();
    expect(mocks.list).toHaveBeenCalledWith(
      expect.objectContaining({ search: 'tailoring' }),
    );
  });

  it.each([
    ['popular', ['Baking Masterclass', 'Baking Basics', 'Advanced Tailoring']],
    ['rated', ['Baking Basics', 'Baking Masterclass', 'Advanced Tailoring']],
    ['newest', ['Baking Basics', 'Advanced Tailoring', 'Baking Masterclass']],
  ])('sort=%s updates the URL and reorders results', async (sort, expected) => {
    const { rerender } = render(<CourseBrowseClient />);
    await screen.findByText('Baking Basics');

    fireEvent.change(screen.getByLabelText('Sort courses'), {
      target: { value: sort },
    });
    expect(lastReplaceUrl()).toContain(`sort=${sort}`);

    applyLastReplace(rerender);
    await waitFor(() => expect(renderedTitles()).toEqual(expected));
  });

  it('shows active filter chips and removing one clears that filter', async () => {
    const user = userEvent.setup();
    mocks.params = 'category=Baking&price=free';
    const { rerender } = render(<CourseBrowseClient />);
    await screen.findByText('Baking Basics');

    expect(
      screen.getByRole('button', { name: 'Remove Baking filter' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Remove Free filter' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove Free filter' }));
    expect(lastReplaceUrl()).toContain('category=Baking');
    expect(lastReplaceUrl()).not.toContain('price=');

    applyLastReplace(rerender);
    expect(await screen.findByText('Baking Masterclass')).toBeInTheDocument();
  });

  it('clear all removes every filter from the URL and restores results', async () => {
    const user = userEvent.setup();
    mocks.params = 'category=Tailoring&level=Advanced&price=over50&sort=popular';
    const { rerender } = render(<CourseBrowseClient />);
    await screen.findByText('Advanced Tailoring');

    const clearButtons = screen.getAllByRole('button', { name: 'Clear all' });
    await user.click(clearButtons[clearButtons.length - 1]);

    const url = lastReplaceUrl();
    expect(url).not.toContain('category=');
    expect(url).not.toContain('level=');
    expect(url).not.toContain('price=');
    expect(url).not.toContain('sort=');

    applyLastReplace(rerender);
    expect(await screen.findByText('Baking Basics')).toBeInTheDocument();
    expect(screen.getByText('Baking Masterclass')).toBeInTheDocument();
  });

  it('shows an error state and retry reloads courses', async () => {
    const user = userEvent.setup();
    mocks.list.mockRejectedValueOnce(new Error('network down'));
    render(<CourseBrowseClient />);

    expect(await screen.findByText('Failed to load courses')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Try again/ }));
    expect(await screen.findByText('Baking Basics')).toBeInTheDocument();
    expect(screen.queryByText('Failed to load courses')).not.toBeInTheDocument();
  });

  it('infinite scroll loads and appends the next page', async () => {
    const pageOne = Array.from({ length: 12 }, (_, i) =>
      makeCourse({ title: `Course ${i + 1}` }),
    );
    const pageTwo = [makeCourse({ title: 'Course 13' })];
    mocks.list.mockImplementation((params: ListParams = {}) =>
      Promise.resolve({
        data: params.page === 2 ? pageTwo : pageOne,
        meta: { total: 13 },
      }),
    );

    render(<CourseBrowseClient />);
    expect(await screen.findByText('Course 1')).toBeInTheDocument();
    expect(screen.queryByText('Course 13')).not.toBeInTheDocument();

    act(() => {
      mocks.observerCallback?.(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    });

    expect(await screen.findByText('Course 13')).toBeInTheDocument();
    expect(mocks.list).toHaveBeenCalledWith(
      expect.objectContaining({ page: 2, limit: 12 }),
    );
    expect(await screen.findByText("You've seen all courses")).toBeInTheDocument();
  });
});
