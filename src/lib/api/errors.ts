import axios from 'axios';

interface ApiErrorPayload {
  message?: unknown;
  error?: unknown;
}

/**
 * Extracts a user-facing error message from an Axios error response payload.
 * Prefers a non-empty string `response.data.message`, then `response.data.error`.
 * Returns `fallback` for non-Axios errors or responses without a string message.
 */
export function getApiErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError<ApiErrorPayload>(err)) {
    const data = err.response?.data;
    if (data && typeof data === 'object') {
      if (typeof data.message === 'string' && data.message.trim().length > 0) {
        return data.message;
      }
      if (typeof data.error === 'string' && data.error.trim().length > 0) {
        return data.error;
      }
    }
  }

  return fallback;
}
