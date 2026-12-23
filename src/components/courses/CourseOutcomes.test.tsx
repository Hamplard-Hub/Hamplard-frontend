import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CourseOutcomes } from './CourseOutcomes';
import type { CourseOutcome } from '@/types';

// next/image needs the Next runtime; substitute a plain img for the grid test.
vi.mock('next/image', () => ({
  default: function MockImage({ src, alt, className }: any) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} className={className} />;
  },
}));

const outcomes: CourseOutcome[] = [
  {
    id: 'outcome-1',
    title: 'Sew a fitted dress',
    description: 'Draft the pattern, cut, and finish a wearable fitted dress.',
    imageUrl: 'https://images.unsplash.com/photo-dress',
  },
  {
    id: 'outcome-2',
    title: 'Install an invisible zipper',
    imageUrl: null,
  },
];

describe('CourseOutcomes', () => {
  it('renders the outcomes grid and skills checklist when defined', () => {
    render(
      <CourseOutcomes
        outcomes={outcomes}
        skills={['Pattern drafting', 'Straight-stitch seams']}
      />,
    );

    expect(screen.getByRole('heading', { name: /What you.+ll make/ })).toBeTruthy();

    expect(screen.getByText('Sew a fitted dress')).toBeTruthy();
    const outcomeImage = screen.getByAltText('Sew a fitted dress');
    expect(outcomeImage.getAttribute('src')).toContain('photo-dress');
    expect(
      screen.getByText(
        'Draft the pattern, cut, and finish a wearable fitted dress.',
      ),
    ).toBeTruthy();

    expect(screen.getByText('Install an invisible zipper')).toBeTruthy();

    expect(screen.getByText('Pattern drafting')).toBeTruthy();
    expect(screen.getByText('Straight-stitch seams')).toBeTruthy();
    expect(screen.getAllByRole('listitem').length).toBeGreaterThanOrEqual(2);
  });

  it('renders skills checklist only when skills are defined', () => {
    render(<CourseOutcomes skills={['Pattern drafting']} />);

    expect(screen.getByText('Pattern drafting')).toBeTruthy();
    expect(screen.queryByText('Sew a fitted dress')).toBeNull();
  });

  it('renders outcomes grid without the skills checklist when skills are absent', () => {
    render(<CourseOutcomes outcomes={outcomes} />);

    expect(screen.getByText('Sew a fitted dress')).toBeTruthy();
    expect(screen.queryByText(/Skills you/i)).toBeNull();
  });

  it('renders nothing when neither outcomes nor skills are defined', () => {
    const { container } = render(<CourseOutcomes />);
    expect(container).toBeEmptyDOMElement();

    const empty = render(
      <CourseOutcomes outcomes={[]} skills={[]} />,
    ).container;
    expect(empty).toBeEmptyDOMElement();
  });
});
