'use client';

import { AlertCircle, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';

interface WidgetErrorCardProps {
  /** Short message shown to the user. Defaults to a generic fallback. */
  message?: string;
  /** Called when the user clicks Retry. */
  onRetry?: () => void;
  /** Extra Tailwind classes for the wrapper. */
  className?: string;
}

/**
 * A compact error card displayed inside a dashboard widget when its data
 * request fails. Offers a one-click Retry button that calls the React Query
 * `refetch` function passed via `onRetry`.
 */
export function WidgetErrorCard({
  message = 'Failed to load data.',
  onRetry,
  className,
}: WidgetErrorCardProps) {
  return (
    <div
      role="alert"
      className={cn(
        'card flex flex-col items-center justify-center gap-3 p-6 text-center',
        className,
      )}
    >
      <AlertCircle className="h-7 w-7 text-red-400" aria-hidden="true" />
      <p className="text-sm font-medium text-ink-700">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink-700 transition-colors hover:bg-ink-50 active:scale-95"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </button>
      )}
    </div>
  );
}

export default WidgetErrorCard;
