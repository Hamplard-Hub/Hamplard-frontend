'use client';

import { useState } from 'react';
import { ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import { isAxiosError } from 'axios';
import { PaymentForm } from '@/components/checkout/PaymentForm';
import { StripeProviderDynamic } from '@/components/checkout/StripeProviderDynamic';
import { StepProgress, type CheckoutStep } from '@/components/checkout/StepProgress';
import { OrderReview } from '@/components/checkout/OrderReview';
import { ConfirmationStep } from '@/components/checkout/ConfirmationStep';
import { useCartStore, type CartItem } from '@/lib/hooks/use-cart-store';
import { useCreateOrder } from '@/lib/hooks/use-orders';
import { centsToDisplay, percentOf, applyDiscount, priceInCents } from '@/lib/utils/money';
import type { PaymentMethod } from '@stripe/stripe-js';

export function CheckoutContent() {
  const { items, getTotalPrice, clearCart } = useCartStore();
  const [currentStep, setCurrentStep] = useState<CheckoutStep>(1);
  const [promoCents, setPromoCents] = useState(0);
  const [receipt, setReceipt] = useState<{
    items: CartItem[];
    totalCents: number;
    orderId: string;
  } | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  // Set once payment succeeded but the order was not yet confirmed by the backend.
  // Retrying reuses the same payment method and idempotency key, so the user is
  // never charged twice and the backend never creates a duplicate order.
  const [pendingOrder, setPendingOrder] = useState<{
    paymentMethodId?: string;
    mobileMoneyTransactionId?: string;
    idempotencyKey: string;
  } | null>(null);
  const createOrder = useCreateOrder();

  const subtotalCents = getTotalPrice();
  const platformFeeCents = percentOf(subtotalCents, 2.5); // 2.5% platform fee
  const totalCents = applyDiscount(subtotalCents + platformFeeCents, promoCents);

  const handleNextStep = () => {
    if (currentStep < 3) {
      setCurrentStep((prev) => (prev + 1) as CheckoutStep);
    }
  };

  const handlePreviousStep = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as CheckoutStep);
    }
  };

  const submitOrder = async (attempt: {
    paymentMethodId?: string;
    mobileMoneyTransactionId?: string;
    idempotencyKey: string;
  }) => {
    if (!items.length) {
      setPaymentError('Your cart is empty.');
      return;
    }

    setPendingOrder(attempt);
    setPaymentError(null);

    try {
      // Create order on backend; only show success once it is confirmed.
      const { orderId } = await createOrder.mutateAsync({
        payload: {
          courseIds: items.map((item) => item.courseId),
          totalCents,
          paymentMethodId: attempt.paymentMethodId,
          mobileMoneyTransactionId: attempt.mobileMoneyTransactionId,
          promoCode: promoCents > 0 ? 'applied' : undefined,
        },
        idempotencyKey: attempt.idempotencyKey,
      });

      setReceipt({
        items,
        totalCents,
        orderId,
      });
      clearCart();
      setPendingOrder(null);
      setCurrentStep(3);
    } catch (err) {
      setPaymentError(orderErrorMessage(err));
    }
  };

  const handlePaymentSuccess = (paymentMethod: PaymentMethod) =>
    submitOrder({ paymentMethodId: paymentMethod.id, idempotencyKey: crypto.randomUUID() });

  const handleMobileMoneySuccess = (transactionId: string) =>
    submitOrder({ mobileMoneyTransactionId: transactionId, idempotencyKey: crypto.randomUUID() });

  const handleRetryOrder = () => {
    if (pendingOrder) void submitOrder(pendingOrder);
  };

  return (
    <div className="space-y-8">
      {/* Step progress indicator */}
      <StepProgress currentStep={currentStep} className="max-w-xl mx-auto" />

      {/* Back navigation (hidden on step 1 and 3) */}
      {currentStep === 2 && (
        <div className="flex items-center justify-start">
          <button
            onClick={handlePreviousStep}
            className="inline-flex items-center gap-1.5 text-sm text-ink-600 hover:text-ink-900 rounded transition-colors focus:outline-none focus:underline focus-visible:ring-2 focus-visible:ring-hamplard-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to order review
          </button>
        </div>
      )}

      {/* Step 1: Order Review */}
      {currentStep === 1 && (
        <OrderReview
          onNext={(discountCents) => {
            setPromoCents(discountCents);
            setPaymentError(null);
            handleNextStep();
          }}
        />
      )}

      {/* Step 2: Payment */}
      {currentStep === 2 && (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <section className="rounded-2xl border border-ink-200 bg-[var(--color-bg-surface)] p-6 shadow-card dark:border-ink-700 sm:p-8">
            <h1 className="text-xl font-semibold text-[var(--color-text-heading)]">Payment</h1>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
              Pay with a card, mobile money, Apple Pay, or Google Pay to complete the purchase.
            </p>

            {paymentError && (
              <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-4" role="alert">
                <p className="text-sm text-rose-800">{paymentError}</p>
              </div>
            )}

            {pendingOrder ? (
              createOrder.isPending ? (
                <p className="mt-6 inline-flex items-center gap-2 text-sm text-ink-600" role="status">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Placing your order…
                </p>
              ) : (
                <button
                  onClick={handleRetryOrder}
                  className="mt-6 inline-flex items-center gap-1.5 rounded-lg bg-hamplard-primary px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-hamplard-mid focus:outline-none focus-visible:ring-2 focus-visible:ring-hamplard-primary focus-visible:ring-offset-2"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Retry placing order
                </button>
              )
            ) : (
              <StripeProviderDynamic>
                <PaymentForm
                  amount={totalCents}
                  onSuccess={handlePaymentSuccess}
                  onMobileMoneySuccess={handleMobileMoneySuccess}
                  className="mt-6"
                />
              </StripeProviderDynamic>
            )}
          </section>

          {/* Order summary sidebar */}
          <aside className="lg:sticky lg:top-6 lg:self-start">
            <div className="rounded-2xl border border-ink-200 bg-[var(--color-bg-surface)] p-6 shadow-card dark:border-ink-700">
              <h2 className="text-base font-semibold text-[var(--color-text-heading)]">Order summary</h2>

              <ul className="mt-4 space-y-3 border-b border-ink-100 pb-4">
                {items.map((item) => (
                  <li key={item.courseId} className="flex items-start justify-between gap-3">
                    <span className="text-sm text-[var(--color-text-body)]">{item.course.title}</span>
                    <span className="shrink-0 text-sm font-medium text-[var(--color-text-heading)]">
                      {centsToDisplay(priceInCents(item.course.price))} USDC
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 space-y-2 text-sm text-[var(--color-text-muted)]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{centsToDisplay(subtotalCents)} USDC</span>
                </div>
                <div className="flex justify-between">
                  <span>Platform fee (2.5%)</span>
                  <span>{centsToDisplay(platformFeeCents)} USDC</span>
                </div>
                {promoCents > 0 && (
                  <div className="flex justify-between text-leaf-700">
                    <span>Discount</span>
                    <span>-{centsToDisplay(promoCents)} USDC</span>
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-ink-200 pt-4">
                <span className="text-base font-semibold text-[var(--color-text-heading)]">Total</span>
                <span className="text-xl font-bold text-hamplard-primary">
                  {centsToDisplay(totalCents)} USDC
                </span>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Step 3: Confirmation */}
      {currentStep === 3 && receipt && <ConfirmationStep receipt={receipt} />}
    </div>
  );
}

/** A readable message for a failed order request, preferring the backend's own. */
function orderErrorMessage(err: unknown): string {
  if (isAxiosError<{ message?: string }>(err)) {
    const message = err.response?.data?.message;
    if (message) return `We could not place your order: ${message}`;
  }
  return 'We could not place your order. Please retry.';
}
