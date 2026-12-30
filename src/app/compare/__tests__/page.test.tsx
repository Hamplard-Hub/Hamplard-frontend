import React from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { push, replace } = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace }),
}));

import ComparePage from '../page';
import { useCompareStore } from '@/lib/hooks/use-compare-store';

describe('ComparePage empty state', () => {
  beforeEach(() => {
    push.mockReset();
    replace.mockReset();
    useCompareStore.setState({ courses: [] });
  });

  it('renders an accessible empty state with a Browse Courses link and does not redirect', () => {
    render(<ComparePage />);

    expect(
      screen.getByRole('heading', { name: /no courses to compare yet/i }),
    ).toBeInTheDocument();

    const browseLink = screen.getByRole('link', { name: /browse courses/i });
    expect(browseLink).toHaveAttribute('href', '/courses');

    expect(push).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });
});
