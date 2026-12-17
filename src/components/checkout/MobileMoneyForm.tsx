'use client';

import { useEffect, useId, useState } from 'react';
import { AlertCircle, CheckCircle2, LoaderCircle, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import {
  mobileMoneyApi,
  type MobileMoneyPayment,
  type MobileMoneyPaymentStatus,
  type MobileMoneyProvider,
} from '@/lib/api/services';
import { cn } from '@/lib/utils';
import { centsToDisplay } from '@/lib/utils/money';

const COUNTRIES = [
  { code: 'NG', name: 'Nigeria', callingCode: '+234' },
  { code: 'GH', name: 'Ghana', callingCode: '+233' },
  { code: 'KE', name: 'Kenya', callingCode: '+254' },
  { code: 'TZ', name: 'Tanzania', callingCode: '+255' },
  { code: 'UG', name: 'Uganda', callingCode: '+256' },
  { code: 'RW', name: 'Rwanda', callingCode: '+250' },
  { code: 'ZA', name: 'South Africa', callingCode: '+27' },
] as const;

const PROVIDERS: { value: MobileMoneyProvider; label: string }[] = [
  { value: 'mpesa', label: 'M-Pesa' },
  { value: 'mtn_momo', label: 'MTN MoMo' },
  { value: 'airtel_money', label: 'Airtel Money' },
];

const POLL_INTERVAL_MS = 3000;
const MAX_POLL_DURATION_MS = 5 * 60 * 1000;
const FIELD_CLASS =
  'w-full rounded-lg border border-ink-200 bg-white px-3 py-2.5 text-sm text-ink-900 focus:border-hamplard-primary focus:outline-none focus:ring-2 focus:ring-hamplard-primary/30 disabled:bg-ink-50 disabled:text-ink-500';

interface ActivePayment extends MobileMoneyPayment {
  startedAt: number;
}

interface MobileMoneyFormProps {
  amount: number;
  currency: string;
  onSuccess?: (paymentId: string) => void;
  className?: string;
}

export function MobileMoneyForm({
  amount,
  currency,
  onSuccess,
  className,
}: MobileMoneyFormProps) {
  const fieldId = useId();
  const [country, setCountry] = useState<(typeof COUNTRIES)[number]['code']>('NG');
  const [phone, setPhone] = useState('');
  const [provider, setProvider] = useState<MobileMoneyProvider>('mpesa');
  const [activePayment, setActivePayment] = useState<ActivePayment | null>(null);
  const [status, setStatus] = useState<MobileMoneyPaymentStatus | 'timed_out'>('pending');
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activePayment || status === 'succeeded' || status === 'failed' || status === 'cancelled' || status === 'timed_out') {
      return;
    }

    let cancelled = false;
    let timeout: ReturnType<typeof setTimeout>;

    const poll = async () => {
      if (cancelled) return;
      if (Date.now() - activePayment.startedAt >= MAX_POLL_DURATION_MS) {
        setStatus('timed_out');
        return;
      }

      try {
        const payment = await mobileMoneyApi.getStatus(activePayment.id);
        if (cancelled) return;

        setStatus(payment.status);
        setError(null);
        if (payment.status === 'succeeded') {
          onSuccess?.(payment.id);
          return;
        }
        if (payment.status === 'failed' || payment.status === 'cancelled') return;
      } catch (pollError) {
        if (cancelled) return;
        setError(
          pollError instanceof Error
            ? pollError.message
            : 'Could not refresh the payment status. We will keep checking.',
        );
      }

      timeout = setTimeout(poll, POLL_INTERVAL_MS);
    };

    timeout = setTimeout(poll, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [activePayment, onSuccess, status]);

  const startPayment = async () => {
    const digits = phone.replace(/\D/g, '').replace(/^0+/, '');
    if (digits.length < 6 || digits.length > 15) {
      setError('Enter a valid phone number.');
      return;
    }

    const selectedCountry = COUNTRIES.find((option) => option.code === country);
    if (!selectedCountry) {
      setError('Choose a valid country calling code.');
      return;
    }

    setError(null);
    setIsStarting(true);
    try {
      const payment = await mobileMoneyApi.initiate({
        amount,
        currency,
        provider,
        phoneNumber: `${selectedCountry.callingCode}${digits}`,
      });
      setStatus(payment.status);
      setActivePayment({ ...payment, startedAt: Date.now() });
      if (payment.status === 'succeeded') onSuccess?.(payment.id);
    } catch (initiationError) {
      setError(
        initiationError instanceof Error
          ? initiationError.message
          : 'Could not start your mobile money payment. Please try again.',
      );
    } finally {
      setIsStarting(false);
    }
  };

  if (activePayment && status !== 'failed' && status !== 'cancelled' && status !== 'timed_out') {
    return (
      <div
        className={cn('rounded-xl border border-hamplard-primary/20 bg-hamplard-lilac/30 p-5', className)}
        role="status"
        aria-live="polite"
      >
        {status === 'succeeded' ? (
          <>
            <CheckCircle2 className="h-6 w-6 text-leaf-600" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-ink-900">Payment confirmed</h2>
            <p className="mt-1 text-sm text-ink-700">Your mobile money payment was received.</p>
          </>
        ) : (
          <>
            <LoaderCircle className="h-6 w-6 animate-spin text-hamplard-primary" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-ink-900">Confirm on your phone</h2>
            <p className="mt-1 text-sm text-ink-700">
              Approve the {centsToDisplay(amount)} payment request sent to your phone. We&apos;ll
              update this page when it&apos;s confirmed.
            </p>
            {error && <p className="mt-3 text-sm text-rose-700">{error}</p>}
          </>
        )}
      </div>
    );
  }

  return (
    <div className={cn('space-y-4', className)}>
      <div>
        <label htmlFor={`${fieldId}-provider`} className="mb-1.5 block text-sm text-ink-700">
          Mobile money provider
        </label>
        <select
          id={`${fieldId}-provider`}
          value={provider}
          onChange={(event) => setProvider(event.target.value as MobileMoneyProvider)}
          disabled={isStarting}
          className={FIELD_CLASS}
        >
          {PROVIDERS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor={`${fieldId}-phone`} className="mb-1.5 block text-sm text-ink-700">
          Phone number
        </label>
        <div className="flex gap-2">
          <select
            aria-label="Country calling code"
            value={country}
            onChange={(event) => setCountry(event.target.value as (typeof COUNTRIES)[number]['code'])}
            disabled={isStarting}
            className={cn(FIELD_CLASS, 'w-36 shrink-0')}
          >
            {COUNTRIES.map((option) => (
              <option key={option.code} value={option.code}>
                {option.callingCode} ({option.code})
              </option>
            ))}
          </select>
          <input
            id={`${fieldId}-phone`}
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            disabled={isStarting}
            placeholder="Phone number"
            className={FIELD_CLASS}
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="flex items-start gap-2 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}

      <Button
        type="button"
        variant="primary"
        size="lg"
        fullWidth
        isLoading={isStarting}
        loadingText="Starting payment…"
        disabled={isStarting}
        onClick={startPayment}
        icon={<Smartphone className="h-4 w-4" aria-hidden="true" />}
      >
        Pay {centsToDisplay(amount)}
      </Button>

      {status === 'timed_out' && (
        <p role="alert" className="text-sm text-rose-700">
          We couldn&apos;t confirm the payment in time. Check your phone and try again.
        </p>
      )}
      {(status === 'failed' || status === 'cancelled') && (
        <p role="alert" className="text-sm text-rose-700">
          This mobile money payment was not completed. You can try again.
        </p>
      )}
    </div>
  );
}
