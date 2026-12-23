import { act, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { initiate, getStatus } = vi.hoisted(() => ({
  initiate: vi.fn(),
  getStatus: vi.fn(),
}));

vi.mock('@/lib/api/services', () => ({
  mobileMoneyApi: { initiate, getStatus },
}));

import { MobileMoneyForm } from './MobileMoneyForm';

describe('MobileMoneyForm', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('sends the phone number and confirms checkout when polling reports success', async () => {
    vi.useFakeTimers();
    initiate.mockResolvedValue({ id: 'txn_123', status: 'pending' });
    getStatus.mockResolvedValue({ id: 'txn_123', status: 'succeeded' });
    const onSuccess = vi.fn();

    render(<MobileMoneyForm amount={4999} currency="usd" onSuccess={onSuccess} />);
    fireEvent.change(screen.getByLabelText(/phone number/i), {
      target: { value: '08012345678' },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /pay \$/i }));
      await Promise.resolve();
    });

    expect(initiate).toHaveBeenCalledWith({
      amount: 4999,
      currency: 'usd',
      provider: 'mpesa',
      phoneNumber: '+2348012345678',
    });
    expect(screen.getByText(/confirm on your phone/i)).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });

    expect(getStatus).toHaveBeenCalledWith('txn_123');
    expect(onSuccess).toHaveBeenCalledWith('txn_123');
    expect(screen.getByText(/payment confirmed/i)).toBeInTheDocument();
  });
});
