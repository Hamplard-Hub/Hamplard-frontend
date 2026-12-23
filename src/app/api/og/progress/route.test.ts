import { describe, expect, it, vi } from 'vitest';

vi.mock('next/og', () => ({
  ImageResponse: vi.fn(),
}));

import { parseProgressParams, truncateText } from './route';

describe('OG progress param parser', () => {
  it('defaults invalid percentages to zero', () => {
    expect(parseProgressParams(new URLSearchParams('percent=abc')).percent).toBe(0);
    expect(parseProgressParams(new URLSearchParams('percent=12abc')).percent).toBe(0);
    expect(parseProgressParams(new URLSearchParams('percent=-12')).percent).toBe(0);
  });

  it('clamps valid percentages to 0-100', () => {
    expect(parseProgressParams(new URLSearchParams('percent=42')).percent).toBe(42);
    expect(parseProgressParams(new URLSearchParams('percent=150')).percent).toBe(100);
  });

  it('truncates text fields to 80 characters', () => {
    const longText = 'A'.repeat(100);
    const params = parseProgressParams(
      new URLSearchParams(`title=${encodeURIComponent(longText)}&name=${encodeURIComponent(longText)}&category=${encodeURIComponent(longText)}`),
    );

    expect(params.title).toHaveLength(80);
    expect(params.name).toHaveLength(80);
    expect(params.category).toHaveLength(80);
    expect(truncateText('short')).toBe('short');
  });

  it('requires completed and total to be non-negative integers', () => {
    expect(parseProgressParams(new URLSearchParams('completed=12&total=20')).completed).toBe(12);
    expect(parseProgressParams(new URLSearchParams('completed=12&total=20')).total).toBe(20);
    expect(parseProgressParams(new URLSearchParams('completed=abc&total=1.5')).completed).toBeNull();
    expect(parseProgressParams(new URLSearchParams('completed=abc&total=1.5')).total).toBeNull();
  });
});
