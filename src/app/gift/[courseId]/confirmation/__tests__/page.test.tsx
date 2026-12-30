import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('token=abc123&recipient=Alice'),
}));

vi.mock('@/lib/hooks/use-toast', () => ({
  useToast: () => ({
    success: vi.fn(),
    error: vi.fn(),
  }),
}));

import GiftConfirmationPage from '../page';

describe('GiftConfirmationPage copy timer', () => {
  const writeText = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    writeText.mockReset().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps the copied label stable across rapid clicks by resetting the previous timer', async () => {
    render(<GiftConfirmationPage />);

    const copyButton = screen.getByRole('button', { name: 'Copy gift link' });

    await act(async () => {
      fireEvent.click(copyButton);
    });
    expect(screen.getByRole('button', { name: 'Copied!' })).toBeInTheDocument();

    // Advance 1500ms and click again; the first timer must be cleared so it does not reset at 2500ms
    await act(async () => {
      vi.advanceTimersByTime(1500);
      fireEvent.click(screen.getByRole('button', { name: 'Copied!' }));
    });

    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    expect(screen.getByRole('button', { name: 'Copied!' })).toBeInTheDocument();

    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByRole('button', { name: 'Copy gift link' })).toBeInTheDocument();
  });

  it('clears any pending copy timer on unmount', async () => {
    const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout');
    const { unmount } = render(<GiftConfirmationPage />);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy gift link' }));
    });
    expect(screen.getByRole('button', { name: 'Copied!' })).toBeInTheDocument();

    const clearedBeforeUnmount = clearTimeoutSpy.mock.calls.length;
    unmount();
    expect(clearTimeoutSpy.mock.calls.length).toBeGreaterThan(clearedBeforeUnmount);

    clearTimeoutSpy.mockRestore();
  });
});
