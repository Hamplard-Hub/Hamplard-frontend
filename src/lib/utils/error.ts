import { isAxiosError } from 'axios';

/**
 * Extracts a human-readable message from an unknown catch value.
 * Handles Axios error responses, plain Error instances, and strings.
 */
export function getErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (isAxiosError(err)) {
    return (err.response?.data as { message?: string })?.message ?? err.message ?? fallback;
  }
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  return fallback;
}
