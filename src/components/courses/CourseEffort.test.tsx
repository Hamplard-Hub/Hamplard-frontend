import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DifficultyMeter, difficultyFromLevel, getTimeCommitment } from './CourseEffort';

describe('difficultyFromLevel', () => {
  it('maps known levels onto a 1–3 scale', () => {
    expect(difficultyFromLevel('Beginner')).toBe(1);
    expect(difficultyFromLevel('INTERMEDIATE')).toBe(2);
    expect(difficultyFromLevel('advanced')).toBe(3);
  });

  it('returns null for unknown or missing levels', () => {
    expect(difficultyFromLevel('')).toBeNull();
    expect(difficultyFromLevel(undefined)).toBeNull();
    expect(difficultyFromLevel('All levels')).toBeNull();
  });
});

describe('getTimeCommitment', () => {
  it('uses explicit weekly hours and weeks', () => {
    expect(getTimeCommitment({ totalDuration: 0, hoursPerWeek: 3, durationWeeks: 4 })?.label)
      .toBe('3 hrs/week for 4 weeks');
  });

  it('derives weekly hours from total duration and weeks', () => {
    // 12 hours over 4 weeks
    expect(getTimeCommitment({ totalDuration: 12 * 3600, durationWeeks: 4 })?.label)
      .toBe('3 hrs/week for 4 weeks');
  });

  it('derives weeks from total duration and weekly hours', () => {
    expect(getTimeCommitment({ totalDuration: 5 * 3600, hoursPerWeek: 2 })?.label)
      .toBe('2 hrs/week for 3 weeks');
  });

  it('uses singular units', () => {
    expect(getTimeCommitment({ totalDuration: 0, hoursPerWeek: 1, durationWeeks: 1 })?.label)
      .toBe('1 hr/week for 1 week');
  });

  it('returns null instead of NaN when data is missing', () => {
    expect(getTimeCommitment({ totalDuration: 0 })).toBeNull();
    expect(getTimeCommitment({ totalDuration: NaN, durationWeeks: 4 })).toBeNull();
    expect(getTimeCommitment({ totalDuration: 3600, hoursPerWeek: null, durationWeeks: null })).toBeNull();
  });
});

describe('DifficultyMeter', () => {
  it('renders an accessible label with the level', () => {
    render(<DifficultyMeter level="Intermediate" />);
    expect(screen.getByRole('img', { name: 'Difficulty: Intermediate, 2 of 3' })).toBeInTheDocument();
    expect(screen.getByText('Intermediate')).toBeInTheDocument();
  });

  it('renders nothing for an unknown level', () => {
    const { container } = render(<DifficultyMeter level="Unknown" />);
    expect(container).toBeEmptyDOMElement();
  });
});
