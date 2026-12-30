import axios from 'axios';
import { getApiErrorMessage } from '@/lib/api/errors';

export type SignupField = 'name' | 'email' | 'password' | 'confirmPassword' | 'acceptTerms';
export type SignupFieldErrors = Partial<Record<SignupField, string>>;

export interface MappedSignupError {
  fieldErrors: SignupFieldErrors;
  formError: string | null;
}

const VALID_FIELDS = new Set<string>(['name', 'email', 'password', 'confirmPassword', 'acceptTerms']);
const GENERIC_SIGNUP_ERROR = 'Unable to create your account right now. Please try again.';
const NETWORK_SIGNUP_ERROR = 'Network error. Please check your connection and try again.';

interface SignupErrorResponseData {
  code?: unknown;
  message?: unknown;
  error?: unknown;
  fields?: Record<string, unknown>;
  errors?: Record<string, unknown>;
}

function isDuplicateEmailError(status: number | undefined, code: string, message: string): boolean {
  if (status === 409) return true;
  if (/^(EMAIL_ALREADY_EXISTS|EMAIL_TAKEN|DUPLICATE_EMAIL|CONFLICT)$/i.test(code)) return true;
  return /email.*(already|exist|registered|taken)/i.test(message);
}

export function mapSignupError(error: unknown): MappedSignupError {
  if (axios.isAxiosError<SignupErrorResponseData>(error)) {
    // Network / offline / timeout errors have no HTTP response
    if (!error.response) {
      return { fieldErrors: {}, formError: NETWORK_SIGNUP_ERROR };
    }

    const { status, data } = error.response;
    const code = typeof data?.code === 'string' ? data.code : '';
    const message = getApiErrorMessage(error, '');

    if (isDuplicateEmailError(status, code, message)) {
      return {
        fieldErrors: { email: 'Email already registered.' },
        formError: null,
      };
    }

    const rawFields = data?.fields ?? data?.errors;
    if (rawFields && typeof rawFields === 'object' && !Array.isArray(rawFields)) {
      const fieldErrors: SignupFieldErrors = {};
      for (const [key, val] of Object.entries(rawFields)) {
        if (VALID_FIELDS.has(key) && typeof val === 'string' && val.trim().length > 0) {
          fieldErrors[key as SignupField] = val;
        }
      }
      if (Object.keys(fieldErrors).length > 0) {
        return { fieldErrors, formError: null };
      }
    }

    return {
      fieldErrors: {},
      formError: message || GENERIC_SIGNUP_ERROR,
    };
  }

  return {
    fieldErrors: {},
    formError: GENERIC_SIGNUP_ERROR,
  };
}
