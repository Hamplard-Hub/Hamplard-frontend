import { StrictMode, useState } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CheckoutErrorBoundary } from '@/components/cart/CheckoutErrorBoundary';
import { StepProgress, type CheckoutStep } from '@/components/checkout/StepProgress';

function CrashingCheckout({ crash }: { crash: boolean }) {
  if (crash) throw new Error('payment provider unavailable');
  return <p>Checkout step 1</p>;
}

function CheckoutHarness({ onReset }: { onReset: () => void }) {
  const [crash, setCrash] = useState(true);
  return (
    <CheckoutErrorBoundary onReset={() => { onReset(); setCrash(false); }}>
      <CrashingCheckout crash={crash} />
    </CheckoutErrorBoundary>
  );
}

function StatefulCheckout() {
  const [step, setStep] = useState<CheckoutStep>(1);
  const [crash, setCrash] = useState(false);
  if (crash) throw new Error('checkout failed at payment');
  return (
    <>
      <StepProgress currentStep={step} />
      <button onClick={() => setStep(2)}>Continue to payment</button>
      <button onClick={() => setCrash(true)}>Simulate checkout error</button>
    </>
  );
}

describe('CheckoutErrorBoundary', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('shows recovery actions and restarts checkout at step one after the retry delay', () => {
    const onReset = vi.fn();
    render(<StrictMode><CheckoutHarness onReset={onReset} /></StrictMode>);
    expect(screen.getByRole('alert')).toHaveTextContent('Your cart is safe');
    expect(screen.getByRole('link', { name: /contact support/i })).toHaveAttribute('href', '/help');

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(screen.getByRole('button', { name: /retrying in 1s/i })).toBeDisabled();
    void act(() => vi.advanceTimersByTime(999));
    expect(onReset).not.toHaveBeenCalled();
    expect(screen.queryByText('Checkout step 1')).not.toBeInTheDocument();
    void act(() => vi.advanceTimersByTime(1));

    expect(onReset).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Checkout step 1')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('remounts checkout at order review after an error at payment', () => {
    render(<CheckoutErrorBoundary><StatefulCheckout /></CheckoutErrorBoundary>);
    fireEvent.click(screen.getByRole('button', { name: /continue to payment/i }));
    const payment = screen.getByText('Payment').closest('li')!;
    expect(within(payment).getByText('Current step').parentElement).toHaveAttribute('aria-current', 'step');
    fireEvent.click(screen.getByRole('button', { name: /simulate checkout error/i }));
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    void act(() => vi.advanceTimersByTime(1000));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    const review = screen.getByText('Order Review').closest('li')!;
    expect(within(review).getByText('Current step').parentElement).toHaveAttribute('aria-current', 'step');
    expect(within(screen.getByText('Payment').closest('li')!).getByText('Not started')).toBeInTheDocument();
  });

  it('cancels pending recovery when unmounted', () => {
    const onReset = vi.fn();
    const { unmount } = render(<CheckoutHarness onReset={onReset} />);
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    unmount();
    void act(() => vi.advanceTimersByTime(1000));
    expect(onReset).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});
